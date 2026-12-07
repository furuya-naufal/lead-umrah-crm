-- =====================================================================
-- Sesi 9e — reset_demo_data() v2: seed demo ±25 lead (akun demo SUS)
-- Sumber: keputusan user 7 Des 2026 (Sesi 9).
--   - menggantikan fungsi dari 20261204000100 (nama & tanda tangan fungsi SAMA, hanya isinya)
--   - hanya jalan jika profiles.is_demo = true (tidak berubah)
--   - 25 lead: semua tahap (Baru 6 · Dihubungi 7 · Negosiasi 5 · DP 2 · Closing 3 · Batal 2),
--     COLD 7 · WARM 13 (2 dengan Saran HOT) · HOT 5, semua Jenis Paket, tanggal masuk 30 menit–18 hari lalu
--   - profil demo: agen "Rayyan Malik", travel "Rihlah Nusantara Tour" (fiktif)
--   - semua lead & pesan is_simulated = true; 1 wa_accounts mock (is_sandbox = true)
-- SEMUA DATA = FIKTIF (nama & nomor palsu, 62812000000xx). Tidak ada data pelanggan asli (aturan 5).
--
-- Tanggal dibuat RELATIF terhadap now() supaya demo selalu "segar". Hari Ini yang diharapkan
-- (di hari reset): 2 Terlambat · 7 Hari Ini (6 otomatis + 1 manual) · 6 Besok (5 otomatis + 1 manual)
-- → badge bottom nav 9 (Terlambat + Hari Ini).
-- Dipanggil oleh akun demo yang sedang login (skrip `pnpm demo:reset`, Sesi 9f).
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
  -- awal hari ini (WIB) → batas "Terlambat" / "Hari Ini"
  v_today_start timestamptz := (date_trunc('day', v_now at time zone 'Asia/Jakarta')) at time zone 'Asia/Jakarta';
  -- paket
  p_hemat uuid; p_reguler uuid; p_dubai uuid; p_turkey uuid; p_cairo uuid; p_haji uuid;
  -- template
  t_harga uuid; t_jadwal uuid;
  -- id lead (indeks 1..25) dan tanggal masuk (indeks sama)
  l  uuid[] := '{}';
  tm timestamptz[] := '{}';
  ago interval[] := array[
    /* 1 */ '2 hours',  /* 2 */ '20 hours', /* 3 */ '3 days',  /* 4 */ '4 days',  /* 5 */ '5 days',
    /* 6 */ '7 days',   /* 7 */ '10 days',  /* 8 */ '6 days',  /* 9 */ '2 days',  /* 10 */ '1 day',
    /* 11 */ '8 days',  /* 12 */ '3 days',  /* 13 */ '12 days', /* 14 */ '9 days', /* 15 */ '15 days',
    /* 16 */ '5 hours', /* 17 */ '5 days',  /* 18 */ '2 days', /* 19 */ '18 days', /* 20 */ '4 days',
    /* 21 */ '6 days',  /* 22 */ '11 days', /* 23 */ '30 minutes', /* 24 */ '14 days', /* 25 */ '7 days'
  ]::interval[];
  unread int[] := array[2,2,0,1,0, 0,0,0,2,0, 0,1,0,0,0, 1,1,1,0,0, 0,0,1,0,0];
  i int;
  c_warm constant text := 'WARM: Nama, Jenis Paket, Jumlah Pax lengkap';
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

  -- Profil demo + pengaturan follow-up kembali ke default
  update public.profiles
     set followup_days = '{3,5,7}', followup_time = '09:00', timezone = 'Asia/Jakarta',
         nama_agen = 'Rayyan Malik', nama_travel = 'Rihlah Nusantara Tour'
   where id = v_uid;

  -- -------------------------------------------------------------------
  -- 2. Data default: paket, aturan kategori, template (lalu isi harga yang terdengar nyata)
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

  update public.faq_templates
     set jawaban = 'Untuk paket {paket}, harga mulai dari Rp 27 juta per orang {nama}, sudah termasuk tiket, hotel, dan visa. Mau saya kirimkan rinciannya?'
   where id = t_harga;

  -- -------------------------------------------------------------------
  -- 3. Nomor WABA mock (tidak pernah memanggil Meta)
  -- -------------------------------------------------------------------
  insert into public.wa_accounts (user_id, phone_number_id, display_phone, waba_id, is_sandbox)
  values (v_uid, 'mock-' || v_uid::text, '+62 812-0000-0000', 'mock-waba', true)
  returning id into v_wa;

  -- -------------------------------------------------------------------
  -- 4. Lead (25). Trigger otomatis membuat follow-up 3/5/7 dari tanggal masuk.
  --    Kategori sesuai aturan 5d: COLD = Nama/Paket/Pax belum lengkap · WARM = lengkap · HOT = dipilih agen
  -- -------------------------------------------------------------------
  for i in 1..25 loop
    l[i]  := gen_random_uuid();
    tm[i] := v_now - ago[i];
  end loop;

  insert into public.leads (id, user_id, wa_account_id, nama, no_telp, tanggal_masuk, created_at, package_id, jumlah_pax,
      daerah, sumber, kategori, kategori_override, kategori_reason, kategori_saran, kategori_saran_alasan,
      prioritas, request_khusus, keterangan, tahap, field_sources, is_simulated)
  values
  -- 1 · COLD · Baru · baru masuk, belum dibalas
  (l[1], v_uid, v_wa, 'Siti Rahmawati', '6281200000001', tm[1], tm[1], null, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Jenis Paket, Jumlah Pax belum ada', null, null,
     '{Harga}', null, null, 'Baru', '{"nama":"auto","prioritas":"auto"}', true),
  -- 2 · COLD · Baru · nama profil WA kosong
  (l[2], v_uid, v_wa, null, '6281200000002', tm[2], tm[2], p_turkey, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Nama, Jumlah Pax belum ada', null, null,
     '{}', null, null, 'Baru', '{"package_id":"auto"}', true),
  -- 3 · WARM · Dihubungi · follow-up hari ke-3 jatuh HARI INI
  (l[3], v_uid, v_wa, 'Rudi Hartono', '6281200000003', tm[3], tm[3], p_reguler, 4, 'Bekasi', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Harga}', null, null, 'Dihubungi', '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}', true),
  -- 4 · WARM + SARAN HOT (banner "Jadikan HOT / Abaikan") · follow-up hari ke-3 Terlambat
  (l[4], v_uid, v_wa, 'Dewi Lestari', '6281200000004', tm[4], tm[4], p_dubai, 2, null, 'Referral',
     'WARM', false, c_warm, 'HOT', 'Ada request khusus: ''1 kamar''',
     '{Fasilitas}', '1 kamar', null, 'Dihubungi', '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","request_khusus":"auto"}', true),
  -- 5 · HOT (saran diterima agen) · Negosiasi · follow-up hari ke-5 HARI INI
  (l[5], v_uid, v_wa, 'Agus Wijaya', '6281200000005', tm[5], tm[5], p_hemat, 3, 'Depok', 'Referral',
     'HOT', false, 'HOT: saran diterima agen · Ada request khusus: ''kursi roda''', null, null,
     '{Harga,Fasilitas}', 'kursi roda', 'Ibu sudah lansia, perlu kursi roda di bandara', 'Negosiasi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","request_khusus":"auto","keterangan":"manual","daerah":"manual"}', true),
  -- 6 · WARM · DP · follow-up hari ke-7 HARI INI · chat terakhir > 24 jam (demo "Buka di WhatsApp")
  (l[6], v_uid, v_wa, 'Fitri Handayani', '6281200000006', tm[6], tm[6], p_cairo, 5, 'Bogor', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Jadwal}', null, 'DP sudah masuk, tinggal pelunasan', 'DP',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 7 · HOT (manual) · Closing
  (l[7], v_uid, v_wa, 'Hendra Gunawan', '6281200000007', tm[7], tm[7], p_reguler, 2, 'Jakarta Timur', 'Repeat Order',
     'HOT', true, 'HOT: diubah manual oleh agen · Pelanggan lama, sudah lunas', null, null,
     '{}', null, 'Sudah lunas', 'Closing',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","keterangan":"manual","daerah":"manual"}', true),
  -- 8 · COLD · Batal
  (l[8], v_uid, v_wa, 'Yuni Kartika', '6281200000008', tm[8], tm[8], p_haji, null, null, 'Referral',
     'COLD', false, 'COLD: Jumlah Pax belum ada', null, null,
     '{}', null, 'Belum ada dana, mungkin tahun depan', 'Batal',
     '{"nama":"auto","package_id":"auto","keterangan":"manual"}', true),
  -- 9 · WARM · Baru · follow-up hari ke-3 BESOK
  (l[9], v_uid, v_wa, 'Ahmad Fauzi', '6281200000009', tm[9], tm[9], p_turkey, 6, 'Surabaya', 'Referral',
     'WARM', false, c_warm, null, null,
     '{}', null, 'Rombongan keluarga', 'Baru',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 10 · COLD · Dihubungi · jumlah orang belum pasti
  (l[10], v_uid, v_wa, 'Nurhaliza Putri', '6281200000010', tm[10], tm[10], p_reguler, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Jumlah Pax belum ada', null, null,
     '{}', null, null, 'Dihubungi', '{"nama":"auto","package_id":"auto"}', true),
  -- 11 · WARM · Negosiasi · follow-up hari ke-7 Terlambat
  (l[11], v_uid, v_wa, 'Bambang Setiawan', '6281200000011', tm[11], tm[11], p_dubai, 3, 'Tangerang', 'Referral',
     'WARM', false, c_warm, null, null,
     '{Jadwal}', null, 'Mau diskusi dulu dengan istri', 'Negosiasi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 12 · WARM · Dihubungi · follow-up hari ke-3 HARI INI
  (l[12], v_uid, v_wa, 'Rina Marlina', '6281200000012', tm[12], tm[12], p_hemat, 2, 'Cibubur', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Jadwal}', null, null, 'Dihubungi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}', true),
  -- 13 · HOT (manual) · DP · ada follow-up manual HARI INI
  (l[13], v_uid, v_wa, 'Eko Prasetyo', '6281200000013', tm[13], tm[13], p_turkey, 4, 'Bandung', 'Referral',
     'HOT', true, 'HOT: diubah manual oleh agen · Sudah transfer DP', null, null,
     '{Fasilitas}', 'hotel dekat masjid', 'DP Rp 5 juta, pelunasan 30 hari sebelum berangkat', 'DP',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","request_khusus":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 14 · WARM · Negosiasi
  (l[14], v_uid, v_wa, 'Salma Azzahra', '6281200000014', tm[14], tm[14], p_cairo, 2, 'Depok', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Harga}', null, 'Minta diskon untuk 2 orang', 'Negosiasi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 15 · HOT (manual) · Closing · pelanggan lama
  (l[15], v_uid, v_wa, 'Taufik Hidayat', '6281200000015', tm[15], tm[15], p_dubai, 6, 'Semarang', 'Repeat Order',
     'HOT', true, 'HOT: diubah manual oleh agen · Pelanggan lama, siap berangkat', null, null,
     '{}', null, 'Rombongan 6 orang, sudah lunas', 'Closing',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 16 · COLD · Baru
  (l[16], v_uid, v_wa, 'Lestari Wulandari', '6281200000016', tm[16], tm[16], p_reguler, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Jumlah Pax belum ada', null, null,
     '{Jadwal}', null, null, 'Baru', '{"nama":"auto","package_id":"auto","prioritas":"auto"}', true),
  -- 17 · WARM · Dihubungi · follow-up hari ke-5 HARI INI · chat terakhir masih dalam 24 jam
  (l[17], v_uid, v_wa, 'Muhammad Iqbal', '6281200000017', tm[17], tm[17], p_turkey, 2, 'Bekasi', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Jadwal}', null, null, 'Dihubungi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}', true),
  -- 18 · WARM + SARAN HOT · Baru · follow-up hari ke-3 BESOK
  (l[18], v_uid, v_wa, 'Aisyah Nur Fadillah', '6281200000018', tm[18], tm[18], p_reguler, 5, 'Bogor', 'Referral',
     'WARM', false, c_warm, 'HOT', 'Ada request khusus: ''lansia''',
     '{Fasilitas}', 'lansia', null, 'Baru',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","request_khusus":"auto","daerah":"manual"}', true),
  -- 19 · COLD · Batal
  (l[19], v_uid, v_wa, 'Joko Santoso', '6281200000019', tm[19], tm[19], p_hemat, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Jumlah Pax belum ada', null, null,
     '{Harga}', null, 'Pilih travel lain yang lebih murah', 'Batal',
     '{"nama":"auto","package_id":"auto","prioritas":"auto","keterangan":"manual"}', true),
  -- 20 · WARM · Negosiasi · follow-up hari ke-5 BESOK
  (l[20], v_uid, v_wa, 'Mega Puspita', '6281200000020', tm[20], tm[20], p_cairo, 4, 'Jakarta Selatan', 'Referral',
     'WARM', false, c_warm, null, null,
     '{Harga}', null, 'Minta DP bisa dicicil 2 kali', 'Negosiasi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 21 · WARM · Dihubungi · follow-up hari ke-7 BESOK
  (l[21], v_uid, v_wa, 'Rizky Ramadhan', '6281200000021', tm[21], tm[21], p_reguler, 3, 'Karawang', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Harga}', null, null, 'Dihubungi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual"}', true),
  -- 22 · HOT (saran diterima agen) · Negosiasi
  (l[22], v_uid, v_wa, 'Maryam Sulaiman', '6281200000022', tm[22], tm[22], p_haji, 2, 'Jakarta Barat', 'Referral',
     'HOT', false, 'HOT: saran diterima agen · Ada request khusus: ''lansia''', null, null,
     '{Harga,Fasilitas}', 'lansia', 'Butuh pendamping khusus lansia', 'Negosiasi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","request_khusus":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 23 · COLD · Baru · pesan suara (voice note)
  (l[23], v_uid, v_wa, 'Dimas Saputra', '6281200000023', tm[23], tm[23], null, null, null, 'Meta Ads',
     'COLD', false, 'COLD: Jenis Paket, Jumlah Pax belum ada', null, null,
     '{}', null, null, 'Baru', '{"nama":"auto"}', true),
  -- 24 · WARM · Closing
  (l[24], v_uid, v_wa, 'Citra Anggraini', '6281200000024', tm[24], tm[24], p_turkey, 2, 'Jakarta Utara', 'Meta Ads',
     'WARM', false, c_warm, null, null,
     '{Jadwal}', null, 'Sudah lunas, dokumen diproses', 'Closing',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","prioritas":"auto","daerah":"manual","keterangan":"manual"}', true),
  -- 25 · WARM · Dihubungi · follow-up hari ke-7 HARI INI
  (l[25], v_uid, v_wa, 'Wahyu Nugroho', '6281200000025', tm[25], tm[25], p_reguler, 2, 'Tangerang Selatan', 'Referral',
     'WARM', false, c_warm, null, null,
     '{}', null, null, 'Dihubungi',
     '{"nama":"auto","package_id":"auto","jumlah_pax":"auto","daerah":"manual"}', true);

  -- -------------------------------------------------------------------
  -- 5. Chat (semua is_simulated = true). Pesan non-teks: raw berisi jenis pesan ala Meta.
  -- -------------------------------------------------------------------
  insert into public.messages (lead_id, user_id, direction, body, wa_message_id, status, is_simulated, template_id, raw, created_at) values
    -- 1 Siti (belum dibalas)
    (l[1], v_uid, 'in',  'Assalamualaikum kak, mau tanya paket umroh bulan Maret',        'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[1]),
    (l[1], v_uid, 'in',  'Harganya berapa ya kak?',                                       'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[1] + interval '1 minute'),
    -- 2 (tanpa nama)
    (l[2], v_uid, 'in',  'Paket yg turki masih ada kak?',                                 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[2]),
    (l[2], v_uid, 'in',  'Berangkat dari kota mana aja ya?',                              'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[2] + interval '10 minutes'),
    -- 3 Rudi
    (l[3], v_uid, 'in',  'Siang kak, saya Rudi. Mau umroh reguler utk 4 org, brp ya?',    'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[3]),
    (l[3], v_uid, 'out', 'Waalaikumsalam Pak Rudi. Untuk paket Reguler, harga mulai dari Rp 27 juta per orang. Mau saya kirimkan rinciannya?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, null, tm[3] + interval '30 minutes'),
    -- 4 Dewi
    (l[4], v_uid, 'in',  'Kak, paket dubai utk 2 orang ada?',                             'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[4]),
    (l[4], v_uid, 'out', 'Ada Bu Dewi, untuk 2 orang bisa. Rencana berangkat bulan apa?', 'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[4] + interval '1 hour'),
    (l[4], v_uid, 'in',  'Kami suami istri, minta 1 kamar ya kak, hotelnya yg dekat',     'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[4] + interval '2 hours'),
    -- 5 Agus
    (l[5], v_uid, 'in',  'Assalamualaikum, paket promo utk 3 orang kak. Ibu saya pakai kursi roda', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[5]),
    (l[5], v_uid, 'out', 'Waalaikumsalam Pak Agus, bisa kami siapkan kursi roda di bandara.', 'wamid.mock.' || gen_random_uuid(), 'read',   true, null, null, tm[5] + interval '1 hour'),
    (l[5], v_uid, 'in',  'Kalau DP bisa dicicil kak?',                                    'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[5] + interval '1 day'),
    (l[5], v_uid, 'out', 'Bisa Pak, DP dicicil 2 kali. Nanti saya kirim rincian pembayarannya.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[5] + interval '1 day 1 hour'),
    -- 6 Fitri (+ gambar bukti transfer)
    (l[6], v_uid, 'in',  'Kak, jadwal paket cairo kapan aja? Kami 5 orang',               'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[6]),
    (l[6], v_uid, 'out', 'Jadwal terdekat ada di bulan depan Bu Fitri. Rencananya mau berangkat bulan apa?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_jadwal, null, tm[6] + interval '1 hour'),
    (l[6], v_uid, 'in',  'Sudah transfer DP ya kak',                                      'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[6] + interval '2 days'),
    (l[6], v_uid, 'in',  null,                                                            'wamid.mock.' || gen_random_uuid(), 'received', true, null,
       '{"messages":[{"type":"image","image":{"id":"seed-img-bukti-dp","mime_type":"image/jpeg"}}]}'::jsonb, tm[6] + interval '2 days 1 minute'),
    -- 7 Hendra
    (l[7], v_uid, 'in',  'Kak saya mau daftar lagi paket reguler, berdua dengan istri',   'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[7]),
    (l[7], v_uid, 'out', 'Alhamdulillah, terima kasih Pak Hendra. Saya bantu prosesnya.', 'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[7] + interval '1 hour'),
    (l[7], v_uid, 'in',  'Pelunasan sudah saya transfer kak',                             'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[7] + interval '3 days'),
    (l[7], v_uid, 'out', 'Terima kasih Pak Hendra, pelunasan sudah kami terima.',         'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[7] + interval '3 days 1 hour'),
    -- 8 Yuni
    (l[8], v_uid, 'in',  'Kak info haji dong',                                            'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[8]),
    (l[8], v_uid, 'out', 'Baik Bu Yuni, untuk berapa orang rencananya?',                  'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[8] + interval '1 hour'),
    (l[8], v_uid, 'in',  'Nanti dulu kak, belum ada dana',                                'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[8] + interval '1 day'),
    -- 9 Ahmad
    (l[9], v_uid, 'in',  'Assalamualaikum, saya Ahmad. Mau daftar umroh plus Turki utk 6 orang, rombongan keluarga', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[9]),
    (l[9], v_uid, 'in',  'Dari kota mana berangkatnya ya kak?',                           'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[9] + interval '5 minutes'),
    -- 10 Nurhaliza
    (l[10], v_uid, 'in',  'Kak, info paket reguler dong',                                 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[10]),
    (l[10], v_uid, 'out', 'Baik Kak Nurhaliza, rencananya berapa orang yang berangkat?',  'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[10] + interval '20 minutes'),
    (l[10], v_uid, 'in',  'Belum fix kak, nanti saya kabari ya',                          'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[10] + interval '3 hours'),
    -- 11 Bambang
    (l[11], v_uid, 'in',  'Assalamualaikum, saya Bambang, tertarik paket plus Dubai utk 3 org', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[11]),
    (l[11], v_uid, 'out', 'Waalaikumsalam Pak Bambang. Jadwal terdekat ada di bulan depan. Rencananya mau berangkat bulan apa?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_jadwal, null, tm[11] + interval '1 hour'),
    (l[11], v_uid, 'in',  'Kalau berangkat bulan April ada kak? Hotelnya bintang berapa?', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[11] + interval '1 day'),
    (l[11], v_uid, 'out', 'Ada Pak, hotelnya bintang 4 di Makkah. Saya kirim detailnya ya.', 'wamid.mock.' || gen_random_uuid(), 'read',   true, null, null, tm[11] + interval '1 day 1 hour'),
    (l[11], v_uid, 'in',  'Oke kak, saya diskusi dulu sama istri',                        'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[11] + interval '3 days'),
    -- 12 Rina
    (l[12], v_uid, 'in',  'Halo kak, saya Rina. Ada paket hemat utk 2 orang?',            'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[12]),
    (l[12], v_uid, 'out', 'Ada Bu Rina, untuk 2 orang bisa. Rencana berangkat kapan?',    'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[12] + interval '45 minutes'),
    (l[12], v_uid, 'in',  'Rencananya bulan Februari kak',                                'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[12] + interval '2 hours'),
    -- 13 Eko
    (l[13], v_uid, 'in',  'Kak, plus Turki 4 orang jadi ya. Hotelnya yg dekat masjid bisa?', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[13]),
    (l[13], v_uid, 'out', 'Bisa Pak Eko, kami usahakan hotel terdekat. Untuk DP silakan transfer ke rekening kami.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[13] + interval '1 hour'),
    (l[13], v_uid, 'in',  'Sudah transfer DP 5 juta ya kak',                              'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[13] + interval '4 days'),
    (l[13], v_uid, 'out', 'Terima kasih Pak Eko, DP sudah kami terima. Tinggal pelunasan H-30.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[13] + interval '4 days 1 hour'),
    -- 14 Salma
    (l[14], v_uid, 'in',  'Assalamualaikum, saya Salma. Plus Cairo utk 2 org brp ya?',    'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[14]),
    (l[14], v_uid, 'out', 'Untuk paket Plus Cairo, harga mulai dari Rp 27 juta per orang Bu Salma. Mau saya kirimkan rinciannya?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, null, tm[14] + interval '1 hour'),
    (l[14], v_uid, 'in',  'Bisa nego sedikit gak kak? Kami berdua',                       'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[14] + interval '1 day'),
    (l[14], v_uid, 'out', 'Untuk 2 orang kami usahakan diskon, Bu Salma. Saya cek dulu ya.', 'wamid.mock.' || gen_random_uuid(), 'read',  true, null, null, tm[14] + interval '1 day 2 hours'),
    -- 15 Taufik
    (l[15], v_uid, 'in',  'Kak, saya Taufik yg tahun lalu. Mau berangkat lagi plus Dubai, rombongan 6 orang', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[15]),
    (l[15], v_uid, 'out', 'Alhamdulillah Pak Taufik, selamat datang kembali. Saya siapkan penawarannya.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[15] + interval '1 hour'),
    (l[15], v_uid, 'in',  'Sudah lunas ya kak, bukti transfer sudah saya kirim',          'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[15] + interval '6 days'),
    (l[15], v_uid, 'out', 'Terima kasih Pak, pelunasan sudah kami terima. Visa kami proses.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[15] + interval '6 days 2 hours'),
    -- 16 Lestari
    (l[16], v_uid, 'in',  'Halo kak, paket reguler kapan berangkat ya?',                  'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[16]),
    -- 17 Iqbal
    (l[17], v_uid, 'in',  'Kak saya Iqbal, plus turki 2 orang, jadwal terdekat kapan?',   'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[17]),
    (l[17], v_uid, 'out', 'Jadwal terdekat ada di bulan depan Pak Iqbal. Rencananya mau berangkat bulan apa?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_jadwal, null, tm[17] + interval '1 hour'),
    (l[17], v_uid, 'in',  'Bulan Mei ada kak?',                                           'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, v_now - interval '3 hours'),
    -- 18 Aisyah
    (l[18], v_uid, 'in',  'Assalamualaikum, saya Aisyah. Paket reguler utk 5 orang, ada 2 org lansia', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[18]),
    -- 19 Joko
    (l[19], v_uid, 'in',  'Info paket hemat kak',                                         'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[19]),
    (l[19], v_uid, 'out', 'Baik Pak Joko, untuk berapa orang?',                           'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[19] + interval '1 hour'),
    (l[19], v_uid, 'in',  'Maaf kak, saya ikut travel lain saja',                         'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[19] + interval '2 days'),
    -- 20 Mega
    (l[20], v_uid, 'in',  'Halo kak, saya Mega, plus Cairo utk 4 orang (keluarga)',       'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[20]),
    (l[20], v_uid, 'out', 'Untuk paket Plus Cairo, harga mulai dari Rp 27 juta per orang Bu Mega. Mau saya kirimkan rinciannya?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, null, tm[20] + interval '1 hour'),
    (l[20], v_uid, 'in',  'Boleh cicil DP kak?',                                          'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[20] + interval '1 day'),
    (l[20], v_uid, 'out', 'Boleh Bu Mega, DP bisa dicicil 2 kali. Nanti saya jelaskan.',  'wamid.mock.' || gen_random_uuid(), 'delivered', true, null, null, tm[20] + interval '1 day 1 hour'),
    -- 21 Rizky
    (l[21], v_uid, 'in',  'Kak, mau tanya reguler utk 3 orang. Brp ya?',                  'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[21]),
    (l[21], v_uid, 'out', 'Untuk paket Reguler, harga mulai dari Rp 27 juta per orang Pak Rizky. Mau saya kirimkan rinciannya?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, null, tm[21] + interval '1 hour'),
    (l[21], v_uid, 'in',  'Oke kak, nanti saya kabari lagi',                              'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[21] + interval '1 day'),
    -- 22 Maryam
    (l[22], v_uid, 'in',  'Assalamualaikum, saya Maryam. Info haji utk 2 orang, kami sudah lansia', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[22]),
    (l[22], v_uid, 'out', 'Waalaikumsalam Bu Maryam, kami bantu. Ada pendamping khusus untuk jamaah lansia.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[22] + interval '1 hour'),
    (l[22], v_uid, 'in',  'Alhamdulillah, berapa estimasi biayanya kak?',                 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[22] + interval '2 days'),
    (l[22], v_uid, 'out', 'Untuk paket Haji, harga mulai dari Rp 27 juta per orang Bu Maryam. Mau saya kirimkan rinciannya?',
                                                                                          'wamid.mock.' || gen_random_uuid(), 'read',     true, t_harga, null, tm[22] + interval '2 days 1 hour'),
    -- 23 Dimas (voice note)
    (l[23], v_uid, 'in',  null,                                                           'wamid.mock.' || gen_random_uuid(), 'received', true, null,
       '{"messages":[{"type":"audio","audio":{"id":"seed-vn-1","mime_type":"audio/ogg; codecs=opus","voice":true}}]}'::jsonb, tm[23]),
    -- 24 Citra
    (l[24], v_uid, 'in',  'Kak saya Citra, plus turki utk 2 org',                         'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[24]),
    (l[24], v_uid, 'out', 'Baik Bu Citra, kami kirim rincian paketnya ya.',               'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[24] + interval '1 hour'),
    (l[24], v_uid, 'in',  'Sudah transfer pelunasan ya kak',                              'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[24] + interval '5 days'),
    (l[24], v_uid, 'out', 'Terima kasih Bu Citra. Dokumen kami proses.',                  'wamid.mock.' || gen_random_uuid(), 'read',     true, null, null, tm[24] + interval '5 days 1 hour'),
    -- 25 Wahyu
    (l[25], v_uid, 'in',  'Halo kak saya Wahyu, reguler 2 orang. Syarat dokumennya apa saja?', 'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[25]),
    (l[25], v_uid, 'out', 'Waalaikumsalam Pak Wahyu. Siapkan paspor (min. 7 bulan), KTP, KK, dan pas foto.', 'wamid.mock.' || gen_random_uuid(), 'read', true, null, null, tm[25] + interval '1 hour'),
    (l[25], v_uid, 'in',  'Siap kak, nanti saya lengkapi',                                'wamid.mock.' || gen_random_uuid(), 'received', true, null, null, tm[25] + interval '2 days');

  -- Waktu pesan terakhir, pesan masuk terakhir (jendela 24 jam), dan jumlah belum dibaca
  update public.leads le
     set last_message_at = (select max(m.created_at) from public.messages m where m.lead_id = le.id),
         last_inbound_at = (select max(m.created_at) from public.messages m where m.lead_id = le.id and m.direction = 'in')
   where le.user_id = v_uid;

  update public.leads le
     set unread_count = u.n
    from (select unnest(l) as id, unnest(unread) as n) u
   where le.id = u.id;

  -- Hitungan pemakaian template sesuai chat di atas
  update public.faq_templates ft
     set usage_count = (select count(*) from public.messages m where m.template_id = ft.id)
   where ft.user_id = v_uid;

  -- -------------------------------------------------------------------
  -- 6. Follow-up: status yang realistis
  -- -------------------------------------------------------------------
  -- Batal: semua follow-up pending dibatalkan (seperti trigger saat tahap berubah)
  update public.follow_ups set status = 'cancelled'
   where status = 'pending' and lead_id in (select id from public.leads where user_id = v_uid and tahap = 'Batal');

  -- Satu contoh "Dilewati"
  update public.follow_ups set status = 'skipped'
   where lead_id = l[14] and sequence_day = 5 and status = 'pending';

  -- Yang jatuh tempo sebelum hari ini (WIB) dianggap sudah dikerjakan,
  -- KECUALI dua contoh Terlambat: lead 4 (hari ke-3) dan lead 11 (hari ke-7).
  update public.follow_ups
     set status = 'done', completed_at = due_at + interval '2 hours'
   where user_id = v_uid and status = 'pending' and due_at < v_today_start
     and lead_id <> l[4]
     and not (lead_id = l[11] and sequence_day = 7);

  -- Closing: sisa follow-up pending dibatalkan
  update public.follow_ups set status = 'cancelled'
   where status = 'pending' and lead_id in (select id from public.leads where user_id = v_uid and tahap = 'Closing');

  -- Follow-up manual: lead 13 hari ini 15:00 WIB, lead 5 besok 10:00 WIB
  insert into public.follow_ups (lead_id, user_id, due_at, kind, note) values
    (l[13], v_uid, v_today_start + interval '15 hours',         'manual', 'Ingatkan kelengkapan paspor'),
    (l[5],  v_uid, v_today_start + interval '1 day 10 hours',   'manual', 'Kirim brosur paket Hemat');

  -- -------------------------------------------------------------------
  -- 7. Log activities
  -- -------------------------------------------------------------------
  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select le.id, v_uid, 'lead_created', '{"via":"whatsapp","is_simulated":true}'::jsonb, le.tanggal_masuk
    from public.leads le where le.user_id = v_uid;

  -- Kategori otomatis COLD → WARM (sistem)
  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select le.id, v_uid, 'category_changed',
         jsonb_build_object('from', 'COLD', 'to', 'WARM', 'reason', c_warm, 'by', 'system'),
         le.tanggal_masuk + interval '5 minutes'
    from public.leads le where le.user_id = v_uid and le.kategori in ('WARM', 'HOT');

  -- Keputusan agen → HOT
  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select le.id, v_uid, 'category_changed',
         jsonb_build_object('from', 'WARM', 'to', 'HOT', 'by', 'agen',
                            'action', case when le.kategori_override then 'manual' else 'saran_accepted' end,
                            'reason', le.kategori_reason),
         least(le.tanggal_masuk + interval '3 hours', v_now - interval '1 minute')
    from public.leads le where le.user_id = v_uid and le.kategori = 'HOT';

  -- Tahap: balasan pertama agen (Baru → Dihubungi), lalu tahap sekarang
  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select le.id, v_uid, 'stage_changed',
         jsonb_build_object('from', 'Baru', 'to', 'Dihubungi', 'by', 'system'),
         le.tanggal_masuk + interval '1 hour'
    from public.leads le where le.user_id = v_uid and le.tahap <> 'Baru';

  insert into public.activities (lead_id, user_id, type, payload, created_at)
  select le.id, v_uid, 'stage_changed',
         jsonb_build_object('from', 'Dihubungi', 'to', le.tahap::text, 'by', 'agen'),
         least(le.tanggal_masuk + interval '2 days', v_now - interval '1 minute')
    from public.leads le where le.user_id = v_uid and le.tahap in ('Negosiasi', 'DP', 'Closing', 'Batal');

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
