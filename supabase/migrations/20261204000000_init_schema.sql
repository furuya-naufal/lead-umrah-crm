-- =====================================================================
-- Sesi 1a — Skema awal Umrah Lead CRM
-- Sumber: docs/system-design.md bagian 2 (ERD) + 5g + keputusan 4 Des 2026
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Hapus tabel lama (data tes index.html, disetujui user)
-- ---------------------------------------------------------------------
drop table if exists public.interactions;
drop table if exists public.leads;

-- Schema "private": fungsi internal yang TIDAK boleh dipanggil lewat API
create schema if not exists private;

-- ---------------------------------------------------------------------
-- 1. Enum (nilai tetap)
-- ---------------------------------------------------------------------
create type public.lead_tahap      as enum ('Baru', 'Dihubungi', 'Negosiasi', 'DP', 'Closing', 'Batal');
create type public.lead_kategori   as enum ('COLD', 'WARM', 'HOT');
create type public.lead_sumber     as enum ('Referral', 'Meta Ads', 'Repeat Order');
create type public.message_direction as enum ('in', 'out');
create type public.message_status  as enum ('received', 'sent', 'delivered', 'read', 'failed');
create type public.followup_kind   as enum ('auto', 'manual');
create type public.followup_status as enum ('pending', 'done', 'skipped', 'cancelled');
create type public.activity_type   as enum (
  'lead_created', 'message_in', 'message_out', 'category_changed',
  'stage_changed', 'field_updated', 'followup_done'
);
create type public.rule_type       as enum ('completeness', 'keyword');

-- ---------------------------------------------------------------------
-- 2. Tabel
-- ---------------------------------------------------------------------

-- 2.1 profiles: 1 baris per agen (= auth.users)
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nama_agen       text,
  nama_travel     text,
  followup_days   int[]  not null default '{3,5,7}',
  followup_time   time   not null default '09:00',
  timezone        text   not null default 'Asia/Jakarta',
  is_demo         boolean not null default false,   -- reset_demo_data() hanya untuk akun demo
  created_at      timestamptz not null default now(),
  constraint followup_days_valid check (
    cardinality(followup_days) between 1 and 10
    and 0 < all (followup_days) and 60 >= all (followup_days)
  )
);

-- 2.2 wa_accounts: nomor WABA penerima (mock atau asli)
create table public.wa_accounts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  phone_number_id  text not null unique,     -- dari Meta, untuk routing webhook
  display_phone    text,
  waba_id          text,
  is_sandbox       boolean not null default false,
  created_at       timestamptz not null default now()
);

-- 2.3 packages: Jenis Paket (dropdown), bisa ditambah agen
create table public.packages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  nama        text not null,
  urutan      int  not null default 0,
  aktif       boolean not null default true,
  keywords    text[] not null default '{}',   -- alias untuk ekstraksi (5b)
  created_at  timestamptz not null default now(),
  unique (user_id, nama)
);

-- 2.4 faq_templates: Smart Reply (keyword & jawaban ditulis agen)
create table public.faq_templates (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  judul        text not null,
  jawaban      text not null,                 -- boleh {nama} {paket}
  keywords     text[] not null default '{}',
  aktif        boolean not null default true,
  usage_count  int not null default 0,
  created_at   timestamptz not null default now()
);

-- 2.5 category_rules: aturan COLD/WARM/HOT
create table public.category_rules (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  nama             text not null,
  rule_type        public.rule_type not null,
  target_kategori  public.lead_kategori not null,
  config           jsonb not null default '{}',
  priority         int  not null default 0,
  aktif            boolean not null default true,
  created_at       timestamptz not null default now()
);

-- 2.6 leads
create table public.leads (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  wa_account_id             uuid references public.wa_accounts (id) on delete set null, -- null jika input manual
  nama                      text,
  no_telp                   text not null,             -- format 62xxx
  tanggal_masuk             timestamptz not null default now(),
  package_id                uuid references public.packages (id) on delete set null,
  jumlah_pax                int check (jumlah_pax > 0),
  daerah                    text,
  sumber                    public.lead_sumber,
  kategori                  public.lead_kategori not null default 'COLD',
  kategori_override         boolean not null default false,
  kategori_reason           text,
  kategori_saran            public.lead_kategori,
  kategori_saran_alasan     text,
  kategori_saran_dismissed  boolean not null default false,
  prioritas                 text[] not null default '{}'
                              check (prioritas <@ array['Jadwal', 'Harga', 'Fasilitas']),
  request_khusus            text,
  keterangan                text,
  tahap                     public.lead_tahap not null default 'Baru',
  field_sources             jsonb not null default '{}',  -- {"nama":"auto","jumlah_pax":"manual"}
  last_message_at           timestamptz,
  last_inbound_at           timestamptz,                  -- jendela 24 jam WABA
  unread_count              int not null default 0,
  is_simulated              boolean not null default false,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (user_id, no_telp),
  unique (id, user_id)      -- dipakai FK gabungan di tabel anak
);

