-- =====================================================================
-- Sesi 1b — reset_demo_data() + seed dummy untuk akun demo (SUS)
-- Sumber: docs/system-design.md 3c + keputusan user 4 Des 2026:
--   - hanya jalan jika profiles.is_demo = true
--   - semua lead & pesan seed is_simulated = true
--   - 1 baris wa_accounts mock (is_sandbox = true)
-- SEMUA DATA DI BAWAH = DUMMY (nama & nomor palsu, 62812000000xx).
--
-- Cara pakai: dipanggil oleh akun demo yang sedang login, mis. dari
-- POST /api/demo/reset → supabase.rpc('reset_demo_data').
-- Fungsi ini hanya menyentuh data milik auth.uid().
-- =====================================================================

create or replace function public.reset_demo_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_now  timestamptz := now();
  v_wa   uuid;
  -- paket
  p_hemat uuid; p_reguler uuid; p_dubai uuid; p_turkey uuid; p_cairo uuid; p_haji uuid;
  -- template
  t_harga uuid; t_jadwal uuid;
  -- lead
  l1 uuid; l2 uuid; l3 uuid; l4 uuid; l5 uuid; l6 uuid; l7 uuid; l8 uuid;
  -- tanggal masuk (relatif terhadap sekarang, supaya demo selalu "segar")
  m1 timestamptz := v_now - interval '2 hours';
  m2 timestamptz := v_now - interval '1 day';
  m3 timestamptz := v_now - interval '3 days';   -- follow-up hari ke-3 = HARI INI
  m4 timestamptz := v_now - interval '4 days';   -- follow-up hari ke-3 = kemarin (Terlambat)
  m5 timestamptz := v_now - interval '5 days';   -- follow-up hari ke-5 = HARI INI
  m6 timestamptz := v_now - interval '7 days';   -- follow-up hari ke-7 = HARI INI
  m7 timestamptz := v_now - interval '10 days';
  m8 timestamptz := v_now - interval '6 days';
