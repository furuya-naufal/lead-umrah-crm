# CLAUDE.md — Umrah Lead CRM

@AGENTS.md

## Tentang proyek
PWA mobile-first untuk agen Umrah perorangan: chat WhatsApp masuk otomatis jadi lead, data recap terisi sendiri, kategori COLD/WARM/HOT, Smart Reply, pipeline, dan pengingat follow-up. Ini prototype **skripsi Computer Science (Binus)**: dievaluasi dengan unit test algoritma, functional testing, dan SUS oleh 15–20 agen sungguhan, lalu di-showcase.

**Desain lengkap:** `docs/system-design.md` (tech stack, ERD, alur WABA, 24 API endpoint, rule engine & matcher). Baca bagian yang relevan sebelum mengerjakan fitur. Kalau ada konflik antara kode v0 dan dokumen desain, **dokumen desain yang menang**.

Live: https://lead-umrah-crm.vercel.app (auto-deploy dari `main`).

## Tentang user (wajib diikuti)
- Skill coding masih belajar. Jelaskan setiap langkah dengan **bahasa Indonesia sederhana** (istilah teknis boleh English).
- **Rencanakan dulu sebelum menulis kode.** Tunjukkan rencana singkat, tunggu persetujuan, baru kerjakan.
- **Satu fitur kecil per sesi.** Jangan generate banyak file sekaligus. Selesai satu langkah → user cek → lanjut.
- **Ada error → jelaskan penyebabnya dulu**, baru perbaiki.
- Sebelum commit: jalankan `pnpm build` dan `pnpm test`, keduanya harus lulus.
- **Claude Code yang commit, user yang push** lewat tombol Sync di VS Code (login GitHub ada di VS Code; GitHub CLI belum terpasang).
- Akhiri setiap sesi dengan: apa yang selesai, cara user mengeceknya, dan update bagian **Progress** di file ini.

## Stack & perintah
- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4 + shadcn/ui · @dnd-kit (pipeline)
- Package manager: **pnpm** — `pnpm dev` · `pnpm build` · `pnpm test` (Vitest) · `pnpm eval` (cetak metrik algoritma untuk BAB 4)
- Supabase project `lead-umrah-crm` (id `dtatnvbwymzsrfihlsju`, Singapore): Postgres + Auth + RLS + Realtime. Migration disimpan di repo (`supabase/migrations/`).
- Vercel project `lead-umrah-crm` (team `furuya-naufal`). Region function `sin1` (lewat `vercel.json`, 6 Des).

### Environment variables (`.env.local`, JANGAN di-commit)
| Key | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server saja**: webhook dan simulator / `processInbound()`. **Bukan** untuk reset demo |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | **Hanya laptop** untuk skrip `pnpm demo:reset` (akun demo SUS). Password hanya di `.env.local`: tidak di-commit, tidak di Vercel, tidak ditulis di repo/chat, tidak dicetak skrip |
| `WABA_MODE` | `mock` (default) atau `live` |
| `WABA_TOKEN`, `WABA_PHONE_NUMBER_ID`, `WABA_APP_SECRET`, `WABA_VERIFY_TOKEN` | Hanya untuk mode `live` (opsional) |
| `GEMINI_API_KEY` | Hanya untuk skrip `pnpm eval:llm` di laptop (**wajib untuk Sesi 12**, Gemini API tier gratis). **Hanya di `.env.local`**: tidak di-commit, tidak di Vercel, tidak ditulis di repo/chat, tidak dicetak skrip. (Menggantikan `ANTHROPIC_API_KEY`, keputusan 14 Des) |

## Aturan yang TIDAK boleh dilanggar
1. **Sistem tidak pernah mengirim pesan sendiri.** Semua pesan keluar hanya terjadi saat agen menekan **Kirim**. Tidak ada chatbot, auto-reply, atau broadcast.
2. **COLD ↔ WARM otomatis** berdasarkan kelengkapan Nama + Jenis Paket + Jumlah Pax. **WARM → HOT selalu manual**: sistem hanya mengisi `kategori_saran` + alasan, lalu agen memilih **Jadikan HOT / Abaikan**.
3. **Input manual agen tidak pernah ditimpa** oleh ekstraksi otomatis (`field_sources`).
4. **Mode WABA default `mock`** ("as if connected"). Simulator membuat pesan dengan **format payload Meta yang persis sama** dan memanggil `processInbound()` yang sama dengan webhook asli. Lead simulasi (`is_simulated`) tidak pernah memanggil Meta.
5. **Semua data lead/chat/rekap = DUMMY.** Jangan pernah memasukkan data pelanggan asli ke repo, seed, atau test.
6. **Logika inti = fungsi murni di `/lib`** (tanpa akses DB) dan wajib punya unit test. Route handler hanya "kulit".
7. **Semua WRITE lewat Route Handler** (validasi Zod, rule engine, log `activities`). READ sederhana boleh langsung `supabase-js` + RLS + Realtime.
8. RLS aktif di semua tabel (`user_id = auth.uid()`). Service role key hanya di server.
9. Tidak ada fitur hapus lead (pakai tahap **Batal**).
10. Jangan menambah fitur di luar `docs/system-design.md` tanpa persetujuan user.