-- 2.7 messages
create table public.messages (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid not null,
  user_id        uuid not null default auth.uid(),
  direction      public.message_direction not null,
  body           text,
  wa_message_id  text unique,                  -- anti-duplikat retry webhook
  status         public.message_status not null,
  is_simulated   boolean not null default false,
  template_id    uuid references public.faq_templates (id) on delete set null,
  raw            jsonb,                        -- payload asli Meta
  created_at     timestamptz not null default now(),
  -- lead harus milik user yang sama
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);

-- 2.8 follow_ups
create table public.follow_ups (
  id            uuid primary key default gen_random_uuid(),
  lead_id       uuid not null,
  user_id       uuid not null default auth.uid(),
  due_at        timestamptz not null,
  kind          public.followup_kind not null,
  sequence_day  int,                           -- 3,5,7 untuk auto
  status        public.followup_status not null default 'pending',
  note          text,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);

-- 2.9 activities (log)
create table public.activities (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null,
  user_id     uuid not null default auth.uid(),
  type        public.activity_type not null,
  payload     jsonb not null default '{}',     -- nilai lama -> baru
  created_at  timestamptz not null default now(),
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- 3. Index (query yang sering dipakai + semua foreign key)
-- ---------------------------------------------------------------------
create index on public.wa_accounts    (user_id);
create index on public.packages       (user_id, urutan);
create index on public.faq_templates  (user_id);
create index on public.category_rules (user_id, priority);
create index on public.leads          (user_id, last_message_at desc);
create index on public.leads          (wa_account_id);
create index on public.leads          (package_id);
create index on public.messages       (lead_id, user_id);
create index on public.messages       (lead_id, created_at);
create index on public.messages       (template_id);
create index on public.follow_ups     (lead_id, user_id);
create index on public.follow_ups     (user_id, status, due_at);
create index on public.activities     (lead_id, user_id);
create index on public.activities     (lead_id, created_at);

-- ---------------------------------------------------------------------
-- 4. RLS: agen hanya melihat & mengubah datanya sendiri
-- ---------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.wa_accounts    enable row level security;
alter table public.packages       enable row level security;
alter table public.faq_templates  enable row level security;
alter table public.category_rules enable row level security;
alter table public.leads          enable row level security;
alter table public.messages       enable row level security;
alter table public.follow_ups     enable row level security;
alter table public.activities     enable row level security;

-- profiles: baca & ubah milik sendiri (insert lewat trigger, tidak ada delete)
create policy "profil sendiri - baca" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profil sendiri - ubah" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kolom is_demo tidak boleh diubah dari aplikasi (hanya lewat SQL/service role)
revoke update on public.profiles from authenticated, anon;
grant update (nama_agen, nama_travel, followup_days, followup_time, timezone)
  on public.profiles to authenticated;

-- Tabel lain: satu policy "milik sendiri" untuk semua operasi
do $$
declare t text;
begin
  foreach t in array array[
    'wa_accounts', 'packages', 'faq_templates', 'category_rules',
    'leads', 'messages', 'follow_ups', 'activities'
  ] loop
    execute format(
      'create policy "milik sendiri" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 5. Data default per agen (paket, aturan, contoh template)
--    Dipakai oleh trigger user baru (di bawah) dan reset_demo_data() (1b)
-- ---------------------------------------------------------------------
create or replace function private.seed_default_settings(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Jenis Paket + alias (5b)
  insert into public.packages (user_id, nama, urutan, keywords) values
    (p_user_id, 'Hemat / Promo', 1, '{hemat,promo,murah}'),
    (p_user_id, 'Reguler',       2, '{reguler,regular}'),
    (p_user_id, 'Plus Dubai',    3, '{dubai}'),
    (p_user_id, 'Plus Turkey',   4, '{turki,turkey}'),
    (p_user_id, 'Plus Cairo',    5, '{cairo,kairo,mesir}'),
    (p_user_id, 'Haji',          6, '{haji,"badal haji"}');

  -- Aturan kategori (5g)
  insert into public.category_rules (user_id, nama, rule_type, target_kategori, config, priority) values
    (p_user_id, 'Data lengkap → WARM', 'completeness', 'WARM',
       '{"fields": ["nama", "package_id", "jumlah_pax"]}', 1),
    (p_user_id, 'Request khusus → saran HOT', 'keyword', 'HOT',
       '{"keywords": ["1 kamar", "satu kamar", "sekamar", "kamar quad", "kamar triple",
                      "hotel dekat", "dekat masjid", "kursi roda", "lansia", "bayi", "upgrade"]}', 2),
    (p_user_id, 'Keyword minat → WARM', 'keyword', 'WARM',
       '{"keywords": []}', 3);

  -- Contoh template Smart Reply (hanya referensi, boleh diubah agen)
  insert into public.faq_templates (user_id, judul, jawaban, keywords) values
    (p_user_id, 'Kota keberangkatan',
       'Keberangkatan dari Jakarta {nama}, Terminal 2F Soekarno-Hatta.',
       '{"berangkat dari","dari kota",keberangkatan}'),
    (p_user_id, 'Harga paket',
       'Untuk paket {paket}, harga mulai dari Rp xx juta per orang {nama}. Mau saya kirimkan rinciannya?',
       '{harga,biaya,berapa,brp}'),
    (p_user_id, 'Jadwal keberangkatan',
       'Jadwal terdekat ada di bulan depan {nama}. Rencananya mau berangkat bulan apa?',
       '{jadwal,kapan,"berangkat kapan"}');
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Trigger: user baru → profil + data default
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nama_agen)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nama', split_part(new.email, '@', 1)));
  perform private.seed_default_settings(new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Backfill: user yang sudah ada sebelum migration ini (1 user tes)
do $$
declare u record;
begin
  for u in select id, email, raw_user_meta_data from auth.users
           where id not in (select id from public.profiles) loop
    insert into public.profiles (id, nama_agen)
    values (u.id, coalesce(u.raw_user_meta_data ->> 'nama', split_part(u.email, '@', 1)));
    perform private.seed_default_settings(u.id);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 7. Trigger: lead baru → follow-up otomatis
--    Hari & jam dibaca dari profiles (followup_days, followup_time, timezone).
--    Jadwal tetap dari tanggal_masuk. Kalau profil tidak ada → default 3/5/7, 09:00, Asia/Jakarta.
-- ---------------------------------------------------------------------
create or replace function private.create_auto_followups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_days int[] := '{3,5,7}';
  v_time time  := '09:00';
  v_tz   text  := 'Asia/Jakarta';
begin
  select p.followup_days, p.followup_time, p.timezone
    into v_days, v_time, v_tz
    from public.profiles p
   where p.id = new.user_id;

  if not found then
    v_days := '{3,5,7}'; v_time := '09:00'; v_tz := 'Asia/Jakarta';
  end if;

  -- (tanggal lokal masuk + N hari + jam pengingat) di zona waktu agen → timestamptz
  insert into public.follow_ups (lead_id, user_id, due_at, kind, sequence_day)
  select new.id, new.user_id,
         (((new.tanggal_masuk at time zone v_tz)::date + d) + v_time) at time zone v_tz,
         'auto', d
    from unnest(v_days) as d;

  return new;
end;
$$;

create trigger leads_create_auto_followups
  after insert on public.leads
  for each row execute function private.create_auto_followups();

-- ---------------------------------------------------------------------
-- 8. Trigger: lead pindah ke Closing / Batal → follow-up pending dibatalkan
--    (keputusan user 4 Des 2026: di trigger DB, bukan di route handler)
-- ---------------------------------------------------------------------
create or replace function private.cancel_followups_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.follow_ups
     set status = 'cancelled'
   where lead_id = new.id
     and status = 'pending';
  return new;
end;
$$;

create trigger leads_cancel_followups_on_close
  after update of tahap on public.leads
  for each row
  when (new.tahap in ('Closing', 'Batal') and old.tahap is distinct from new.tahap)
  execute function private.cancel_followups_on_close();

-- ---------------------------------------------------------------------
-- 9. Trigger: updated_at otomatis di leads
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function private.set_updated_at();

-- Fungsi private tidak bisa dipanggil dari API
revoke all on schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 10. Realtime: Inbox, chat, dan Hari Ini ter-update tanpa refresh
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.leads, public.messages, public.follow_ups;