begin
  -- -------------------------------------------------------------------
  -- 0. Penjaga: harus login + akun demo
  -- -------------------------------------------------------------------
  if v_uid is null then
    raise exception 'reset_demo_data: harus login';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and is_demo) then
    raise exception 'reset_demo_data: hanya untuk akun demo (is_demo = true)';
  end if;

  -- -------------------------------------------------------------------
  -- 1. Hapus semua data akun demo
  --    (messages, follow_ups, activities ikut terhapus lewat ON DELETE CASCADE)
  -- -------------------------------------------------------------------
  delete from public.leads          where user_id = v_uid;
  delete from public.wa_accounts    where user_id = v_uid;
  delete from public.packages       where user_id = v_uid;
  delete from public.faq_templates  where user_id = v_uid;
  delete from public.category_rules where user_id = v_uid;

  -- Pengaturan follow-up kembali ke default
  update public.profiles
     set followup_days = '{3,5,7}', followup_time = '09:00', timezone = 'Asia/Jakarta',
         nama_agen = 'Agen Demo', nama_travel = 'Travel Demo'
   where id = v_uid;

  -- -------------------------------------------------------------------
  -- 2. Data default: paket, aturan kategori, contoh template
  -- -------------------------------------------------------------------
  perform private.seed_default_settings(v_uid);

  select id into p_hemat   from public.packages where user_id = v_uid and nama = 'Hemat / Promo';
  select id into p_reguler from public.packages where user_id = v_uid and nama = 'Reguler';
  select id into p_dubai   from public.packages where user_id = v_uid and nama = 'Plus Dubai';
  select id into p_turkey  from public.packages where user_id = v_uid and nama = 'Plus Turkey';
  select id into p_cairo   from public.packages where user_id = v_uid and nama = 'Plus Cairo';
  select id into p_haji    from public.packages where user_id = v_uid and nama = 'Haji';
  select id into t_harga   from public.faq_templates where user_id = v_uid and judul = 'Harga paket';
  select id into t_jadwal  from public.faq_templates where user_id = v_uid and judul = 'Jadwal keberangkatan';

  -- -------------------------------------------------------------------
  -- 3. Nomor WABA mock (tidak pernah memanggil Meta)
  -- -------------------------------------------------------------------
  insert into public.wa_accounts (user_id, phone_number_id, display_phone, waba_id, is_sandbox)
  values (v_uid, 'mock-' || v_uid::text, '+62 812-0000-0000', 'mock-waba', true)
  returning id into v_wa;

  -- -------------------------------------------------------------------
  -- 4. Lead dummy (8). Trigger otomatis membuat follow-up 3/5/7.
  --    Kategori diisi sesuai aturan 5d:
  --    COLD = Nama/Paket/Pax belum lengkap · WARM = lengkap · HOT = dipilih agen
  -- -------------------------------------------------------------------

  -- L1 COLD · Baru · baru masuk, belum dibalas
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, sumber,
      kategori, kategori_reason, prioritas, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Siti Rahmawati', '6281200000001', m1, 'Meta Ads',
      'COLD', 'COLD: Jenis Paket, Jumlah Pax belum ada', '{Harga,Jadwal}', 'Baru',
      '{"nama":"auto","prioritas":"auto"}',
      m1 + interval '1 minute', m1 + interval '1 minute', 2, true)
  returning id into l1;

  -- L2 COLD · Baru · nama profil WA kosong
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, sumber,
      kategori, kategori_reason, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, null, '6281200000002', m2, p_turkey, 'Meta Ads',
      'COLD', 'COLD: Nama, Jumlah Pax belum ada', 'Baru',
      '{"package_id":"auto"}',
      m2, m2, 1, true)
  returning id into l2;

  -- L3 WARM · Dihubungi · follow-up hari ke-3 jatuh HARI INI
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax,
      daerah, sumber, kategori, kategori_reason, prioritas, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Rudi Hartono', '6281200000003', m3, p_reguler, 4,
      'Bekasi', 'Meta Ads', 'WARM', 'WARM: Nama, Jenis Paket, Jumlah Pax lengkap', '{Harga}', 'Dihubungi',
      '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}',
      m3 + interval '30 minutes', m3, 0, true)
  returning id into l3;

  -- L4 WARM + SARAN HOT (demo banner "Jadikan HOT / Abaikan") · follow-up hari ke-3 Terlambat
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax,
      sumber, kategori, kategori_reason, kategori_saran, kategori_saran_alasan,
      prioritas, request_khusus, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Dewi Lestari', '6281200000004', m4, p_dubai, 2,
      'Referral', 'WARM', 'WARM: Nama, Jenis Paket, Jumlah Pax lengkap', 'HOT', 'Ada request khusus: ''1 kamar''',
      '{Fasilitas}', '1 kamar', 'Dihubungi',
      '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","request_khusus":"auto"}',
      m4 + interval '2 hours', m4 + interval '2 hours', 1, true)
  returning id into l4;

  -- L5 HOT (dipilih agen) · Negosiasi · follow-up hari ke-5 HARI INI
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax,
      daerah, sumber, kategori, kategori_reason, prioritas, request_khusus, keterangan, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Agus Wijaya', '6281200000005', m5, p_hemat, 3,
      'Depok', 'Referral', 'HOT', 'HOT: dipilih agen', '{Harga,Fasilitas}', 'kursi roda',
      'Ibu sudah lansia, perlu kursi roda di bandara', 'Negosiasi',
      '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","request_khusus":"auto","keterangan":"manual","daerah":"manual"}',
      m5 + interval '1 day', m5 + interval '1 day', 0, true)
  returning id into l5;

  -- L6 WARM · DP · follow-up hari ke-7 HARI INI · chat terakhir > 24 jam (demo "Buka di WhatsApp")
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax,
      daerah, sumber, kategori, kategori_reason, prioritas, tahap, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Fitri Handayani', '6281200000006', m6, p_cairo, 5,
      'Bogor', 'Meta Ads', 'WARM', 'WARM: Nama, Jenis Paket, Jumlah Pax lengkap', '{Jadwal}', 'DP',
      '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}',
      m6 + interval '2 days', m6 + interval '2 days', 0, true)
  returning id into l6;

  -- L7 HOT · Closing (follow-up dibatalkan)
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax,
      daerah, sumber, kategori, kategori_reason, tahap, keterangan, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Hendra Gunawan', '6281200000007', m7, p_reguler, 2,
      'Jakarta Timur', 'Repeat Order', 'HOT', 'HOT: dipilih agen', 'Closing', 'Sudah lunas',
      '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","keterangan":"manual","daerah":"manual"}',
      m7 + interval '3 days', m7 + interval '3 days', 0, true)
  returning id into l7;

  -- L8 COLD · Batal (follow-up dibatalkan)
  insert into public.leads (user_id, wa_account_id, nama, no_telp, tanggal_masuk, package_id,
      sumber, kategori, kategori_reason, tahap, keterangan, field_sources,
      last_message_at, last_inbound_at, unread_count, is_simulated)
  values (v_uid, v_wa, 'Yuni Kartika', '6281200000008', m8, p_haji,
      'Referral', 'COLD', 'COLD: Jumlah Pax belum ada', 'Batal', 'Belum ada dana, mungkin tahun depan',
      '{"nama":"auto","package_id":"auto","keterangan":"manual"}',
      m8 + interval '1 day', m8 + interval '1 day', 0, true)
  returning id into l8;

  -- -------------------------------------------------------------------
  -- 5. Chat dummy (semua is_simulated = true)
  -- -------------------------------------------------------------------
  insert into public.messages (lead_id, user_id, direction, body, wa_message_id, status, is_simulated, template_id, created_at) values
    -- L1
    (l1, v_uid, 'in',  'Assalamualaikum kak, mau tanya paket umroh bulan Maret',      'wamid.mock.' || gen_random_uuid(), 'received', true, null, m1),
    (l1, v_uid, 'in',  'Harganya berapa ya kak?',                                     'wamid.mock.' || gen_random_uuid(), 'received', true, null, m1 + interval '1 minute'),
    -- L2
    (l2, v_uid, 'in',  'Paket yg turki masih ada kak?',                               'wamid.mock.' || gen_random_uuid(), 'received', true, null, m2),
    -- L3
    (l3, v_uid, 'in',  'Siang kak, saya Rudi. Mau umroh reguler utk 4 org, brp ya?',  'wamid.mock.' || gen_random_uuid(), 'received', true, null, m3),
    (l3, v_uid, 'out', 'Waalaikumsalam Pak Rudi. Untuk paket Reguler, harga mulai dari Rp xx juta per orang. Mau saya kirimkan rinciannya?',
                                                                                     'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, m3 + interval '30 minutes'),
    -- L4
    (l4, v_uid, 'in',  'Kak, paket dubai utk 2 orang ada?',                           'wamid.mock.' || gen_random_uuid(), 'received', true, null, m4),
    (l4, v_uid, 'out', 'Ada Bu Dewi, untuk 2 orang bisa. Rencana berangkat bulan apa?', 'wamid.mock.' || gen_random_uuid(), 'read',     true, null, m4 + interval '1 hour'),
    (l4, v_uid, 'in',  'Kami suami istri, minta 1 kamar ya kak, hotelnya yg dekat',   'wamid.mock.' || gen_random_uuid(), 'received', true, null, m4 + interval '2 hours'),
    -- L5
    (l5, v_uid, 'in',  'Assalamualaikum, paket promo utk 3 orang kak. Ibu saya pakai kursi roda', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, m5),
    (l5, v_uid, 'out', 'Waalaikumsalam Pak Agus, bisa kami siapkan kursi roda di bandara.', 'wamid.mock.' || gen_random_uuid(), 'read',     true, null, m5 + interval '1 hour'),
    (l5, v_uid, 'in',  'Kalau DP bisa dicicil kak?',                                  'wamid.mock.' || gen_random_uuid(), 'received', true, null, m5 + interval '1 day'),
    -- L6
    (l6, v_uid, 'in',  'Kak, jadwal paket cairo kapan aja? Kami 5 orang',             'wamid.mock.' || gen_random_uuid(), 'received', true, null, m6),
    (l6, v_uid, 'out', 'Jadwal terdekat ada di bulan depan Bu Fitri. Rencananya mau berangkat bulan apa?',
                                                                                     'wamid.mock.' || gen_random_uuid(), 'read',     true, t_jadwal, m6 + interval '1 hour'),
    (l6, v_uid, 'in',  'Sudah transfer DP ya kak',                                    'wamid.mock.' || gen_random_uuid(), 'received', true, null, m6 + interval '2 days'),
    -- L7
    (l7, v_uid, 'in',  'Kak saya mau daftar lagi paket reguler, berdua dengan istri', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, m7),
    (l7, v_uid, 'out', 'Alhamdulillah, terima kasih Pak Hendra. Saya bantu prosesnya.', 'wamid.mock.' || gen_random_uuid(), 'read',     true, null, m7 + interval '1 hour'),
    (l7, v_uid, 'in',  'Pelunasan sudah saya transfer kak',                           'wamid.mock.' || gen_random_uuid(), 'received', true, null, m7 + interval '3 days'),
    -- L8
    (l8, v_uid, 'in',  'Kak info haji dong',                                          'wamid.mock.' || gen_random_uuid(), 'received', true, null, m8),
    (l8, v_uid, 'out', 'Baik Bu Yuni, untuk berapa orang rencananya?',                'wamid.mock.' || gen_random_uuid(), 'read',     true, null, m8 + interval '1 hour'),
    (l8, v_uid, 'in',  'Nanti dulu kak, belum ada dana',                              'wamid.mock.' || gen_random_uuid(), 'received', true, null, m8 + interval '1 day');

  -- Hitungan pemakaian template sesuai chat di atas
  update public.faq_templates set usage_count = 1 where id in (t_harga, t_jadwal);

  -- -------------------------------------------------------------------
  -- 6. Status follow-up yang realistis
  -- -------------------------------------------------------------------
  -- L5: hari ke-3 sudah dikerjakan
  update public.follow_ups set status = 'done', completed_at = m5 + interval '3 days'
   where lead_id = l5 and sequence_day = 3;
  -- L6: hari ke-3 & ke-5 sudah dikerjakan
  update public.follow_ups set status = 'done', completed_at = m6 + (sequence_day || ' days')::interval
   where lead_id = l6 and sequence_day in (3, 5);
  -- L7 Closing, L8 Batal: semua dibatalkan
  update public.follow_ups set status = 'cancelled'
   where lead_id in (l7, l8) and status = 'pending';

  -- -------------------------------------------------------------------
  -- 7. Log activities
  -- -------------------------------------------------------------------
  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select l.id, v_uid, 'lead_created', '{"via":"seed"}', l.tanggal_masuk
    from public.leads l where l.user_id = v_uid;

  insert into public.activities (lead_id, user_id, type, payload, created_at) values
    (l3, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Dihubungi"}', m3 + interval '30 minutes'),
    (l4, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Dihubungi"}', m4 + interval '1 hour'),
    (l5, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Dihubungi"}', m5 + interval '1 hour'),
    (l5, v_uid, 'category_changed', '{"dari":"WARM","ke":"HOT","oleh":"agen"}', m5 + interval '2 hours'),
    (l5, v_uid, 'stage_changed',    '{"dari":"Dihubungi","ke":"Negosiasi"}', m5 + interval '1 day'),
    (l6, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Dihubungi"}', m6 + interval '1 hour'),
    (l6, v_uid, 'stage_changed',    '{"dari":"Dihubungi","ke":"DP"}', m6 + interval '2 days'),
    (l7, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Closing"}', m7 + interval '3 days'),
    (l8, v_uid, 'stage_changed',    '{"dari":"Baru","ke":"Batal"}', m8 + interval '1 day');

  return jsonb_build_object(
    'leads',      (select count(*) from public.leads      where user_id = v_uid),
    'messages',   (select count(*) from public.messages   where user_id = v_uid),
    'follow_ups', (select count(*) from public.follow_ups where user_id = v_uid),
    'reset_at',   v_now
  );
end;
$$;

-- Hanya user yang login yang boleh memanggil (pengecekan is_demo ada di dalam fungsi)
revoke all on function public.reset_demo_data() from public, anon;
grant execute on function public.reset_demo_data() to authenticated;