## Keputusan bisnis (ringkas)
- Tahap pipeline: **Baru → Dihubungi → Negosiasi → DP → Closing / Batal**. Balasan pertama agen → otomatis Baru → Dihubungi. Closing/Batal → follow-up pending dibatalkan.
- Jenis Paket (dropdown, tabel `packages`): Hemat / Promo · Reguler · Plus Dubai · Plus Turkey · Plus Cairo · Haji. Bulan/detail lain ditulis di Keterangan.
- Follow-up otomatis **hari ke-3, 5, 7 dari Tanggal Masuk** (jadwal tetap), jam default **09:00 Asia/Jakarta**, bisa diatur per agen; plus follow-up manual.
- Smart Reply: keyword (input) dan jawaban (output) **ditulis agen sendiri**; sistem hanya mencocokkan dan menyarankan maks 3.
- Keyword request khusus (pemicu saran HOT, seed): 1 kamar, satu kamar, sekamar, kamar quad, kamar triple, hotel dekat, dekat masjid, kursi roda, lansia, bayi, upgrade.
- Pesan non-teks: voice note = bubble VN visual; gambar = label `[Gambar]`.
- Jendela 24 jam WABA: lewat 24 jam → tombol "Buka di WhatsApp" (wa.me).
- SUS: 1 akun demo bersama. Reset data demo lewat **skrip laptop `pnpm demo:reset`** (ekspor log `activities` ke `demo-logs/` dulu, lalu `reset_demo_data()` sebagai akun demo) sebelum tiap sesi. **Tidak ada tombol reset di aplikasi** dan `POST /api/demo/reset` (#4) tidak dibuat.

## Struktur folder (target)
```
app/(tabs)/          Inbox, hari-ini, pipeline, rekap, lainnya   ← dari v0
app/chat/[id]/       Detail lead + chat                            ← dari v0
app/api/...          Route handlers (lihat docs/system-design.md bagian 4)
components/crm/      Komponen UI                                   ← dari v0
lib/core/            normalize, extractFields, mergeFields, classifyLead, matchTemplates (murni + test)
lib/waba/            WabaClient: MockWabaClient & CloudApiClient
lib/inbound.ts       processInbound()
lib/supabase/        client & server helpers (@supabase/ssr)
supabase/migrations/ SQL migration
eval/                dataset uji (dummy, dibekukan) + skrip pnpm eval
docs/                system-design.md
```
Catatan kode v0: `lib/mock-data.ts`, `lib/store.tsx`, `lib/demo-state.ts`, `lib/smart-reply.ts`, `lib/categorize.ts` adalah versi sementara dari v0 → diganti bertahap. Dependency `cn` sudah dihapus (sesi audit).

## Urutan pembangunan (satu baris ≈ satu sesi)
0. **Audit:** baca struktur v0, hapus dependency tidak perlu, pasang Vitest (`pnpm test`), jangan ubah tampilan.
1. **Database:** migration Supabase sesuai ERD (drop tabel lama `leads`/`interactions`; 9 tabel, enum, RLS, trigger follow-up 3/5/7, `reset_demo_data()`, seed demo dummy) + generate tipe TypeScript + helper Supabase + env lokal & Vercel.
2. **Auth:** halaman login + proteksi route; 1 akun demo.
3. **Logika inti `/lib/core` + test** (TDD). Dataset uji Smart Reply dari ATHENA dimasukkan ke `eval/` dan **dibekukan sebelum `matchTemplates` dikoding**.
4. **Pesan masuk:** `processInbound()` + `POST /api/simulator/inbound` + MockWabaClient; Inbox membaca Supabase + Realtime.
5. **Chat:** riwayat pesan, saran Smart Reply, kirim balasan (cek 24 jam), auto Baru→Dihubungi, banner Saran HOT, ubah kategori/tahap.
6. **Hari Ini:** daftar follow-up + Selesai/Lewati + tambah manual.
7. **Pipeline:** geser kartu → `PATCH /api/leads/:id/stage`.
8. **Rekap:** tabel 11 kolom + filter (+ export CSV jika sempat).
9. **Lainnya:** Template Smart Reply (CRUD + "Coba pesan"), Aturan Kategori, Pengaturan (hari & jam follow-up), Jenis Paket, halaman Simulator (untuk peneliti), Profil, tambah lead manual, seed demo ±25 lead, skrip `pnpm demo:reset` (bukan tombol).
10. **PWA & polish:** manifest + ikon, cek di HP, checklist functional testing.
11. **Evaluasi:** `pnpm eval` → tabel metrik (unit test rule engine, precision/recall/F1 + hit@3 matcher, ablation exact vs suffix stripping, akurasi ekstraksi).
12. **eval:llm (WAJIB — RQ3 skripsi, 15–17 Des):** skrip offline `pnpm eval:llm` — membandingkan matcher rule-based (V1 exact, V2 suffix stripping) dengan LLM (V3, **Gemini API tier gratis**, keputusan 14 Des) pada set uji dummy yang sama; metrik P/R/F1/Hit@3 + latensi + biaya (aktual $0 + estimasi tarif berbayar). **Tidak masuk app.** `GEMINI_API_KEY` hanya di `.env.local` (tidak di-commit, tidak di Vercel); yang dikirim ke API **hanya data dummy**. Detail metode: `docs/system-design.md` bagian 7l. Mulai sesi: baca dokumentasi resmi Gemini API dulu; utamakan `fetch` REST tanpa dependency baru; pilih model **stabil** yang tersedia di tier gratis.
- Should (jika waktu cukup): webhook Meta mode `live`, dashboard funnel.

**Target:** semua fitur Must selesai **14 Des 2026**; testing 15–17 Des; SUS 18–23 Des.

## Definisi selesai (per fitur)
- Sesuai `docs/system-design.md` dan aturan di atas.
- `pnpm build` + `pnpm test` lulus; tampil benar di lebar 390px (HP).
- Sudah di-commit dengan pesan jelas; user sudah Sync; versi Vercel ter-update.

## Progress
- [x] UI v0 (Inbox, Chat, Hari Ini, Pipeline, kerangka Rekap/Lainnya) masuk repo — commit `Initial UI from v0` (2 Des 2026)
- [x] Vercel live — https://lead-umrah-crm.vercel.app (2 Des 2026)
- [x] 0. Audit — hapus `cn` & `@dnd-kit/utilities`, pasang Vitest (`pnpm test`), matikan `ignoreBuildErrors` (2 Des 2026)
- [x] 1. Database (dipecah 1a–1d, selesai 6 Des 2026)
  - [x] 1a. Migration skema (9 tabel, enum, RLS, trigger, Realtime) — diterapkan 4 Des 2026 lewat SQL Editor Supabase (`apply_migration` MCP ditolak karena sesi non-interaktif)
  - [x] 1b. `reset_demo_data()` + seed dummy — diterapkan 6 Des 2026 oleh ATHENA lewat konektor Supabase (anon tidak bisa memanggil). **Tes reset ditunda ke Sesi 2** (akun demo belum ada)
  - [x] 1c. Tipe TypeScript (`lib/supabase/database.types.ts`) + helper `lib/supabase/client.ts` & `server.ts` (6 Des 2026). `admin.ts` ditunda ke Sesi 4, `proxy.ts` ke Sesi 2
  - [x] 1d. Env lokal (`.env.local`) & Vercel (6 Des 2026): kunci baru `sb_publishable_`/`sb_secret_` (nama variabel tetap); env publik + `WABA_MODE` di Vercel (Production/Preview/Development), `SUPABASE_SERVICE_ROLE_KEY` Sensitive (Production/Preview, diisi user); region `sin1` lewat `vercel.json`. Terverifikasi lokal: kunci publik + RLS → 0 baris, secret key → 1 profil
- [x] 2. Auth (dipecah 2a–2b, selesai 6 Des 2026)
  - [x] 2a. Akun demo `demo@umrahcrm.test` (dibuat user di dashboard, auto-confirm) + `is_demo = true`. Tes `reset_demo_data()` (rollback) lulus: anon ditolak, akun non-demo ditolak, demo → 8 lead / 20 pesan / 24 follow-up / 1 `wa_accounts` sandbox, Hari Ini = 4 (1 terlambat) **[angka seed v1, sudah usang: seed sekarang v2 = 25 lead, lihat 9e]**, reset ke-2 tidak menumpuk, data akun lain tidak tersentuh. Reset nyata sudah dijalankan (6 Des 2026)
  - [x] 2b. `lib/auth/routes.ts` (`getRouteAccess`, `safeNextPath` tolak URL luar, `//`, backslash, karakter kontrol) + 29 unit test; `proxy.ts` (segarkan sesi via `getClaims()`, halaman → `/login?next=`, `/api/*` → 401, file statis/ikon/`manifest.webmanifest` dikecualikan); halaman `/login`; tombol Keluar sementara di Lainnya. Tes curl + tes browser user (390px) lulus (6 Des 2026)
- [x] 3. Logika inti + test (dipecah 3a–3c, selesai 6 Des 2026)
  - [x] 3a. `lib/core/normalize.ts` (NFKC, buang emoji/tanda baca, token, suffix stripping on/off, `containsPhrase`) + `lib/core/extractFields.ts` (pax, paket, prioritas, request khusus) + 58 unit test (6 Des 2026)
  - [x] 3b. `lib/core/mergeFields.ts` (aturan 3: manual tidak ditimpa, union prioritas, `newRequestKhusus`) + `lib/core/classifyLead.ts` (5 langkah 5d, aturan 2: tidak pernah otomatis HOT) + 40 unit test (6 Des 2026)
  - [x] 3c. `matchTemplates` + `fillTemplate` + metrik + cek SHA-256 + `pnpm eval`
    - [x] 3c-1. `lib/core/matchTemplates.ts` (`matchTemplates` dengan opsi `stripSuffix` on/off, `fillTemplate`) + 21 unit test — di-commit **sebelum** eval pertama (6 Des 2026)
    - [x] 3c-2. `lib/eval/metrics.ts` (P/R/F1 top-1, Hit@k, FP pada none, akurasi ekstraksi) + 13 test; `eval/dataset.ts` + cek SHA-256 di `pnpm test`; `pnpm eval` (`vitest.eval.config.mts`). **Eval pertama (6 Des 2026, tanpa perubahan apa pun setelahnya):** V1 exact P 85.7% · R 52.5% · F1 65.1% · Hit@3 53.8% · FP-none 1/20; V2 suffix stripping P 89.7% · R 65.0% · F1 75.4% · Hit@3 67.5% · FP-none 1/20. Ekstraksi: pax 97% · paket 100% · prioritas 67% · request khusus 99%
- [x] 4. Pesan masuk + Inbox realtime (dipecah 4a–4c, selesai 6 Des 2026; tes Realtime di browser oleh user)
  - [x] 4a. `lib/waba/payload.ts` (`normalizePhone`, `buildSimulatedPayload` format Meta, `parseInboundPayload` + `statuses[]`) + `lib/inbound/planInbound.ts` (extract → merge → classify → patch + activities; non-teks dilewati) + 34 unit test; dependency `zod` (6 Des 2026)
  - [x] 4b. `lib/inbound/processInbound.ts` (lewat interface `InboundStore`; 23505 pesan → `duplicate` & berhenti, 23505 lead → ambil lead yang ada) + `lib/inbound/supabaseStore.ts` + `lib/supabase/admin.ts` + `lib/waba/client.ts` (`MockWabaClient`, `getWabaMode`) + `POST /api/simulator/inbound` (Zod, `wa_accounts` milik user via RLS) + 21 unit test. Uji integrasi ke DB asli (akun demo, nomor dummy `62812999…`): lead baru WARM + saran HOT, payload ganda → 1 pesan, 2 pesan bersamaan → 1 lead, 23505 pesan tanpa pre-check → `duplicate`. Tanpa login → 401 (6 Des 2026)
  - [x] 4c. `lib/inbox.ts` (`messagePreview` VN/gambar/lokasi/stiker dari `raw`, `toInboxItem`, `buildInboxItems`, filter & hitungan) + 12 unit test; `components/crm/inbox/use-inbox.ts` (1 query: leads + 1 pesan terakhir via embedded select `limit(1)`, Realtime `leads` & INSERT `messages` → query ulang dijeda 300 ms); Inbox tidak lagi memakai `useCrm()`; badge **Saran HOT** di baris Inbox. Query diuji ke DB asli (10 lead demo, 1 pesan/lead). Klik baris → Chat masih mock ("tidak ditemukan") sampai Sesi 5 (6 Des 2026)
- [x] 5. Chat (dipecah 5a–5e, selesai 6 Des 2026; tes browser 5e oleh user)
  - [x] 5a. `lib/chat.ts` (`toChatLead`, `buildThread` VN/gambar dari `raw`, `buildLeadDataRows` badge otomatis dari `field_sources`, `describeActivity` baca payload `from/to/by` & seed `dari/ke/oleh`, `isUuid`) + 18 unit test; `lib/format.ts` jam asli untuk Inbox & Chat (`getMockNow()` hanya layar mock) + 3 test; `components/crm/chat/use-chat.ts` (lead + paket + follow-up pending terdekat, pesan, activities; Realtime leads/messages/follow_ups lead ini → query ulang 300 ms); `POST /api/leads/:id/read` (sesi login + RLS, 404 jika bukan milik agen); Chat tidak lagi memakai `useCrm()`; Data Lead baca saja; kotak ketik nonaktif sampai 5c. Query diuji ke PostgREST asli; tanpa login → 401 / redirect `/login` (6 Des 2026)
  - [x] 5b. `lib/suggestions.ts` (`suggestionInput`: hanya pesan terakhir = pesan masuk teks; `buildSuggestions`: `matchTemplates` V2 `stripSuffix: true`, maks 3) + 11 unit test; `GET /api/leads/:id/suggestions` (sesi login + RLS, template aktif urut `created_at`, 404 bukan milik agen); kartu Saran Balasan (keyword cocok = label kuning, tap → `fillTemplate` `{nama}`/`{paket}` → kotak ketik, **tidak terkirim**); kotak ketik bisa diedit, Kirim tetap nonaktif sampai 5c. Badge Inbox di bottom nav membaca Supabase (`use-unread-chats.ts`: hitung lead `unread_count > 0` + Realtime; badge Hari Ini masih mock sampai Sesi 6). Query diuji ke PostgREST asli; tanpa login → 401 (6 Des 2026)
  - [x] 5c. `lib/messages/planSend.ts` (`isWithinReplyWindow` ≤ 24 jam dari `last_inbound_at`, kosong = di luar; `planSend`; `buildSendActivities`; `waMeLink`) + 11 unit test; `lib/messages/sendMessage.ts` lewat interface `SendStore` + 12 unit test (lead simulasi tidak pernah menyentuh WabaClient, 422 di luar 24 jam tanpa menulis apa pun, Baru → Dihubungi bersyarat, `usage_count + 1`, log); `lib/messages/supabaseSendStore.ts` (sesi login + RLS, **bukan** service role); `POST /api/messages/send` (Zod). UI: tombol Kirim aktif, "Mengirim…", pesan error; lewat 24 jam → pemberitahuan + **Buka di WhatsApp** (wa.me + teks draf), status jendela diperbarui tiap menit & ikut jawaban 422 server. Query diuji ke PostgREST asli; tanpa login → 401 (6 Des 2026)
  - [x] 5d. `lib/leads/planLeadChange.ts` (`planCategoryChange` manual/accept/dismiss, `planStageChange`, `hasPendingHotSuggestion`, patch + guard update bersyarat + log) + 11 unit test; `PATCH /api/leads/:id/category` & `PATCH /api/leads/:id/stage` (Zod, sesi login + RLS, update bersyarat → 409 jika lead berubah duluan, log `activities`); banner **Saran HOT** di Chat (Jadikan HOT / Abaikan); tombol kategori (alasan wajib) & tahap di header aktif; ringkasan **"X lead bisa masuk HOT"** di Inbox (tap → hanya lead Saran HOT) + `countSaranHot`; `describeActivity` membaca `action` saran; Inbox `saranHot` ikut cek `kategori_saran_dismissed`; `StageSheet` & `CategoryOverrideSheet` jadi komponen tampilan (Pipeline mock tetap jalan). Query diuji ke PostgREST asli; tanpa login → 401 (6 Des 2026)
  - [x] 5e. **Edit panel Data Lead (WAJIB).** `lib/leads/planLeadEdit.ts` (kolom yang berubah → `field_sources = manual`, dikosongkan = manual kosong, hitung ulang kategori via `classifyLead` tanpa reset Abaikan, log `field_updated` + nama paket) + 14 unit test; `lib/leads/leadForm.ts` (`formToEdits`: hanya kolom yang diubah agen) + 6 test; `lib/leads/classificationPatch.ts` dipakai bersama `planInbound`; `PATCH /api/leads/:id` (Zod, sesi login + RLS, paket harus milik agen, update bersyarat `updated_at` → 409); sheet "Ubah data lead" memakai data asli (dropdown `packages`, Sumber, Prioritas, Request khusus, Keterangan, badge otomatis). **Revisi desain 5c:** `mergeFields` tidak menambah Prioritas jika sumbernya manual (+4 test, +1 test `planInbound`); `pnpm eval` dibandingkan baris demi baris sebelum/sesudah → **identik**. Perbaikan: alasan keputusan agen di `kategori_reason` tidak lagi ditimpa pesan masuk; sheet edit & kategori di-reset setiap kali dibuka. Query diuji ke PostgREST asli; tanpa login → 401 (6 Des 2026)
- [x] 6. Hari Ini (dipecah 6a–6d, selesai 6 Des 2026; tes browser 6d oleh user)
  - [x] 6a. `lib/followups/jakarta.ts` (batas hari WIB, `groupFollowUps` Terlambat/Hari Ini/Besok, `countDue` badge, `jakartaToIso`, `presetDueAt`) + `lib/followups/planFollowUp.ts` (`planFollowUpStatus` Selesai/Lewati, `planFollowUpCreate` manual, guard `status = pending`, log `followup_done` + `payload.action`) + 33 unit test; `describeActivity` membaca `action` (done/skipped/created) + 1 test (6 Des 2026)
  - [x] 6b. `PATCH /api/follow-ups/:id` (Selesai/Lewati; update bersyarat `status = pending` → 409; log) & `POST /api/leads/:id/follow-ups` (tambah manual → 201; penolakan 400/422 berpesan Indonesia; log dengan `follow_up_id`). Kulit tipis (Zod, sesi login + RLS) di atas fungsi murni 6a. Tanpa login → 401. Bentuk query diuji ke DB asli (insert, baca, update ke-1 kena / ke-2 0 baris, log, query Hari Ini dengan embedded `leads`); data uji dibersihkan. Tes alur login lengkap di browser menyusul bersama layar 6c (6 Des 2026)
  - [x] 6c. Layar Hari Ini baca Supabase + badge bottom nav. `lib/followups/today.ts` (`toTodayItem`, `buildToday`, label Hari ke-N/Manual) + 6 unit test; `components/crm/today/use-today.ts` (1 query `follow_ups` pending `due_at` < awal lusa WIB + embedded `leads`/`packages`; Realtime `follow_ups` & `leads` hanya cadangan; hitung ulang tiap menit, ganti hari WIB / kembali ke tab → query ulang); kartu: area atas = link ke Chat, tombol **Lewati** & **Selesai** (terkunci semua selama satu aksi berjalan, `inFlightGuard`); setelah aksi layar langsung `reload()` + `notifyFollowUpsChanged()`; gagal (mis. 409) → pesan tampil + layar tetap dimuat ulang; skeleton & error state. Badge bottom nav: `use-due-count.ts` (Terlambat + Hari Ini, tanpa Besok; Realtime + event + tiap menit); `useCrm`/`getMockNow` lepas dari Hari Ini & bottom nav. Query diuji ke PostgREST asli (seed: 1 Terlambat, 3 Hari Ini, 1 Besok; badge 4; tanpa login → 0 baris). Tes browser oleh user (6 Des 2026)
  - [x] 6d. Tambah follow-up manual. `lib/followups/pickDueAt.ts` (`resolveDueAt`: Besok pagi / 3 hari lagi / Pilih tanggal, WIB) + `lib/followups/leadPicker.ts` (lead Closing/Batal dibuang, cari nama atau nomor 08…/62…) + 11 unit test; `components/crm/today/add-follow-up-sheet.tsx` (dipakai Hari Ini & Chat; reset tiap dibuka; terkunci sampai respons + muat ulang; `notifyFollowUpsChanged`); Hari Ini: tombol besar berlabel "+ Tambah follow-up" di atas daftar (bukan ikon; supaya mudah ditemukan responden SUS) → pilih lead → sheet jadwal; header Chat: follow-up pending terdekat + **Lewati / Selesai / Tambah** (tombol Tambah disembunyikan untuk lead Closing/Batal; gagal 409 → muat ulang). `nextFollowUp` kini membawa `id`. Sheet mock lama (`chat/follow-up-sheet.tsx`) dihapus. Query picker & Chat diuji ke PostgREST asli. Tes browser oleh user (6 Des 2026)
- [x] 7. Pipeline (dipecah 7a–7d, selesai 7 Des 2026; tes browser 7c oleh user di HP)
  - [x] 7a. `lib/pipeline.ts` (`toPipelineCard`, `buildBoard` 6 kolom + jumlah, `planDrop` move/noop/invalid) + 14 unit test; aturan Saran HOT jadi satu fungsi `isSaranHot` di `lib/inbox.ts` (dipakai Inbox & Pipeline) (7 Des 2026)
  - [x] 7b. `components/crm/pipeline/use-pipeline.ts` (1 query `leads` + `packages(nama)` lewat RLS, `reload()`, Realtime `leads` cadangan, muat ulang saat tab aktif). Query diuji ke PostgREST asli: tanpa login 0 baris, 11 lead demo (7 Des 2026)
  - [x] 7c. Layar Pipeline baca Supabase; kartu nama/kategori/Saran HOT/paket/pax; pindah lewat Pindah (`StageSheet`) atau Seret → `PATCH /api/leads/:id/stage` (route Sesi 5d, tanpa route baru); **tunggu server** lalu `await reload()`; semua kartu terkunci selama satu aksi (`inFlightGuard`), kartu yang disimpan redup + "Menyimpan…"; gagal (409/422/jaringan) → kartu tetap di kolom lama + pesan server (banner / dalam sheet) + papan dimuat ulang; kartu Corong penjualan dipertahankan (hitung dari lead yang dimuat); skeleton, error, empty state; `useCrm` lepas dari Pipeline. Tes browser HP oleh user lulus (7 Des 2026)
  - [x] 7d. Dokumen: Progress ini + bagian 7h di `docs/system-design.md` (7 Des 2026)
- [x] 8. Rekap (dipecah 8a–8e, selesai 7 Des 2026)
  - [x] 8a. `lib/rekap.ts` (`toRekapRow` 11 kolom + badge otomatis dari `field_sources`, `buildRekap` terbaru di atas, `filterRekap` Kategori/Tahap/Paket/Sumber/rentang Tanggal Masuk hari WIB/cari nama-nomor, `isRangeInvalid`, `activeFilterCount`) + 20 unit test; pencarian nama/nomor dipakai bersama lewat `matchesNameOrPhone` (`leadPicker.ts`) (7 Des 2026)
  - [x] 8b. `components/crm/rekap/use-rekap.ts` (leads + `packages(nama)` dan daftar `packages` lewat RLS, `reload()`, Realtime cadangan) + `buildPackageOptions` + 1 test. Query diuji ke PostgREST asli: tanpa login 0 baris, 11 lead demo (7 Des 2026)
  - [x] 8c. Layar Rekap: tabel 11 kolom geser horizontal, kolom Nama sticky, tap baris → Chat, titik hijau "otomatis" + legenda, kotak cari + sheet Filter (hasil langsung berubah, "Lihat N hasil", Hapus filter), hitungan "N dari M", skeleton/error/empty (7 Des 2026)
  - [x] 8d. Dokumen: Progress ini + bagian 7i di `docs/system-design.md` (7 Des 2026)
  - [x] 8e. Export CSV (Opsi A): `lib/rekapCsv.ts` (`buildCsv` 11 kolom + No dihitung ulang, BOM UTF-8, CRLF, `phoneCell` ="628…" agar Excel tidak jadi angka ilmiah, `neutralizeFormula` awalan ' untuk = + - @ tab CR, `escapeCsv` RFC 4180, tanggal WIB `YYYY-MM-DD`, `csvFilename`) + 22 unit test; tombol **Export CSV** di Rekap (baris hasil filter, dibuat di browser, `download-csv.ts`); tanpa route baru (7 Des 2026)
- [x] 9. Lainnya (dipecah 9a–9j, selesai 7 Des 2026; tes browser HP tiap langkah oleh user)
  - [x] 9a. Kerangka Lainnya + Profil (baca saja): `lib/profile.ts` (`initialsOf`, `toProfileView`) + test; `components/crm/lainnya/` (`use-profile.ts`, `menu.ts`, `lainnya-screen.tsx`); kartu profil: inisial, nama agen, nama travel, email, badge **Akun demo**, status WA (🟢 + nomor, mode demo), tombol Keluar. Rute `/lainnya/[[...slug]]` (slug dikenal tanpa layar → ComingSoon, tak dikenal → 404). Menu: Template, Aturan Kategori, Pengaturan follow-up, Jenis Paket, **Simulator (untuk peneliti)** paling bawah
  - [x] 9b. Template Smart Reply: `lib/templates/planTemplate.ts` (`parseKeywordInput`, `cleanKeywords`, `planTemplateCreate/Update`, `tryMessage`) + `matchSuggestions` di `lib/suggestions.ts`; `POST /api/templates`, `PATCH`/`DELETE /api/templates/:id`, `POST /api/templates/test` (kotak **Coba pesan** memakai matcher V2 yang sama dengan Chat); layar daftar + sheet tambah/ubah/hapus (hapus 2 langkah) + saklar aktif. Seed: 3 template (Kota keberangkatan, Jadwal keberangkatan, Harga paket)
  - [x] 9c. Tambah lead manual (#5): `lib/leads/planLeadCreate.ts` + `leadFieldsSchema.ts` (bentuk Zod dipakai bersama route edit) + `emptyNewLeadForm`/`formToCreateBody`; `POST /api/leads` (no_telp dinormalkan; duplikat → **409 + `existing_lead`**, sheet menampilkan tombol ke lead lama; kolom yang diisi agen = `field_sources manual`; trigger follow-up 3/5/7); tombol **+ Lead** di Inbox + `add-lead-sheet.tsx`
  - [x] 9d. Simulator: `lib/simulator.ts` (`buildSimulatorBody`, `randomDummyPhone` 62812000xxxxx, `SAMPLE_MESSAGES`) + test; layar memakai `POST /api/simulator/inbound` (Sesi 4). Menu berlabel **"Simulator (untuk peneliti)"**, paling bawah, supaya responden SUS tidak bingung
  - [x] 9e. Seed demo v2: migration `20261207000000_demo_seed_25_leads.sql` (`reset_demo_data()` v2, diterapkan ATHENA lewat konektor): **25 lead** (6281200000001–025), **76 pesan**, **77 follow-up** (Hari Ini: Terlambat 2 / Hari Ini 7 / Besok 6), 3 template, profil fiktif **Rayyan Malik / Rihlah Nusantara Tour**. Terverifikasi ATHENA: reset ganda tidak menumpuk, akun non-demo ditolak. Dua nama yang mirip selebritas diganti (Dimas Saputra, Citra Anggraini)
  - [x] 9f. `pnpm demo:reset`: `scripts/demo-reset.mjs` + `lib/demo/exportLog.ts` (murni, mandiri, +test): login akun demo → cek `is_demo` → ekspor `activities` (JSON + CSV, waktu WIB) ke `demo-logs/` (di `.gitignore`) dan **verifikasi file** → konfirmasi ketik `RESET` (atau `--yes`) → rpc `reset_demo_data()`. `--export-only` hanya ekspor. Memakai `DEMO_EMAIL`/`DEMO_PASSWORD` di `.env.local`
  - [x] 9g. Aturan Kategori (#19–20): `lib/categoryRules/planRule.ts` (`groupRules`, `planRuleUpdate/Create`, maks 50 kata kunci × 60 huruf, kata kunci yang kosong setelah normalisasi ditolak) + test; `POST /api/category-rules`, `PATCH /api/category-rules/:id`; layar: kelengkapan (on/off), kata kunci HOT, kata kunci WARM (ubah + on/off). Berlaku untuk pesan masuk & edit berikutnya
  - [x] 9h. Pengaturan follow-up (#21): `lib/followups/settings.ts` (`normalizeTime`, `formatDays`, `planSettingsUpdate`, `addDay`/`removeDay`) + test; `PATCH /api/settings`; layar hari & jam. Pilihan cepat jam di Tambah follow-up memakai `profiles.followup_time` (`resolveDueAt(..., presetTime)`; label "Besok pagi" → **"Besok"**). **Revisi dari tes HP:** input "Hari ke-" bertipe numpad tidak punya koma ("2, 4" jadi 24) → diganti **chip hari (× untuk hapus) + 1 input angka + tombol "+ Tambah"**; tombol reset berlabel **"Kembalikan ke default (3, 5, 7 · 09:00)"**
  - [x] 9i. Jenis Paket (#22): `lib/packages/planPackage.ts` (`planPackageCreate/Update/Move`, `sortPackages`, `wouldLeaveNoActive`) + 15 test; `POST /api/packages`, `PATCH /api/packages/:id` (data **atau** `move: up|down`); layar: tambah, ubah nama/alias, saklar aktif, **▲▼ urutan**, tanpa hapus; peringatan saat paket aktif terakhir dinonaktifkan. Ekstraksi pesan masuk sudah hanya memakai paket **aktif** (`supabaseStore`, tanpa perubahan). Query diuji ke PostgREST asli (insert, duplikat 23505, update, urutan; data uji dibersihkan)
  - [x] 9j. Dokumen: Progress ini + bagian 7j di `docs/system-design.md` (7 Des 2026)
- [ ] 10. PWA & polish (dipecah 10a–10e, rencana disetujui user 7 Des, ditulis ulang 11 Des 2026)
  - [x] 10a. Manifest + ikon, **tanpa service worker** (keputusan desain: privasi HP bersama saat SUS, tidak ada data lead tersimpan di cache HP). `app/manifest.ts` (→ `/manifest.webmanifest`, standalone, tema `#0f6b4f`); `public/icon.svg` diganti ikon sendiri (kotak hijau + "U" putih; sebelumnya logo v0) → PNG `public/icons/` 192/512 (sudut transparan) + maskable 512 & apple-touch 180 (hijau penuh sampai tepi), dibuat dengan alat bawaan macOS tanpa dependency baru; dicek per piksel: tanpa latar putih. `metadata.icons` diperbaiki (sebelumnya menunjuk `/icons/icon-512.png` yang tidak ada) → favicon SVG + PNG di tab; `generator: v0.app` dan 8 file sisa v0 di `public/` dihapus. Curl tanpa login: manifest & semua ikon 200, tag `icon`/`apple-touch-icon`/`manifest` ada di HTML (11 Des 2026). Tes "Add to Home Screen" di HP oleh user menyusul
  - [x] 10b. Centang delivered/read palsu: fungsi murni `planStatusUpdate` (status **hanya naik**: sent → delivered → read) + `processStatuses()` (membaca `statuses[]` format Meta). Dipicu `after()` **HANYA** untuk lead `is_simulated` + `WABA_MODE=mock`. Jika `after()` tidak andal di Vercel → **laporkan dulu** sebelum mengganti cara
    - [x] 10b-1. `lib/messages/planStatusUpdate.ts` (hanya naik sent → delivered → read, boleh lompat sent → read; `failed` hanya dari `sent` dan final; `received` tidak pernah diubah; skip berisi alasan) + `buildSimulatedStatusPayload` di `lib/waba/payload.ts` (format Meta `statuses[]`, dibaca `parseInboundPayload` yang sama) + 23 unit test (11 Des 2026)
    - [x] 10b-2. `lib/messages/processStatuses.ts` lewat interface `StatusStore` (cari pesan by `wa_message_id` → `planStatusUpdate` → **update bersyarat `status = <lama>`**; 0 baris berubah → baca ulang & rencana ulang, maks 3 percobaan → `conflict`; error satu status tidak menghentikan yang lain; hasil per status `updated/skipped/not_found/conflict/error`) + `supabaseStatusStore.ts` (sesi login + RLS, bukan service role) + 9 unit test. Query asli diuji di 10b-3 (14 Des 2026)
    - [x] 10b-3. `lib/messages/simulateStatuses.ts` (`shouldSimulateStatuses`, jeda 2 dtk → delivered, 3 dtk → read, payload Meta → `parseInboundPayload` → `processStatuses`; berhenti jika delivered not_found/error) + 9 test; `sendMessage` mengembalikan `isSimulated`/`recipient`/`waAccountId`; `findSimAccount`; `after()` di `POST /api/messages/send` hanya `is_simulated` + mock, client Supabase sesi agen dibuat di awal request dan dipakai ulang (Next 16: baca cookie di `after()` boleh di Route Handler); respons `simulated_status`; Chat reload cadangan 8 dtk. **Tes Vercel lulus (14 Des 2026):** 3 balasan dari akun demo (deploy `78317f4`, `sin1`) → ketiganya `read` di DB, log `status simulasi … updated → updated` 3×, selesai ±5,4–5,7 dtk setelah pesan tersimpan, 0 log error/warning
  - [x] 10c. `docs/functional-testing.md`: checklist functional testing dengan **ID unik per kasus** (mis. `CHAT-03`), kolom Prioritas **P1 (wajib dites, ±40) / P2**, ringkasan + **tabel jejak Aturan 1–10 → ID kasus**
    - [x] 10c-1. Kerangka (lingkungan uji, cara baca, aturan ID tidak dipakai ulang) + modul AUTH, IN, CHAT, SR, KAT, DATA, LEAD = **48 kasus (27 P1, 21 P2)** + ringkasan & jejak aturan (sementara). Hasil yang diharapkan dicek ke kode/seed: label UI, template seed (Harga paket/Jadwal/Kota), proxy 401 "Harus login", Saran HOT hanya untuk lead WARM (14 Des 2026)
    - [x] 10c-2. Modul FU, PIPE, REKAP, TPL, RULE, SET, PKG, PWA, DEMO (+49 kasus) → **total 97 kasus, 44 P1, 53 P2** di 16 modul; ringkasan final per modul; **jejak Aturan A1–A10 → ID kasus** lengkap (A6 & A10 dibuktikan lewat unit test / dokumen, bukan functional). Dicek otomatis: tidak ada ID ganda, semua ID di jejak ada. Hasil yang diharapkan dicek ke kode (11 kolom Rekap = kolom CSV, pesan validasi hari, label Hari Ini/Pipeline/Template/Paket, prompt `pnpm demo:reset`) (14 Des 2026)
  - [ ] 10d. Polish dari tes HP — **dikerjakan setelah user menjalankan 44 kasus P1** (15 Des); kasus gagal dicatat di tabel "Kasus gagal & tindak lanjut" `docs/functional-testing.md`
  - [x] 10e. Dokumen: Progress ini + bagian **7k** di `docs/system-design.md` (manifest/ikon, perubahan desain tanpa service worker, centang palsu via `after()` + aturan status, bukti Vercel, functional testing, keterbatasan); tabel status bagian 7 → Sesi 1–10; baris tech stack ditandai revisi (14 Des 2026)
- [ ] 11. Evaluasi
- [ ] 12. eval:llm (WAJIB, RQ3) — V3 = Gemini API tier gratis (keputusan 14 Des, lihat 7l)

## Kalau ada keputusan baru
Tulis di bagian ini dengan tanggal, lalu ingatkan user untuk menyampaikannya ke ATHENA (asisten skripsi di claude.ai) supaya dokumen project ikut ter-update.

**4 Des 2026 (Sesi 1 Database):**
- Pembatalan follow-up saat lead pindah ke **Closing / Batal** dikerjakan oleh **trigger database** (bukan di route handler `PATCH /stage`), supaya tidak mungkin terlewat.
- Trigger follow-up otomatis **membaca hari & jam dari `profiles`** (`followup_days`, `followup_time`, `timezone`; default `{3,5,7}`, 09:00, Asia/Jakarta). Tidak di-hardcode.
- Kolom baru **`profiles.is_demo`** (default `false`). `reset_demo_data()` hanya boleh jalan jika `is_demo = true`. Kolom ini tidak bisa diubah dari aplikasi.
- Semua lead & pesan seed demo: **`is_simulated = true`**.
- Seed demo membuat **1 baris `wa_accounts` mock** (`is_sandbox = true`) untuk akun demo.

**6 Des 2026 (Sesi 1d Env):**
- Pakai **kunci API baru Supabase**: `NEXT_PUBLIC_SUPABASE_ANON_KEY` berisi `sb_publishable_...`, `SUPABASE_SERVICE_ROLE_KEY` berisi `sb_secret_...`. **Nama variabel tetap** (tidak diganti). Alasan: kunci legacy (JWT `anon`/`service_role`) sedang dihapus bertahap oleh Supabase; kunci baru bisa dirotasi sendiri.
- Region function Vercel = **`sin1`** (Singapore, dekat DB Supabase) lewat `vercel.json`.
- `POST /api/demo/reset` memanggil `reset_demo_data()` memakai **sesi login akun demo, tanpa service role key**. Fungsi itu bergantung pada `auth.uid()` + cek `is_demo`. Service role key hanya untuk webhook dan simulator / `processInbound()`.

**6 Des 2026 (Sesi 2 Auth):**
- Akun demo SUS: **`demo@umrahcrm.test`** (`is_demo = true`). Password hanya dipegang user, tidak ditulis di repo/chat. Akun tes lama dibiarkan (dipakai untuk tes "akun non-demo ditolak").
- Path **`/api/webhooks/whatsapp` publik untuk GET dan POST** (Meta memanggil tanpa login; pengaman: `hub.verify_token` untuk GET dan tanda tangan `X-Hub-Signature-256` untuk POST, dikerjakan saat mode live). Semua path lain wajib login; `/api/*` tanpa login → 401.
- **Keterbatasan:** *Leaked password protection* Supabase hanya tersedia di paket **Pro** ke atas, jadi tidak diaktifkan (project memakai paket gratis). Peringatan advisor ini diterima sebagai keterbatasan prototype.

**6 Des 2026 (Sesi 3 Logika inti):**
- Dataset uji `eval/smart-reply/` (PR #4) **dibekukan**; SHA-256 dicek otomatis di `pnpm test` & `pnpm eval`. Algoritma mengikuti spesifikasi bagian 5 apa adanya; eval pertama dijalankan **setelah** `matchTemplates` di-commit (3c). Perubahan algoritma setelah melihat hasil eval = versi baru + alasan tertulis.
- `pnpm eval` memakai **Vitest dengan config terpisah** (tanpa dependency baru).
- `classifyLead` mendapat input opsional **`messageText`** (untuk aturan keyword WARM buatan agen).
- Pesan yang cocok dengan **2+ Jenis Paket → Jenis Paket dibiarkan kosong** (agen yang isi).
- Pesan yang menyebut **dua Jumlah Pax berbeda** (mis. "2 org dewasa dan 1 org anak") **→ Jumlah Pax dibiarkan kosong** (agen yang isi). Angka sama yang disebut dua kali tetap terbaca.
- `mergeFields`: teks **Request khusus manual tidak diubah**, tetapi keyword HOT baru di pesan tetap dilaporkan (`newRequestKhusus`) → status Abaikan di-reset dan saran HOT bisa muncul lagi. Kolom terisi **tanpa catatan sumber** dianggap bukan `auto` (tidak ditimpa).
- `classifyLead`: aturan kelengkapan nonaktif → kategori tidak diubah otomatis; aturan request khusus (HOT) nonaktif → tidak ada saran HOT.
- `matchTemplates`: keyword yang sama (berulang di pesan, atau sama setelah normalisasi) **dihitung sekali per template**; skor & `usage_count` sama → **urutan asli template**; `fillTemplate` hanya mengisi `{nama}` & `{paket}` (placeholder lain dibiarkan).
- **Aturan setelah eval pertama (user):** berapa pun hasilnya, **JANGAN ubah `matchTemplates`, keyword template, atau dataset** supaya angka naik. Pesan yang meleset dilaporkan sebagai **temuan** (contoh pesan + penyebab), tidak diperbaiki.
- **Keterbatasan:** lead yang menjadi WARM karena keyword WARM buatan agen bisa **kembali COLD** bila pesan berikutnya tidak memuat keyword itu dan data belum lengkap (langkah 3 hanya mengecek pesan terbaru). Dampak kecil karena daftar keyword WARM default kosong.
- Prioritas Jadwal hanya mengenali **nama bulan lengkap** (januari–desember). **Keterbatasan:** singkatan bulan ("mar", "des") tidak dikenali.

**6 Des 2026 (Sesi 4 Pesan masuk):**
- Keyword request khusus untuk ekstraksi diambil **hanya dari aturan HOT yang aktif**. Aturan HOT dimatikan → kolom Request khusus juga tidak terisi otomatis (dan tidak ada saran HOT).
- Anti-duplikat mengandalkan **constraint UNIQUE di DB**: `messages.wa_message_id` (insert gagal 23505 → dianggap duplikat, berhenti tanpa update lead) dan `leads (user_id, no_telp)` (23505 → ambil lead yang sudah ada). Pre-check `messageExists` hanya penghemat kerja.
- `processInbound()` ada di `lib/inbound/processInbound.ts` (bukan `lib/inbound.ts`, karena sudah ada folder `lib/inbound/`). Akses DB lewat interface `InboundStore` supaya kasus 23505 bisa dites tanpa DB.
- Pesan masuk disimpan dengan `created_at` = waktu pesan dari payload Meta; `messages.raw` = potongan `value` Meta untuk satu pesan itu (metadata + contacts + messages[0]); jenis pesan (VN/gambar) dibaca dari `raw`.
- Nama dari profil WA hanya mengisi kolom nama yang **kosong** dan bukan manual. Pesan non-teks (VN, gambar walau ada caption) tidak diproses rule engine.
- Inbox: Realtime hanya dipakai sebagai **pemicu query ulang** (tidak menggabungkan data event satu per satu) supaya sederhana & selalu konsisten dengan RLS. Ringkasan "X lead bisa masuk HOT" saat app dibuka **belum** dibuat (badge per baris saja) → dikerjakan bersama banner Saran HOT di Sesi 5.
- `WABA_MODE=live` saat ini **error jelas** (CloudApiClient belum dibuat, Should), tidak diam-diam jatuh ke mock.
- **Keterbatasan (terbukti di uji integrasi):** tanpa transaksi, 2 pesan dari nomor yang sama di detik yang sama → `unread_count` bisa kurang 1 (lead uji: 2 pesan, unread 1). Lead & pesan tetap tidak dobel.

**6 Des 2026 (Sesi 5 Chat — rencana disetujui user):**
- Sesi 5 dipecah **5a–5e**; **5e = edit panel Data Lead (wajib, tidak boleh dilewati)**. Sampai 5e, tombol "Ubah data lead" disembunyikan.
- **Jam asli** untuk Inbox & Chat (sebelumnya `getNow()` mengembalikan jam palsu 12 Feb 2026 → label "Kemarin"/tanggal di Inbox salah). `getMockNow()` hanya untuk layar yang masih mock (Hari Ini, bottom nav, `lib/store.tsx`) sampai layar itu diganti.
- Header Chat: hanya follow-up pending terdekat (baca saja); tambah/ubah follow-up = Sesi 6.
- Smart Reply hanya muncul jika **pesan terakhir di chat = pesan masuk berupa teks** (belum dibalas). VN/gambar → tanpa saran.
- Ubah kategori manual → selalu `kategori_override = true`, alasan wajib. **Jadikan HOT** dari banner tidak menyalakan override (HOT tidak pernah turun otomatis). **Abaikan** → `kategori_saran_dismissed = true` + `kategori_saran` dihapus (badge Inbox ikut hilang).
- Ubah tahap boleh ke tahap mana saja (maju/mundur).
- Di luar 24 jam: hanya tombol **"Buka di WhatsApp"** (wa.me, teks draf ikut terisi). "Catat manual" ke log belum dibuat.
- Centang delivered/read palsu dari MockWabaClient **ditunda ke Sesi 10**; di Sesi 5 pesan keluar cukup status `sent`.
- Ringkasan "X lead bisa masuk HOT" = banner di atas Inbox; tap → hanya lead Saran HOT (tap lagi untuk kembali).
- Payload `activities` baru memakai kunci `from`/`to`/`by` (sama dengan `planInbound`); seed lama memakai `dari`/`ke`/`oleh` → tampilan log membaca keduanya.
- **Keterbatasan (dicatat atas permintaan user):**
  - Override kategori manual **belum bisa dikembalikan ke otomatis** (tidak ada tombol "kembali ke otomatis").
  - Lead yang dibuka lagi dari **Batal** tidak mendapat follow-up baru (follow-up yang sudah `cancelled` tetap batal).
  - `usage_count + 1` memakai baca-lalu-tulis (tanpa migration RPC) → bisa **kurang 1** jika dua kiriman memakai template yang sama bersamaan.
- Saran Smart Reply diambil ulang setiap kali pesan terakhir berubah dan hanya ditampilkan jika masih untuk pesan terakhir yang sama (tidak ada saran basi). Keyword cocok tampil sebagai label di kartu saran (tidak di-highlight di dalam bubble pesan, karena pencocokan terjadi setelah normalisasi).
- Badge Inbox di bottom nav = jumlah **lead** dengan `unread_count > 0` (sama dengan subtitle Inbox), bukan jumlah pesan.
- **Kirim balasan (5c):** alur di `lib/messages/sendMessage.ts` lewat interface `SendStore` (pola sama dengan `processInbound`/`InboundStore`), memakai **sesi login agen + RLS**. Pesan keluar: `status = sent`, `is_simulated` mengikuti lead, wamid simulasi `wamid.SIM_OUT_…` untuk lead simulasi.
- Batas jendela: **tepat 24 jam masih boleh** (≤ 24 jam). Lead tanpa `last_inbound_at` (belum pernah ada pesan masuk) = di luar jendela.
- WabaClient gagal → **502 `send_failed`, pesan tidak disimpan** (agen bisa coba lagi). Tidak ada akun WABA untuk lead asli → 422 `no_wa_account`.
- `template_id` yang sudah tidak ada (mis. template dihapus) **tidak menggagalkan kiriman**: pesan disimpan tanpa template, `usage_count` tidak diubah.
- **Keterbatasan:** tanpa transaksi. Setelah pesan tersimpan, kegagalan langkah berikutnya (tahap, `last_message_at`, `usage_count`, log) tidak membatalkan kiriman; dicatat di log server + `warnings` di respons.
- **Saran HOT (5d):** enum `activity_type` tidak diubah (tanpa migration). Jadikan HOT / Abaikan dicatat sebagai `category_changed` dengan `payload.action` = `saran_accepted` / `saran_dismissed` (ubah manual = `manual`), `by: "agen"`.
- `kategori_reason` setelah keputusan agen: `"<KATEGORI>: diubah manual oleh agen · <alasan>"` atau `"HOT: saran diterima agen · <alasan saran>"`. Ubah manual ke HOT juga menghapus saran HOT. Alasan manual 3–200 huruf.
- Ubah kategori/tahap memakai **update bersyarat** (kolom yang dibaca harus masih sama, mis. `tahap = <tahap lama>`). Jika lead berubah duluan (mis. pesan masuk mengubah kategori) → **409 `conflict`**, agen diminta cek ulang. Kategori/tahap yang sama → 422 `no_change`.
- Inbox `saranHot` sekarang juga mengecek `kategori_saran_dismissed` (sama persis dengan banner Chat).

**6 Des 2026 (Sesi 5e Edit Data Lead — disetujui user):**
- **REVISI DESAIN 5c (keputusan user):** jika `field_sources.prioritas = "manual"`, `mergeFields` **tidak menambahkan Prioritas otomatis lagi** (aturan 3). Union hanya untuk sumber `auto` / tanpa sumber. Aman untuk eval: pembekuan hanya untuk `matchTemplates`/keyword/dataset, dan eval ekstraksi mengukur `extractFields`. Bukti: output `pnpm eval` sebelum & sesudah perubahan **identik** (diff baris demi baris).
- Edit Data Lead: kolom yang **benar-benar berubah** → `field_sources = "manual"`; kolom lain tetap. **Mengosongkan kolom = manual (kosong)** → sistem tidak mengisinya lagi (agen yang isi).
- **Request khusus bisa diedit** agen (memicu saran HOT, bisa salah ekstrak).
- Setelah edit, kategori dihitung ulang dengan `classifyLead` (tanpa `messageText`; COLD ↔ WARM otomatis, override & HOT tidak diubah, saran HOT dihitung ulang). Status **Abaikan tidak di-reset** oleh edit manual (`newRequestKhusus = false`).
- Client hanya mengirim **kolom yang diubah agen** (dibanding isi form saat sheet dibuka) supaya tidak menimpa kolom yang baru diisi otomatis. Server membaca lead saat request + **update bersyarat `updated_at`** → 409 jika lead berubah di antara baca & tulis.
- Validasi: Nama/Daerah ≤ 80, Request khusus ≤ 300, Keterangan ≤ 1000, Jumlah Pax 1–99, Jenis Paket harus milik agen (paket nonaktif hanya tampil jika sedang dipakai lead).
- Log `field_updated` (`source: "manual"`) untuk Jenis Paket menyimpan `from_label`/`to_label` (nama paket).
- **Perbaikan (bug dari 5d):** `kategori_reason` keputusan agen (override / HOT, mis. "WARM: diubah manual oleh agen · Sudah telepon") tidak lagi ditimpa teks umum `classifyLead` saat pesan masuk berikutnya (`lib/leads/classificationPatch.ts`, dipakai `planInbound` & `planLeadEdit`). `classifyLead` tidak diubah.
- **Perbaikan:** sheet Ubah kategori & Ubah data lead dibuka oleh induk (prop `open`) sehingga `onOpenChange(true)` tidak terpanggil → form kini di-reset setiap kali `open` berubah jadi true (sebelumnya bisa menampilkan isian lama).

**6 Des 2026 (Perbaikan bug tes browser Sesi 5):**
- **Bug:** setelah Kirim / Simpan data lead, layar Chat tidak ter-update sampai refresh → agen mengira gagal, tap saran + Kirim lagi → 2 pesan keluar identik (4,3 detik terpisah, terbukti di DB). **Penyebab:** layar hanya menunggu event Realtime untuk aksi agen sendiri; event untuk chat itu tidak sampai/terlambat (Realtime best-effort; publikasi tabel benar, log Supabase tanpa error, penyebab persis tidak terbukti). Karena daftar pesan basi, kartu Saran Balasan tetap tampil.
- **Keputusan:** setelah POST/PATCH dari Chat berhasil (kirim, edit data lead, ubah kategori/tahap, Jadikan HOT/Abaikan), layar **langsung memanggil `reload()` dan menunggunya**. Realtime tetap dipakai, tapi hanya sebagai cadangan (terutama pesan masuk dari calon jamaah).
- Tombol Kirim / Simpan / pilihan sheet / banner **terkunci sampai respons + muat ulang selesai**, memakai `lib/inFlightGuard.ts` (kunci sinkron, tap kedua diabaikan; + 4 unit test). Kartu Saran Balasan disembunyikan selama mengirim.
- Pesan dobel dari tes dibiarkan di DB (data dummy, hilang saat Reset data demo).

**6 Des 2026 (Sesi 6 Hari Ini — rencana disetujui user):**
- Sesi 6 dipecah **6a–6d** (logika murni → route → layar + badge → tambah manual). Jam asli, bukan `getMockNow()`; setelah aksi berhasil layar langsung `reload()` + tombol terkunci (`inFlightGuard`); Realtime hanya cadangan.
- **Grup Hari Ini = Terlambat / Hari Ini / Besok** (sesuai desain #12). Query: `status = pending` dan `due_at` < awal lusa WIB (= sampai akhir hari besok). **Badge bottom nav hanya Terlambat + Hari Ini** (tanpa Besok).
- **Terlambat = jatuh tempo di hari sebelum hari ini (tanggal WIB), bukan soal jam.** Follow-up hari ini jam 09:00 yang dilihat jam 14:00 tetap "Hari Ini".
- Zona waktu tetap **Asia/Jakarta (UTC+7, tanpa DST)**. **Keterbatasan:** `profiles.timezone` belum dibaca; jam default pilihan cepat = 09:00 (belum membaca `profiles.followup_time`).
- Log `activities`: enum **tidak diubah** (tanpa migration). Selesai / Lewati / Tambah manual dicatat sebagai `followup_done` dengan `payload.action` = `done` / `skipped` / `created` (seed lama tanpa `action` dibaca "selesai").
- Selesai → `done` + `completed_at`; Lewati → `skipped` (tanpa `completed_at`). Update bersyarat `status = pending` → **409** jika sudah berubah (mis. dibatalkan trigger).
- Tombol **Batalkan (undo)** di mock **dibuang**: Selesai dan Lewati final (tidak ada endpoint pembalik di desain).
- Follow-up manual: tanggal lampau **ditolak** (toleransi 1 menit), maks 365 hari ke depan, catatan ≤ 200 huruf; lead **Closing/Batal ditolak** (trigger DB hanya membatalkan saat tahap berubah, bukan menjaga yang baru ditambah).
- **Tidak ada edit/hapus follow-up.** Header Chat: follow-up pending terdekat + "Tambah follow-up" + Selesai/Lewati untuk yang terdekat.
- `GET /api/follow-ups/today` (#12) **tidak dibuat**: READ langsung `supabase-js` + RLS (aturan 7).

**7 Des 2026 (Sesi 7 Pipeline — rencana disetujui user):**
- Sesi 7 dipecah **7a–7d**. **Tidak ada route baru, tidak ada migration**: pindah tahap memakai `PATCH /api/leads/:id/stage` (Sesi 5d). READ papan langsung `supabase-js` + RLS (aturan 7).
- **Menunggu server, bukan optimistic:** kartu tidak pindah sebelum server menjawab dan data dimuat ulang. Selama satu aksi berjalan, semua kartu terkunci (`inFlightGuard`); gagal → kartu tetap di posisi lama + pesan jelas dari server (409 "Tahap lead baru saja berubah…", 422 `no_change`).
- Cara tanpa drag untuk HP: tombol **Pindah** (`StageSheet`) dan ketuk kartu → Chat. Tombol Seret & Pindah 48px.
- **Kartu "Corong penjualan" dipertahankan** (PRD fitur 4: papan kolom + grafik jumlah per tahap), dihitung di klien dari lead yang sudah dimuat. **`GET /api/stats/funnel` tidak dibuat** (Should).
- Closing/Batal: tanpa tampilan khusus; follow-up dibatalkan trigger DB. Tahap boleh maju/mundur ke tahap mana saja.
- Urutan kartu dalam kolom: pesan terakhir terbaru di atas (`last_message_at`, cadangan `created_at`).
- **Keterbatasan:** kartu tidak bisa diurutkan ulang manual dalam satu kolom (drop di kolom yang sama = tidak terjadi apa-apa); papan memuat semua lead sekaligus (tanpa paginasi, cukup untuk skala prototype).

**7 Des 2026 (Sesi 8 Rekap — rencana disetujui user):**
- Sesi 8 dipecah **8a–8e**. Rekap **hanya baca** (READ langsung `supabase-js` + RLS, aturan 7); edit tetap lewat panel Data Lead di Chat. Tanpa route baru dan tanpa migration untuk layar Rekap.
- Urutan baris **terbaru di atas** (`tanggal_masuk`). **Lead Closing/Batal tetap tampil** (filter Tahap bisa menyaringnya). Kolom "No" dihitung saat tampil.
- Filter: Kategori, Tahap, Jenis Paket (+ "Belum ada paket"), Sumber, Tanggal Masuk **Dari–Sampai (hari WIB, keduanya inklusif)**, dan cari nama/nomor (08… = 62…). Semua digabung AND. Dari > Sampai → pesan + hasil kosong. Tanggal tidak valid dianggap tanpa batas.
- Nama kosong tetap "—" di Rekap (tidak diganti nomor, seperti sheet asli). Badge "otomatis" = titik kecil + legenda, hanya di sel yang terisi dan bersumber `auto`.
- **Export CSV = Opsi A (keputusan user):** dibuat di browser dari baris **hasil filter** yang sudah dimuat, lewat fungsi murni `buildCsv`. **`GET /api/leads/export` (#24) tidak dibuat** → perubahan desain, dicatat di `docs/system-design.md` bagian 7i. BOM UTF-8, pengaman nomor telepon, pengaman CSV injection.
- **Keterbatasan:** header tabel tidak menempel saat halaman digulir vertikal (tabel bergeser horizontal di dalam halaman); semua lead dimuat sekaligus (tanpa paginasi).

**7 Des 2026 (Sesi 9 Lainnya — rencana disetujui user):**
- Sesi 9 dipecah **9a–9j**. Pola sama: logika murni + test → Route Handler tipis (Zod, RLS, log) → layar; setelah aksi `reload()` + tombol terkunci (`inFlightGuard`); Realtime hanya cadangan. Migration hanya satu (9e, seed), diterapkan ATHENA.
- **PERUBAHAN DESAIN #4 (keputusan user):** `POST /api/demo/reset` **tidak dibuat** dan **tidak ada tombol Reset di aplikasi**. Reset lewat skrip laptop `pnpm demo:reset` (ekspor log dulu, lalu `reset_demo_data()` memakai sesi login akun demo, tanpa service role key). Alasan: mencegah responden SUS menghapus data tanpa sengaja, dan log aktivitas sesi tersimpan untuk analisis. Env baru **`DEMO_EMAIL`/`DEMO_PASSWORD`** hanya di `.env.local` laptop.
- **Seed demo v2:** 25 lead, 76 pesan, 77 follow-up, profil fiktif **agen Rayyan Malik, travel Rihlah Nusantara Tour**. Angka 8 lead / 20 pesan / 24 follow-up di catatan 2a adalah seed v1 (usang).
- **Profil di Lainnya** (baca saja): inisial, nama, travel, email, badge Akun demo, status WA, Keluar. Tidak ada edit profil.
- **Simulator** berlabel "Simulator (untuk peneliti)", paling bawah di menu; tetap memakai `POST /api/simulator/inbound` (lead simulasi tidak pernah memanggil Meta).
- **Tambah lead manual (#5)** lewat tombol "+ Lead" di Inbox. Duplikat no_telp → 409 + tombol ke lead lama (tidak membuat lead ganda). Kolom yang diisi agen bersumber `manual` (aturan 3).
- **Pengaturan follow-up (#21) berlaku untuk lead BARU saja**; follow-up lead yang sudah ada tidak berubah (trigger membaca `profiles` saat lead dibuat). Pilihan cepat jam di Tambah follow-up memakai `profiles.followup_time`. Hari follow-up diatur lewat chip (1–10 hari, tiap hari 1–60, urut, tanpa duplikat). Label "Besok pagi" → "Besok" karena jam bisa diubah.
- **Aturan Kategori:** perubahan berlaku untuk pesan masuk & edit lead berikutnya; kategori lead yang sudah ada tidak dihitung ulang. WARM → HOT tetap manual (aturan 2).
- **Jenis Paket (#22):** tidak ada hapus (hanya nonaktif). Paket nonaktif hilang dari dropdown lead baru dan tidak diisi otomatis oleh ekstraksi, tapi tetap tampil di lead yang sudah memakainya. Ganti nama ikut ke semua lead (lead menyimpan `package_id`). Nama unik per agen tanpa membedakan huruf besar/kecil (409). Tidak ada log `activities` untuk paket/template/aturan (tabel terikat ke lead, enum tidak diubah).
- **Template Smart Reply:** kata kunci dan jawaban tetap ditulis agen (aturan 1: sistem hanya menyarankan). Template boleh dihapus (bukan lead, jadi aturan 9 tidak terkait); `template_id` yang hilang tidak menggagalkan kiriman (Sesi 5c).
- **Keterbatasan (Sesi 9):**
  - **▲▼ urutan paket = beberapa UPDATE tanpa transaksi.** Jika gagal di tengah, urutan bisa setengah berubah; layar selalu `reload()` supaya sesuai DB dan agen bisa mengulang.
  - Pengaturan follow-up tidak mengubah follow-up yang sudah terjadwal.
  - `profiles.timezone` belum dibaca layar (tetap Asia/Jakarta).
  - Edit profil (nama agen/travel) dan nomor WA tidak bisa diubah dari aplikasi.
  - Skrip `pnpm demo:reset` hanya jalan di laptop yang punya `.env.local` berisi `DEMO_EMAIL`/`DEMO_PASSWORD`; folder `demo-logs/` tidak di-commit.

**14 Des 2026 (Sesi 10 PWA & polish — rencana disetujui user 7 Des):**
- **Tanpa service worker** (keputusan desain): satu HP dipakai bergantian saat SUS, jadi tidak ada data lead yang disimpan di cache HP. PWA = manifest + ikon saja (bisa "Add to Home Screen", tanpa mode offline).
- Ikon aplikasi = kotak hijau `#0f6b4f` + huruf "U" putih (`public/icon.svg`), menggantikan logo v0.
- **Centang delivered/read palsu** hanya untuk lead `is_simulated` + `WABA_MODE=mock`, lewat `after()` setelah respons kirim (agen tidak menunggu). Lead asli / mode live tidak pernah mendapat status palsu. Status dibuat dalam format payload Meta `statuses[]` dan lewat `parseInboundPayload` + `processStatuses()` yang sama dengan webhook asli (aturan 4). Memakai sesi login agen + RLS, bukan service role.
- Status pesan **hanya naik** (sent → delivered → read, boleh lompat sent → read); `failed` hanya dari `sent` dan final; pesan masuk tidak pernah diubah. Update bersyarat `status = <lama>` + baca ulang saat balapan.
- Perubahan status **tidak dicatat di `activities`** (bukan aksi agen, terlalu ramai).
- **Keterbatasan:** status palsu selalu berakhir "dibaca" (simulasi tampilan, bukan perilaku calon jamaah). Jika function Vercel berhenti sebelum `after()` selesai, pesan tetap tersimpan tetapi centang tertinggal di ✓ (tidak ada percobaan ulang).

**14 Des 2026 (Sesi 12 eval:llm — keputusan user, dokumen saja, belum ada kode):**
- **V3 (pembanding LLM untuk RQ3) memakai Gemini API tier gratis, BUKAN Claude API.** RQ3 tidak berubah: tetap membandingkan matcher rule-based (V1 exact, V2 suffix stripping) dengan LLM (V3) pada set uji dummy yang sama (P/R/F1/Hit@3 + latensi + biaya).
- Env: **`GEMINI_API_KEY`** menggantikan `ANTHROPIC_API_KEY`; hanya di `.env.local` laptop (tidak di-commit, tidak di Vercel, tidak dicetak).
- Metode V3: **model ID persis + tanggal akses dicatat**; **temperature 0**; **zero-shot** (tanpa contoh di prompt); **prompt identik untuk semua pesan, disimpan di `eval/`** (ikut di-commit, bisa diaudit).
- **Hanya data dummy** yang dikirim: data di tier gratis bisa dipakai Google untuk perbaikan produk.
- Biaya: **aktual $0** (tier gratis) + **estimasi biaya** = token input/output (dari respons API) × harga tier berbayar model yang sama (sumber & tanggal harga dicatat).
- Latensi: hanya waktu request → respons satu panggilan; **waktu tunggu rate limit (jeda/antre/coba ulang 429) tidak dihitung** sebagai latensi.
- Saat Sesi 12: baca dokumentasi resmi Gemini API dulu; utamakan **`fetch` REST tanpa dependency baru**; pilih **model stabil** (bukan preview/eksperimental) yang tersedia di tier gratis.
