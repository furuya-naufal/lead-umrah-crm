# 04 — System Design (Web App)

> Hasil session 🏗️ System Design. Dibangun bertahap, satu bagian per giliran. Sumber: PRD v0.1 (https://claude.ai/artifact/Fajk4ijzUDRmJkJXkx8Rjh) + 00-konteks-bersama.md.

| # | Bagian | Status |
|---|---|---|
| 1 | Tech stack final | ✅ Final (2 Des 2026) |
| 2 | ERD / skema database | ✅ Final (2 Des 2026) |
| 3 | Alur WABA (webhook → rule engine → DB → PWA → balasan agen) | ✅ Final (2 Des 2026) — mode mock default (3d) |
| 4 | Daftar API endpoint | ✅ Draft (2 Des 2026) |
| 5 | Rule engine COLD/WARM/HOT + keyword matcher Smart Reply | ✅ Final (2 Des 2026) |
| 6 | CLAUDE.md baru untuk repo Web App | ✅ Ada di repo (2 Des 2026) |
| 7 | Revisi implementasi (Sesi 1–10) | ✅ 4–14 Des 2026 — **bagian 7 menang jika bertentangan dengan bagian 1–5** |

---

## 1. Tech stack final (2 Des 2026)

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui; PWA via manifest + service worker (**revisi 7k: tanpa service worker**) | Standar industri, komponen UI siap pakai, satu bahasa (TS) di semua lapisan. Output v0.app memakai stack yang sama, jadi bisa langsung dipakai. |
| Backend | Next.js Route Handlers di Vercel (webhook WABA, kirim pesan, simulator, reset demo) | Satu repo, tanpa server terpisah. |
| Logika inti | Rule engine + keyword matcher sebagai modul TypeScript murni di `/lib`, dites pakai Vitest | Bisa dites tanpa UI/DB. Precision/recall dan akurasi untuk BAB 4 diukur dari test ini. |
| Database + Auth | Supabase `lead-umrah-crm` (id `dtatnvbwymzsrfihlsju`, Singapore): Postgres + Auth + RLS + Realtime | Dipakai ulang. Realtime bikin inbox ter-update tanpa refresh. |
| Integrasi | WhatsApp Cloud API, nomor tes Meta, token permanen via System User | Token sementara kedaluwarsa 24 jam. |
| Testing | Vitest (unit: rule engine & matcher) + checklist functional testing manual | |
| Deploy | Vercel Hobby, auto-deploy dari GitHub | Gratis. Webhook butuh URL HTTPS publik, dan Vercel menyediakannya. |
| Tools | VS Code + Claude Code + Git/GitHub; v0.app untuk eksplorasi layout | Antigravity ditolak (agen Gemini bentrok dengan Claude Code). |

**Ditolak:** Supabase Edge Functions untuk webhook (runtime Deno = hal baru lagi untuk dipelajari); HTML/vanilla JS (kurang bobot CS, sesuai pivot).

**Batasan sandbox WABA:** nomor tes hanya bisa bertukar pesan dengan maks. 5 nomor penerima terverifikasi (error 131030 kalau di luar daftar). Konsekuensi desain:
- **Mode simulator:** endpoint/halaman "simulasikan pesan masuk" yang melewati pipeline yang SAMA dengan webhook asli (normalisasi → rule engine → simpan → Realtime).
- WABA asli dipakai untuk demo user (≤5 nomor).

**Skenario SUS (keputusan user, 2 Des):** semua responden memakai **satu akun demo bersama**, supaya mereka merasakan apakah sistem membantu. Karena sesi SUS satu per satu (±15 menit), ada tombol **"Reset data demo"** yang mengembalikan data contoh (seed) sebelum tiap sesi, jadi setiap responden mulai dari kondisi yang sama. Skema tetap per-agen (`user_id` + RLS), jadi siap multi-agen walau prototype hanya pakai 1 akun.

**Repo:** pakai repo lama, isinya dibuat ulang (Next.js baru). `index.html` lama tidak dipakai lagi.

**UI dari v0.app (2 Des):** user sudah generate UI di v0 dan preview-nya bagus. Rencana (menunggu konfirmasi user): kode v0 dijadikan **titik awal repo** (bukan sekadar referensi gambar), karena stack-nya sama (Next.js + TS + Tailwind + shadcn/ui). Claude Code lalu: (1) audit struktur & versi paket, (2) ganti `lib/mock-data.ts` ke Supabase satu layar per sesi, (3) sesuaikan data ke keputusan terbaru (5 Jenis Paket, follow-up 3/5/7, mode mock).

---

## 2. ERD / skema database (FINAL, 2 Des 2026)

**Keputusan user yang dipakai:**
- Tahap pipeline: `Baru → Dihubungi → Negosiasi → DP → Closing / Batal`.
- Jenis Paket (dropdown): Hemat / Promo · Reguler · Plus Dubai · Plus Turkey · Plus Cairo · Haji (ditambah 2 Des 14:34; disimpan di tabel, bisa ditambah agen).
- Follow-up otomatis hari ke-3, 5, 7 dihitung dari **Tanggal Masuk** lead (jadwal **tetap**, tidak bergeser walau agen sudah chat duluan), plus follow-up manual. Hari & jam pengingat bisa diatur per agen; **default jam 09:00 WIB**. Konsepnya: setiap pagi agen diingatkan "hari ini follow-up siapa saja".
- Data tes lama (`leads`, `interactions`) boleh dihapus dan diganti skema baru.

### Diagram

```mermaid
erDiagram
    auth_users ||--|| profiles : "1 agen"
    profiles ||--o{ wa_accounts : punya
    profiles ||--o{ packages : punya
    profiles ||--o{ leads : punya
    profiles ||--o{ faq_templates : punya
    profiles ||--o{ category_rules : punya
    wa_accounts ||--o{ leads : "nomor WABA penerima"
    packages ||--o{ leads : "jenis paket"
    leads ||--o{ messages : "chat"
    leads ||--o{ follow_ups : "pengingat"
    leads ||--o{ activities : "log"
    faq_templates ||--o{ messages : "dipakai di balasan"

    profiles {
        uuid id PK "= auth.users.id"
        text nama_agen
        text nama_travel
        int_array followup_days "default {3,5,7}, bisa diubah"
        time followup_time "default 09:00, bisa diubah"
        text timezone "default Asia/Jakarta"
        timestamptz created_at
    }
    wa_accounts {
        uuid id PK
        uuid user_id FK
        text phone_number_id UK "dari Meta, untuk routing webhook"
        text display_phone
        text waba_id
        bool is_sandbox
    }
    packages {
        uuid id PK
        uuid user_id FK
        text nama
        int urutan
        bool aktif
    }
    leads {
        uuid id PK
        uuid user_id FK
        uuid wa_account_id FK "null jika input manual"
        text nama
        text no_telp "62xxx, UNIQUE(user_id,no_telp)"
        timestamptz tanggal_masuk "pesan pertama"
        uuid package_id FK
        int jumlah_pax
        text daerah
        enum sumber "Referral|Meta Ads|Repeat Order"
        enum kategori "COLD|WARM|HOT, default COLD"
        bool kategori_override
        text kategori_reason "aturan yang memicu"
        text_array prioritas "subset Jadwal,Harga,Fasilitas"
        text request_khusus "syarat HOT"
        text keterangan
        enum tahap "Baru..Batal, default Baru"
        jsonb field_sources "auto vs manual per kolom"
        timestamptz last_message_at
        timestamptz last_inbound_at "jendela 24 jam WABA"
        int unread_count
        bool is_simulated "lead dari simulator, tidak pernah memanggil Meta"
        timestamptz created_at
        timestamptz updated_at
    }
    messages {
        uuid id PK
        uuid lead_id FK
        uuid user_id FK
        enum direction "in|out"
        text body
        text wa_message_id UK "anti-duplikat retry webhook"
        enum status "received|sent|delivered|read|failed"
        bool is_simulated
        uuid template_id FK "null jika ketik sendiri"
        jsonb raw "payload asli Meta"
        timestamptz created_at
    }
    follow_ups {
        uuid id PK
        uuid lead_id FK
        uuid user_id FK
        timestamptz due_at
        enum kind "auto|manual"
        int sequence_day "3,5,7 untuk auto"
        enum status "pending|done|skipped|cancelled"
        text note
        timestamptz completed_at
    }
    activities {
        uuid id PK
        uuid lead_id FK
        uuid user_id FK
        enum type "lead_created|message_in|message_out|category_changed|stage_changed|field_updated|followup_done"
        jsonb payload "nilai lama -> baru"
        timestamptz created_at
    }
    faq_templates {
        uuid id PK
        uuid user_id FK
        text judul
        text jawaban "boleh {nama} {paket}"
        text_array keywords
        bool aktif
        int usage_count
    }
    category_rules {
        uuid id PK
        uuid user_id FK
        text nama
        enum rule_type "completeness|keyword"
        enum target_kategori "COLD|WARM|HOT"
        jsonb config "field wajib / daftar keyword"
        int priority
        bool aktif
    }
```

**Revisi 2 Des, 10:00 (keputusan user):**
- `normalization_dict` **dihapus** → ERD jadi **9 tabel**. Varian/singkatan (brp, berapa, hrg) ditulis sendiri oleh agen di daftar keyword template. Tidak ada kamus singkatan terpisah (menghindari if-condition tambahan & riset bahasa).
- Kolom baru di `leads`: `kategori_saran` (enum COLD/WARM/HOT, null) + `kategori_saran_alasan` (text) — untuk **saran HOT** yang harus dikonfirmasi agen (lihat bagian 3 & 5).

### Catatan desain
| Topik | Keputusan | Alasan |
|---|---|---|
| Kolom "No" sheet recap | Tidak disimpan; dihitung saat tampil (urutan baris) | Nomor urut berubah saat filter/hapus |
| Jenis Paket | Tabel `packages`, bukan enum | Agen bisa tambah paket tanpa ubah skema |
| Tahap & kategori & sumber | Postgres enum | Nilai tetap, mencegah typo |
| Follow-up | Tabel `follow_ups` (riwayat), bukan satu kolom `next_follow_up` | Bisa simpan hari 3/5/7 + manual + status selesai/lewat |
| Kolom "otomatis" | `field_sources` jsonb, mis. `{"nama":"auto","jumlah_pax":"manual"}` | Badge "otomatis" di UI + agen tahu mana hasil sistem |
| Duplikat pesan | `messages.wa_message_id` UNIQUE | Meta bisa kirim ulang webhook yang sama |
| Jendela 24 jam WABA | `leads.last_inbound_at` | Balasan bebas hanya boleh ≤24 jam setelah pesan terakhir calon jamaah |
| Funnel/konversi | Dari `leads.tahap` + riwayat `activities` (stage_changed) | Tanpa tabel tambahan |
| Keamanan | RLS di semua tabel: `user_id = auth.uid()`. Webhook & simulator / `processInbound()` pakai service role key (server saja). **Reset demo TIDAK pakai service role** (lihat 7b) | Agen hanya lihat datanya sendiri |
| Token WABA | Di environment variable Vercel, TIDAK di database | Rahasia |
| Reset demo | Fungsi SQL `reset_demo_data()` (hapus + seed ulang data akun demo), hanya jalan jika `profiles.is_demo = true`; dipanggil lewat skrip laptop `pnpm demo:reset` (bukan route/tombol, lihat 7j) | Untuk sesi SUS |

### Logika follow-up otomatis
1. Lead baru dibuat → trigger DB membuat baris `follow_ups` (kind `auto`) untuk tiap hari di `profiles.followup_days`: tanggal `tanggal_masuk + N hari` pada jam `profiles.followup_time` (zona `profiles.timezone`).
2. Jadwal **tetap** (tidak bergeser walau agen sudah chat sebelumnya). Kalau agen sudah follow-up lebih awal, cukup tap **Selesai**.
3. Halaman **Hari Ini** = `follow_ups` status `pending` dengan `due_at` ≤ akhir hari ini (yang lewat = "Terlambat"). Ini "daftar pengingat pagi".
4. Agen tap **Selesai** → status `done` + catat `activities`. Tap **Lewati** → `skipped`.
5. Lead pindah ke **Closing / Batal** → semua `pending` otomatis `cancelled`.
6. Agen bisa tambah follow-up manual kapan saja.
7. Mengubah hari/jam di pengaturan hanya berlaku untuk lead baru (lead lama tidak dihitung ulang) — supaya sederhana.

### Migrasi dari skema lama (disetujui user, 2 Des)
Tabel lama `leads` + `interactions` (data tes `index.html`) di-drop. Skema baru dibuat lewat migration di repo (dikerjakan di sesi pertama Claude Code), lalu seed data demo.

---

## 3. Alur WABA (draft, 2 Des 2026)

Prinsip: **satu fungsi inti `processInbound()`** dipakai oleh webhook asli DAN simulator, jadi yang dites saat SUS = yang jalan saat demo WABA asli. Sistem tidak pernah mengirim pesan sendiri.

### 3a. Pesan masuk (calon jamaah → PWA)

```mermaid
sequenceDiagram
    autonumber
    participant J as Calon jamaah (WA)
    participant M as Meta Cloud API
    participant W as /api/webhooks/whatsapp
    participant S as /api/simulator/inbound
    participant P as processInbound() di /lib
    participant DB as Supabase (Postgres)
    participant UI as PWA agen
    J->>M: kirim pesan
    M->>W: POST payload (+ X-Hub-Signature-256)
    W->>W: cek tanda tangan pakai APP_SECRET, salah = 401
    Note over S: Mode demo: form simulator membentuk payload yang sama
    S->>P: payload simulasi (is_simulated = true)
    W->>P: payload asli
    P->>DB: cari agen lewat phone_number_id (wa_accounts)
    P->>DB: simpan message (wa_message_id UNIQUE, duplikat = stop)
    P->>DB: cari/buat lead by no_telp (lead baru = Baru + COLD + follow-up 3/5/7)
    P->>P: rapikan teks (huruf kecil, buang tanda baca), ekstrak field pola sederhana
    P->>P: rule engine: COLD/WARM otomatis, HOT hanya SARAN
    P->>DB: update lead (field kosong/otomatis saja, kategori, last_inbound_at, unread +1) + activities
    W-->>M: 200 OK
    DB-->>UI: Realtime push, inbox & chat ter-update tanpa refresh
```

Langkah detail:
1. **Verifikasi:** `GET` webhook menjawab challenge Meta (verify token). `POST` dicek HMAC-SHA256 dari raw body vs header `X-Hub-Signature-256` memakai `APP_SECRET`. Gagal = 401.
2. **Parsing:** ambil `metadata.phone_number_id`, `contacts[0].profile.name`, `messages[]` (`from`, `id`, `timestamp`, `type`, `text.body`). Bagian `statuses[]` (sent/delivered/read) → update `messages.status` by `wa_message_id`.
3. **Routing agen:** `phone_number_id` → `wa_accounts.user_id`. Tidak ditemukan = abaikan + log.
4. **Anti-duplikat:** insert `messages` dengan `wa_message_id` UNIQUE; konflik = sudah diproses → berhenti (Meta bisa mengirim ulang webhook yang sama).
5. **Lead:** upsert by `(user_id, no_telp)`. Lead baru: `tahap=Baru`, `kategori=COLD`, `tanggal_masuk=timestamp pesan`, `nama` diisi dari nama profil WA (`field_sources.nama="auto"`). Trigger DB membuat follow-up 3/5/7 + activity `lead_created`.
6. **Ekstraksi & kategori (modul `/lib`, detail di bagian 5):** rapikan teks (huruf kecil, buang tanda baca) → ekstrak field **pola sederhana saja** (mis. "4 org", "berdua", nama paket) → isi HANYA field yang kosong atau bersumber `auto` (input manual agen tidak pernah ditimpa) → rule engine. Kalimat kompleks (mis. "istri, anak 7 th dan 1 th 10 bln") tidak dipaksa diekstrak; agen isi manual.
   - **COLD ↔ WARM: otomatis** selama Nama + Jenis Paket + Jumlah Pax lengkap (dikonfirmasi user 2 Des 10:07).
   - **WARM → HOT: MANUAL (keputusan user 2 Des).** Sistem hanya mengisi `kategori_saran=HOT` + `kategori_saran_alasan` (mis. "Ada request khusus: '1 keluarga 1 kamar'"). UI menampilkan **notice** — badge "Saran HOT" di Inbox, banner di Chat dengan tombol **Jadikan HOT / Abaikan**, dan ringkasan "X lead bisa masuk HOT" saat app dibuka. Agen yang memutuskan; keputusan dicatat di `activities`.
   - Jika `kategori_override=true`, kategori tidak diubah otomatis.
7. **Update lead:** `last_message_at`, `last_inbound_at`, `unread_count+1`; catat `activities` (message_in, field_updated, category_changed).
8. **Balas 200** ke Meta. Jika error di tengah → balas 500 supaya Meta mengulang; langkah 4 mencegah dobel.
9. **Realtime:** PWA berlangganan perubahan `leads` & `messages` milik agen → inbox dan chat ter-update otomatis.

### 3b. Balasan agen (PWA → calon jamaah)

```mermaid
sequenceDiagram
    autonumber
    participant UI as PWA agen
    participant SG as /api/leads/:id/suggestions
    participant SD as /api/messages/send
    participant DB as Supabase
    participant M as Meta Cloud API
    participant J as Calon jamaah (WA)
    UI->>SG: buka chat
    SG->>DB: ambil pesan masuk terakhir + faq_templates
    SG-->>UI: 1-3 saran Smart Reply (keyword cocok di-highlight)
    UI->>UI: agen tap saran, teks terisi ({nama},{paket} diganti), agen edit
    UI->>SD: agen tap Kirim {lead_id, body, template_id?}
    SD->>DB: cek login, lead milik agen, jendela 24 jam (last_inbound_at)
    alt dalam 24 jam & lead asli
        SD->>M: POST /{phone_number_id}/messages (type text)
        M-->>SD: wamid
        M->>J: pesan terkirim
    else lead simulasi
        SD->>SD: tidak memanggil Meta, status = sent (simulasi)
    else lewat 24 jam
        SD-->>UI: tolak, tampilkan tombol "Buka di WhatsApp" (wa.me)
    end
    SD->>DB: simpan message out + usage_count template +1 + activities
    SD->>DB: tahap Baru otomatis jadi Dihubungi (balasan pertama)
    DB-->>UI: Realtime update
```

Aturan:
- **Smart Reply dihitung saat chat dibuka** (tidak disimpan). Input = pesan masuk terakhir. Dengan begitu precision/recall bisa diuji ulang kapan saja.
- **Jendela 24 jam WABA:** balasan teks bebas hanya boleh ≤24 jam sejak pesan terakhir calon jamaah. Di luar itu WABA butuh template resmi yang disetujui Meta (tidak dibangun). Fallback: tombol **"Buka di WhatsApp"** (wa.me, dari WA agen sendiri) + opsi "Catat manual" ke log.
- **Lead simulasi** (`is_simulated`) tidak pernah memanggil Meta.
- **Pesan non-teks (keputusan user, 2 Des):** voice note tampil sebagai **bubble VN visual** (ikon play + gelombang + durasi; prototype boleh tidak benar-benar memutar audio). Gambar sementara tampil sebagai label `[Gambar]`; nanti bisa diganti foto asli yang disiapkan user. Lokasi/stiker = label. Non-teks tidak diproses rule engine.
- **Status kirim** (sent → delivered → read) diperbarui dari webhook `statuses[]` dan tampil sebagai centang di chat.

### 3c. Simulator & reset demo
- `POST /api/simulator/inbound` {no_telp, nama?, teks} → membentuk objek dengan bentuk payload Meta → `processInbound()` dengan `is_simulated=true`. Hanya untuk akun yang login (bukan publik).
- ~~`POST /api/demo/reset`~~ **→ DIGANTI (7 Des, Sesi 9, lihat 7j):** reset dijalankan dari laptop lewat skrip `pnpm demo:reset`, yang memanggil `reset_demo_data()` **memakai sesi login akun demo (bukan service role key)**; fungsi menolak jika belum login atau `is_demo = false`. Hapus data + seed ulang (lead contoh, chat, template, aturan). Tidak ada route dan tidak ada tombol di aplikasi.

**Keputusan user (2 Des, 09:21):** auto Baru → Dihubungi saat balasan pertama ✅ · VN visual + gambar label ✅. Fallback "Buka di WhatsApp" di luar 24 jam: default dipakai (belum dijawab eksplisit).

### 3c-bis. Prinsip Smart Reply (keputusan user, 2 Des 10:00)
- **Input → output, keduanya ditulis agen:** input = daftar keyword (termasuk variasi/singkatan yang agen tulis sendiri), output = teks jawaban. Sistem hanya mencocokkan & menyarankan.
- **Fokus pertanyaan awal yang tidak rancu** (mis. "berangkat dari kota apa", harga, jadwal), bukan pertanyaan kompleks.
- **Template default hanya contoh referensi** saat akun baru, mis. judul "Kota keberangkatan" · keyword: berangkat dari, dari kota, keberangkatan · jawaban: "Keberangkatan dari Jakarta {nama}, Terminal 2F Soekarno-Hatta."
- **Referensi penulisan:** user akan mengumpulkan pola pertanyaan dari daftar lead miliknya sendiri — **dianonimkan** (tanpa nama/nomor), hanya kalimat pertanyaan. Data yang sama bisa dipakai sebagai set uji precision/recall (±100 chat skenario, lihat PRD).

### 3d. FINAL (disetujui user 2 Des, 09:26): mode WABA "as if connected" (mock)
Alasan user: fokus riset = seberapa berdampak tool bagi agen, bukan membangun bisnis WABA baru yang butuh legal/kerja sama Meta.
Ide user: app berjalan seolah sudah tersambung ke Meta/WABA tanpa bergantung pada setup Meta.
- Env `WABA_MODE=mock | live`. **Default `mock`.**
- `mock`: lapisan `lib/waba/` punya dua implementasi dengan interface sama — `MockWabaClient` (balas `wamid` palsu, lalu memalsukan status sent → delivered → read beberapa detik kemudian) dan `CloudApiClient` (Meta asli). Pesan masuk dibuat simulator dalam **format payload Meta yang persis sama**, lalu lewat `processInbound()`.
- UI agen menampilkan status "Terhubung ke WhatsApp"; halaman simulator terpisah (dipakai peneliti, bukan responden).
- `live`: dipakai hanya jika setup Meta selesai — bonus untuk demo, bukan syarat.
- **Kejujuran akademik:** BAB 3/4 wajib menyebut bahwa pengujian memakai lingkungan WABA tersimulasi yang meniru format payload & alur resmi Meta Cloud API. Ke penguji jangan diklaim sebagai integrasi produksi.

---

## 4. Daftar API endpoint (draft, 2 Des 2026)

### Prinsip
| Aturan | Isi |
|---|---|
| **Tulis (write) lewat API route** | Semua perubahan data lewat Route Handler Next.js, karena ada logika: validasi, rule engine, log `activities`, pembatalan follow-up. |
| **Baca (read) sederhana boleh langsung Supabase** | List/detail dibaca dari client pakai `supabase-js` + RLS, dan **Realtime** untuk Inbox & Chat. Endpoint baca hanya dibuat kalau ada logika (saran Smart Reply, daftar Hari Ini, funnel, export). |
| Auth | Session Supabase (cookie, `@supabase/ssr`), dicek di `proxy.ts` via `getClaims()`. Semua halaman & endpoint wajib login, kecuali `/login` dan `/api/webhooks/whatsapp` (GET: `hub.verify_token`, POST: tanda tangan). Halaman tanpa login → `/login?next=…`; `/api/*` tanpa login → 401. |
| Validasi | Body divalidasi dengan Zod. |
| Format error | `{ "error": { "code": "...", "message": "..." } }` · 400 input salah · 401 belum login · 403 bukan milik agen · 404 tidak ada · 409 duplikat · 422 aturan bisnis (mis. di luar 24 jam). |
| Logika inti | Route hanya "kulit"; logika di `/lib` (`processInbound`, `classifyLead`, `matchTemplates`, `wabaClient`) supaya bisa dites Vitest. |

### Endpoint
| # | Method & path | Fungsi | Logika penting | Prioritas |
|---|---|---|---|---|
| **WABA & demo** |||||
| 1 | `GET /api/webhooks/whatsapp` | Verifikasi webhook Meta | Cocokkan `hub.verify_token`, balas `hub.challenge` | Should (mode live) |
| 2 | `POST /api/webhooks/whatsapp` | Terima pesan & status dari Meta | Cek `X-Hub-Signature-256` → `processInbound()` | Should (mode live) |
| 3 | `POST /api/simulator/inbound` | Simulasi pesan masuk | Body `{no_telp, nama?, teks, tipe: text|audio|image}` → payload format Meta → `processInbound()` | Must |
| 4 | ~~`POST /api/demo/reset`~~ **tidak dibuat** | Reset data demo (sebelum sesi SUS) | **Diganti skrip laptop `pnpm demo:reset`** (perubahan desain 7 Des, lihat 7j). Fungsi `reset_demo_data()` tetap hanya untuk akun demo | ~~Must~~ diganti |
| **Lead** |||||
| 5 | `POST /api/leads` | Tambah lead manual | Cek duplikat `no_telp` → 409 + id lead lama; trigger follow-up 3/5/7 | Must |
| 6 | `PATCH /api/leads/:id` | Edit kolom recap | Kolom yang diedit → `field_sources=manual`; hitung ulang COLD/WARM + saran HOT; log | Must |
| 7 | `PATCH /api/leads/:id/stage` | Pindah tahap (geser kartu Pipeline) | Log `stage_changed`; Closing/Batal → follow-up pending dibatalkan | Must |
| 8 | `PATCH /api/leads/:id/category` | Ubah kategori manual / terima-abaikan saran HOT | Body `{kategori?, alasan?, saran: accept|dismiss?}`; set `kategori_override`; log | Must |
| 9 | `POST /api/leads/:id/read` | Tandai chat sudah dibaca | `unread_count = 0` | Must |
| **Pesan & Smart Reply** |||||
| 10 | `GET /api/leads/:id/suggestions` | Saran Smart Reply | Pesan masuk terakhir → `matchTemplates()` → maks 3 + keyword yang cocok | Must |
| 11 | `POST /api/messages/send` | Agen kirim balasan | Body `{lead_id, body, template_id?}`; cek 24 jam (422 `outside_window`); `wabaClient` mock/live; Baru → Dihubungi; `usage_count+1`; log | Must |
| **Follow-up** |||||
| 12 | `GET /api/follow-ups/today` | Daftar Hari Ini | Kelompok Terlambat / Hari Ini / Besok (zona waktu agen) | Must |
| 13 | `POST /api/leads/:id/follow-ups` | Tambah follow-up manual | Body `{due_at, note?}` | Must |
| 14 | `PATCH /api/follow-ups/:id` | Selesai / Lewati | Body `{status: done|skipped}`; log | Must |
| **Template Smart Reply** |||||
| 15 | `POST /api/templates` | Buat template | `{judul, jawaban, keywords[]}` | Must |
| 16 | `PATCH /api/templates/:id` | Edit / nonaktifkan | | Must |
| 17 | `DELETE /api/templates/:id` | Hapus template | | Must |
| 18 | `POST /api/templates/test` | Kotak "Coba pesan" | `{pesan}` → template yang cocok (tanpa simpan) | Must |
| **Aturan kategori & pengaturan** |||||
| 19 | `POST /api/category-rules` | Tambah aturan keyword (mis. "saya minat" → WARM) | | Should |
| 20 | `PATCH /api/category-rules/:id` | Edit / on-off aturan | | Must |
| 21 | `PATCH /api/settings` | Hari & jam follow-up | `{followup_days[], followup_time}` (berlaku untuk lead baru) | Must |
| 22 | `POST /api/packages` · `PATCH /api/packages/:id` | Tambah / ubah Jenis Paket | | Should |
| **Laporan** |||||
| 23 | `GET /api/stats/funnel` | Dashboard funnel | Jumlah per tahap + konversi | Should |
| 24 | `GET /api/leads/export` | Export Rekap ke CSV | 11 kolom sheet recap | Should |

**Dibaca langsung dari Supabase (tanpa endpoint):** daftar lead Inbox/Rekap/Pipeline, detail lead, riwayat pesan, log aktivitas, daftar template, aturan, paket, pengaturan — semua dengan RLS + Realtime.

**Tidak dibuat:** hapus lead (cukup tahap **Batal**; data demo dibersihkan lewat reset), broadcast, kirim otomatis.

**Total:** 24 endpoint · **Must 18** · Should 6.

---

## 5. Rule engine COLD/WARM/HOT + keyword matcher Smart Reply (draft, 2 Des 2026)

Semua di `/lib` sebagai **fungsi murni** (input sama → output sama, tanpa akses DB), supaya bisa dites Vitest dan diukur untuk BAB 4. Pendekatan: **rule-based & explainable** — setiap keputusan sistem disertai alasan yang bisa dibaca agen (bukan machine learning, karena data latih sedikit dan agen harus bisa mengubah aturannya sendiri).

```
pesan masuk ──► normalize() ──► extractFields() ──► mergeFields() ──► classifyLead() ──► simpan + notice
                     │
                     └────────► matchTemplates() ──► 1-3 Saran Balasan (saat chat dibuka)
```

### 5a. `normalize(text)` — merapikan teks
1. Huruf kecil + Unicode NFKC.
2. Buang emoji & tanda baca (angka dipertahankan): `"Brp kak?? 🙏"` → `"brp kak"`.
3. Rapikan spasi ganda; pecah jadi token per spasi.
4. **Light suffix stripping** (bisa dimatikan): token > 5 huruf berakhiran `-nya`, `-lah`, `-kah` dipotong (`berangkatnya` → `berangkat`). Tidak ada kamus singkatan — variasi ditulis agen di keyword (keputusan user).

### 5b. `extractFields(text, packages)` — ekstraksi pola sederhana
| Kolom | Aturan | Contoh |
|---|---|---|
| Jumlah Pax | Regex `(\d{1,2})\s*(org|orang|orng|pax|jamaah|jemaah)`; kata `berdua`=2, `bertiga`=3, `berempat`=4, `sendirian`=1 | "utk 4 org" → 4 |
| Jenis Paket | Cocokkan `packages.keywords` (kolom baru) | "yg turki" → Plus Turkey |
| Prioritas (multi) | Konstanta keyword: **Harga** (harga, biaya, brp, berapa, budget, dp, cicil) · **Jadwal** (jadwal, kapan, nama bulan) · **Fasilitas** (hotel, kamar, pesawat, maskapai, makan, fasilitas) | "hotelnya dkt masjid?" → Fasilitas |
| Request khusus | Keyword dari `category_rules` target HOT (bisa diedit agen) | "1 keluarga 1 kamar" → "1 kamar" |
| Nama | Hanya dari nama profil WA saat lead dibuat | — |
| Daerah, Sumber, Keterangan | Tidak diekstrak — diisi agen | — |

Kalimat kompleks ("istri, anak 7 th dan 1 th 10 bln") **tidak dipaksa** jadi angka pax.

**Default `packages.keywords`:** Hemat/Promo: hemat, promo, murah · Reguler: reguler, regular · Plus Dubai: dubai · Plus Turkey: turki, turkey · Plus Cairo: cairo, kairo, mesir · Haji: haji, badal haji.

### 5c. `mergeFields(lead, extracted)`
Isi kolom hanya jika **kosong** atau `field_sources[kolom] = auto`. Kolom `manual` tidak pernah ditimpa. Prioritas digabung (union), tidak menghapus pilihan agen.
> **Revisi 6 Des (5e, keputusan user):** jika `field_sources.prioritas = "manual"`, Prioritas **tidak ditambah otomatis lagi** (aturan 3). Union hanya untuk sumber `auto`/tanpa sumber. Output `pnpm eval` sebelum & sesudah identik.

### 5d. `classifyLead(lead, rules, newRequestKhusus, messageText?)` — rule engine kategori
> Revisi 6 Des: input opsional `messageText` ditambahkan karena aturan keyword WARM (langkah 3) perlu teks pesan (lihat 7c).
Urutan evaluasi (berhenti pada langkah yang menentukan):
1. **Override:** jika `kategori_override = true` → kategori tidak diubah otomatis (saran HOT tetap boleh muncul, langkah 5).
2. **Jangan turunkan HOT:** jika kategori sekarang HOT → tetap HOT.
3. **Aturan keyword WARM buatan agen** (opsional, default kosong; mis. "saya minat") → jika cocok dan lead COLD → WARM.
4. **Aturan kelengkapan (default, otomatis):** Nama + Jenis Paket + Jumlah Pax terisi → **WARM**, selain itu **COLD**.
5. **Saran HOT (tidak pernah otomatis):** jika hasil = WARM **dan** `request_khusus` terisi **dan** `kategori_saran_dismissed = false` → `kategori_saran = HOT` + alasan `"Ada request khusus: '1 kamar'"`. Request khusus baru → `kategori_saran_dismissed` di-reset ke false.

Output: `{ kategori, kategori_reason, kategori_saran, kategori_saran_alasan }` — contoh reason: `"WARM: Nama, Jenis Paket, Jumlah Pax lengkap"` / `"COLD: Jumlah Pax belum ada"`. Agen tap **Jadikan HOT** → kategori HOT + log; **Abaikan** → `kategori_saran_dismissed = true` + log.

### 5e. `matchTemplates(message, templates, opts)` — keyword matcher Smart Reply
1. Normalisasi pesan masuk terakhir dan semua keyword template aktif (5a).
2. Keyword = kata atau frasa. Cocok jika **seluruh token frasa muncul berurutan** di pesan (batas kata, bukan substring — "dp" tidak cocok dengan "dpr").
3. **Skor template** = Σ (jumlah token tiap keyword yang cocok). Frasa panjang lebih spesifik → bobot lebih tinggi ("berangkat dari" = 2 > "dari" = 1).
4. Ambil skor ≥ 1, urutkan skor ↓, lalu `usage_count` ↓. Kembalikan **maks 3** + daftar keyword yang cocok (untuk highlight).
5. Isi variabel saat agen tap saran: `{nama}`, `{paket}` (kosong → dihapus rapi).

Tidak ada fuzzy/typo matching di versi utama → disebut sebagai saran pengembangan (BAB 5), atau varian uji jika waktu cukup.

### 5f. Evaluasi (untuk BAB 4)
| Algoritma | Data uji | Metrik | Varian yang dibandingkan |
|---|---|---|---|
| Rule engine kategori | Baris sheet recap user (dianonimkan) yang sudah punya kategori manual | Akurasi + confusion matrix COLD/WARM; precision/recall **saran HOT** vs label HOT | — |
| Keyword matcher | ±100 pesan awal (dianonimkan) + label template yang benar (atau "tidak ada") | Precision, recall, F1 top-1 · hit@3 | V1 exact match vs V2 + suffix stripping (ablation) |
| Ekstraksi pax/paket | Pesan yang sama | Akurasi per kolom | — |

Dijalankan sebagai Vitest + skrip `pnpm eval` yang mencetak tabel metrik → langsung dipakai di BAB 4.

> **Tambahan (RQ3):** pembanding V3 = LLM (Gemini API tier gratis) lewat skrip offline `pnpm eval:llm` pada set uji yang sama. Metode lengkap: bagian **7l**.

### 5g. Perubahan kecil ERD akibat bagian ini
- `packages.keywords text[]` (alias paket untuk ekstraksi).
- `leads.kategori_saran_dismissed bool default false`.
- Seed `category_rules`: (1) kelengkapan → WARM (aktif), (2) keyword request khusus → saran HOT (aktif), (3) keyword WARM buatan agen (kosong).

**Disetujui user (2 Des, 14:19):**
- Keyword request khusus (seed): `1 kamar, satu kamar, sekamar, kamar quad, kamar triple, hotel dekat, dekat masjid, kursi roda, lansia, bayi, upgrade` (bisa ditambah agen di app).
- Alias paket default (5b) disetujui.
- Data evaluasi: dari sheet recap user, **dianonimkan sebelum dibagikan** (hapus Nama → isi "ada/kosong", hapus No Telp). Kolom yang dibutuhkan: Nama terisi? · Jenis Paket · Jumlah Pax · Keterangan/request · Kategori manual · (opsional) pesan pertama calon jamaah. Target ≥50 baris, siap paling lambat ±10 Des.

### 5h. Temuan dari sampel 50 baris sheet recap user (2 Des, 14:30)
Data dari user (No Telp sudah diacak; **nama masih asli → wajib diganti sebelum dipakai di repo/Claude Code**). Nama tidak disalin ke dokumen ini.

| Temuan | Angka | Dampak ke desain |
|---|---|---|
| Distribusi label | Cold 40 · Warm 4 · Hot 3 · **Closing 3** | Sangat timpang → laporkan metrik per kelas, bukan akurasi saja. "Closing" adalah **tahap pipeline**, bukan kategori → dikeluarkan dari uji kategori. |
| Aturan kelengkapan vs label manual | 19 dari 40 lead berlabel Cold sudah punya Paket + Jumlah (aturan → WARM). Semua 7 Warm/Hot lengkap. | Aturan tidak pernah melewatkan Warm/Hot (recall 100%), tapi label manual historis **tidak konsisten** dengan aturan tertulis → mendukung masalah di PRD ("kategori manual tidak konsisten"). |
| Keyword HOT di Keterangan | Hanya "upgrade" yang muncul (4 baris: 3 Cold, 1 Warm). 3 baris Hot tidak memuat keyword HOT; "hotel pelataran" muncul di baris Warm. | Saran HOT berbasis keyword lemah pada data historis → evaluasi saran HOT pakai label ulang (lihat bawah). |
| Kolom Paket berantakan | 23 nilai berbeda; 8 kosong; bulan ikut ditulis ("umroh desember", "turki des"); ada Haji, Badal Haji, Thaif, Jumatain/Rahmah, "9 Hari", gabungan ("cairo/reguler") | Daftar paket perlu ditinjau; bulan sebaiknya kolom terpisah (menunggu keputusan user). |
| Jumlah non-angka | "Keluarga" (2 baris) | Ekstraksi pax: "keluarga" = belum diketahui (tetap kosong), agen isi angka. |

**Keputusan user (2 Des, 14:34):**
- Data 50 baris = tabel lama saat masih input manual. **Aturan TIDAK diubah:** COLD → WARM otomatis jika Nama + Jenis Paket + Jumlah Pax lengkap. Inkonsistensi label lama = **temuan** (bukan dasar aturan).
- **Label ulang oleh agen lain DIBATALKAN** (terlalu berat). Pengganti:
  1. **Rule engine kategori → diuji sebagai verifikasi**, bukan akurasi: unit test Vitest untuk setiap cabang aturan (override, HOT tidak turun, keyword WARM, kelengkapan, saran HOT, dismiss). Aturannya deterministik, jadi "benar" = sesuai definisi tertulis.
  2. **Konsistensi historis** (aturan vs 50 label lama) dilaporkan di BAB 4 sebagai bukti masalah.
  3. **Ekstraksi & Smart Reply → set uji dummy** ±100 pesan dibuat ATHENA meniru pola Keterangan asli user, **dibekukan sebelum matcher dikoding** (supaya tidak "menyesuaikan jawaban"), user hanya cek realisme ±10 menit. Keterbatasan (data sintetis) disebut jujur di BAB 4/5.
- **Jenis Paket = dropdown** (input manual bebas ditinggalkan). Opsi final: Hemat / Promo · Reguler · Plus Dubai · Plus Turkey · Plus Cairo · **Haji** (alias: haji, badal haji). Tidak ada kolom "Bulan keberangkatan" terpisah — bulan/detail ditulis di Keterangan.
- **Prinsip kerahasiaan (user, 14:37):** yang wajib real hanya data SUS + wawancara. Data lead/chat/rekap (seed demo, set uji) wajib DUMMY. Sampel 50 baris lama hanya dilaporkan sebagai angka agregat, tidak masuk repo.

### 5i. Nama teknik/algoritma untuk ditulis di skripsi (2 Des, 15:33)
| Komponen | Nama teknik (untuk BAB 2/3) | Catatan kejujuran |
|---|---|---|
| Kategori COLD/WARM | **Rule-based classification** (sistem aturan produksi IF–THEN, urutan prioritas / first-match) | Bukan machine learning. |
| Alasan di setiap keputusan | **Explainable decision** (setiap output membawa alasan) | Sebut "explainable", jangan klaim "XAI" penuh. |
| Saran HOT | **Human-in-the-loop decision support** | Sistem menyarankan, manusia memutuskan. |
| Tahap pipeline | **Finite State Machine** (status + transisi; Baru→Dihubungi otomatis) | |
| Ekstraksi pax/paket/prioritas | **Regex-based information extraction** + **dictionary (gazetteer) lookup** | Pola sederhana saja. |
| Rapikan teks | **Text preprocessing**: case folding, tokenization, punctuation removal | |
| Potong -nya/-lah/-kah | **Light stemming** (penghapusan partikel & kata ganti kepunyaan, langkah awal stemmer Bahasa Indonesia) | Kandidat referensi: stemmer Nazief–Adriani / Tala (Porter untuk B. Indonesia) — **wajib dicek dulu**. |
| Smart Reply | **Keyword/phrase matching** dengan **weighted scoring** + **top-k ranking** (retrieval-based suggestion) | Bukan generatif / bukan chatbot. |
| Evaluasi matcher | **Precision, Recall, F1, Hit@3** + **ablation study** | Metrik information retrieval. |
| Arsitektur | **Event-driven architecture** (webhook), **idempotency** (anti-duplikat `wa_message_id`), **Adapter/Strategy pattern** (`MockWabaClient` vs `CloudApiClient`), **pub/sub realtime**, **Row-Level Security** (multi-tenant) | |
| Follow-up 3/5/7 | **Rule-based follow-up cadence scheduling** | |

---

## 7. Revisi implementasi (4–6 Des 2026)

Keputusan yang muncul saat Sesi 1–3 dikerjakan di Claude Code dan disetujui user. **Jika bertentangan dengan bagian 1–5, bagian ini yang berlaku.** Rincian juga dicatat di `CLAUDE.md` (bagian "Kalau ada keputusan baru").

### 7a. Database (Sesi 1, 4–6 Des)
- FK gabungan `(lead_id, user_id)` di tabel anak (pesan, follow-up, aktivitas tidak bisa menunjuk lead milik agen lain).
- Fungsi bantu di schema `private` (tidak terekspos ke API).
- Batas `profiles.followup_days`: 1–10 hari pengingat, tiap nilai 1–60.
- Trigger follow-up otomatis **membaca** `followup_days`, `followup_time`, `timezone` dari `profiles` (default `{3,5,7}`, 09:00, Asia/Jakarta).
- Pembatalan follow-up saat lead pindah ke **Closing / Batal** dikerjakan **trigger database**.
- Kolom `profiles.is_demo` (default `false`, tidak bisa diubah dari app). Seed demo: semua lead & pesan `is_simulated = true` + 1 baris `wa_accounts` mock (`is_sandbox = true`).
- Seed default akun baru: 6 paket + alias, 3 aturan kategori (11 keyword HOT), **3 template contoh** (Kota keberangkatan, Harga paket, Jadwal keberangkatan).

### 7b. Env, deploy, auth (Sesi 1d & 2, 6 Des)
- **Kunci Supabase baru**: `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `sb_publishable_…`, `SUPABASE_SERVICE_ROLE_KEY` = `sb_secret_…` (nama variabel tetap). Secret key diisi user sendiri (`.env.local` + Vercel *Sensitive*, Production/Preview).
- Region function Vercel **`sin1`** (`vercel.json`).
- Service role key **hanya** untuk webhook dan simulator / `processInbound()`. **Reset demo memakai sesi login akun demo** (fungsi bergantung pada `auth.uid()` + `is_demo`).
- Akun demo SUS: `demo@umrahcrm.test` (`is_demo = true`), password hanya dipegang user. Pendaftaran publik Supabase **dimatikan**.
- `lib/auth/routes.ts`: `getRouteAccess(method, path)` + `safeNextPath(next)` (setelah login kembali ke halaman semula; menolak URL luar, `//`, `/\`, karakter kontrol). File statis, ikon, dan `manifest.webmanifest` dikecualikan dari `proxy.ts` (persiapan PWA).
- **Keterbatasan:** *Leaked password protection* hanya ada di paket Pro Supabase → tidak diaktifkan (paket gratis).

### 7c. Logika inti (Sesi 3, 6 Des)
- `normalize(text, { stripSuffix })`: V1 = tanpa suffix stripping, V2 = dengan (untuk ablation). Keyword template dinormalisasi dengan opsi yang sama.
- `extractFields`: pesan cocok **2+ paket berbeda → Jenis Paket kosong**; **2 jumlah pax berbeda → pax kosong** (agen yang isi). Prioritas Jadwal hanya nama bulan **lengkap** (januari–desember).
- `mergeFields`: kolom terisi tanpa catatan sumber dianggap bukan `auto` (tidak ditimpa). Request khusus manual tidak diubah, tapi keyword HOT baru di pesan tetap dilaporkan → status Abaikan di-reset.
- `classifyLead`: + `messageText?`. Aturan kelengkapan nonaktif → kategori tidak diubah otomatis; aturan request khusus nonaktif → tidak ada saran HOT.
- `matchTemplates`: keyword yang sama dihitung **sekali** per template; seri → `usage_count` ↓ lalu urutan asli (deterministik). `fillTemplate` hanya mengisi `{nama}` dan `{paket}`.
- **Keterbatasan tercatat:** suffix stripping memotong kata yang kebetulan berakhiran -lah (mis. "insyaallah"); lead WARM karena keyword WARM bisa kembali COLD (langkah 3 hanya cek pesan terbaru; default keyword WARM kosong); tanpa fuzzy matching.

### 7d. Dataset uji & eval pertama (6 Des)
- Dataset `eval/smart-reply/` (PR #4): 8 template (T1–T8) dibekukan **sebelum** 100 pesan sintetis ditulis; label = maksud pertanyaan; 20 pesan `none`. SHA-256 dicek di tes. Template didraf ATHENA, disetujui user apa adanya → keterbatasan (pembuat pesan & draf keyword sama) disebut di BAB 4.
- Matcher di-commit **sebelum** eval pertama. Setelah melihat hasil, matcher/keyword/dataset **tidak diubah**.
- Eval pertama (detail di `eval/results/2026-12-06-eval1.txt`): V1 F1 65,1% · Hit@3 53,8% — V2 P 89,7% · R 65,0% · F1 75,4% · Hit@3 67,5% · FP none 1/20. Ekstraksi: pax 97% · paket 100% · prioritas 67% · request khusus 99%.
- `pnpm eval` memakai Vitest (config terpisah), tanpa dependency baru. **Sesi 12 `pnpm eval:llm` WAJIB (RQ3, keputusan 5 Des).**

### 7e. Pesan masuk & Inbox (Sesi 4, 6 Des)
- `processInbound()` di `lib/inbound/processInbound.ts`; logika murni di `lib/inbound/planInbound.ts` (extractFields → mergeFields → classifyLead) + `lib/waba/payload.ts` (`normalizePhone` 08xx/+62 → 62xx, `buildSimulatedPayload` format Meta persis, `parseInboundPayload`). Akses DB lewat interface `InboundStore` (bisa dites tanpa DB). `lib/supabase/admin.ts` (service role, `server-only`).
- `POST /api/simulator/inbound` wajib login; body divalidasi Zod `{no_telp, nama?, teks, tipe: text|audio|image}`; `phone_number_id` diambil dari `wa_accounts` milik user login (RLS) → tidak bisa menyuntik pesan ke akun lain; tanpa `wa_accounts` → 422.
- **Anti-duplikat mengandalkan constraint UNIQUE di DB**: `messages.wa_message_id` (23505 → duplikat, berhenti tanpa update lead) dan `leads (user_id, no_telp)` (23505 → ambil lead yang ada). Pre-check hanya penghemat kerja.
- Pesan disimpan dengan `created_at` = waktu dari payload Meta; `messages.raw` = potongan `value` Meta untuk pesan itu; jenis VN/gambar dibaca dari `raw`.
- Keyword request khusus diambil **hanya dari aturan HOT yang aktif** (aturan dimatikan → kolom tidak terisi otomatis, tidak ada saran HOT). Nama profil WA hanya mengisi nama yang kosong & bukan manual. VN/gambar (walau ada caption) tidak diproses rule engine.
- `WabaClient`: `MockWabaClient` (default). `WABA_MODE=live` → error jelas (CloudApiClient = Should, belum dibuat).
- Inbox membaca Supabase via RLS (lead + 1 pesan terakhir); **Realtime hanya pemicu query ulang**. Badge **Saran HOT** bergaris putus-putus (beda dari HOT sungguhan). Ringkasan "X lead bisa masuk HOT" dipindah ke Sesi 5 (bersama banner Saran HOT).
- **Keterbatasan (terbukti):** tanpa transaksi, 2 pesan dari nomor sama di detik yang sama → `unread_count` bisa kurang 1; lead & pesan tetap tidak dobel. Realtime dites user di browser (6 Des): baris baru muncul tanpa refresh.

### 7f. Chat (Sesi 5, 6 Des)
- **Baca chat:** lead + paket + follow-up pending terdekat (baca saja) + pesan + activities lewat RLS; `POST /api/leads/:id/read` → `unread_count = 0` (saat dibuka & saat ada pesan masuk baru). Inbox & Chat memakai **jam asli** (sebelumnya jam palsu 12 Feb 2026); layar mock tetap memakai `getMockNow()` sampai diganti.
- **Smart Reply:** `GET /api/leads/:id/suggestions` → `matchTemplates` V2, maks 3; muncul **hanya jika pesan terakhir = pesan masuk teks** (belum dibalas); keyword cocok tampil sebagai label di kartu; tap → `fillTemplate` ke kotak ketik, **tidak pernah terkirim otomatis**; tidak ada saran basi. Badge Inbox di bottom nav = jumlah lead dengan unread > 0.
- **Kirim balasan:** `POST /api/messages/send` (Zod) via `lib/messages/sendMessage.ts` (`SendStore`), sesi login + RLS. Jendela **≤ 24 jam** dari `last_inbound_at` (tanpa pesan masuk = di luar) → di luar: 422 `outside_window` + tombol "Buka di WhatsApp" (wa.me membawa draf). Lead `is_simulated` tidak pernah memanggil Meta. Balasan pertama → Baru → Dihubungi (update bersyarat). `usage_count + 1`. WabaClient gagal → 502, pesan tidak disimpan. Status pesan keluar `sent`; centang delivered/read palsu → Sesi 10.
- **Saran HOT & kategori/tahap:** banner Jadikan HOT / Abaikan; ringkasan "X lead bisa masuk HOT" di Inbox (tap = filter). Keputusan dicatat sebagai `category_changed` + `payload.action` (`saran_accepted` / `saran_dismissed` / `manual`) tanpa migration. Ubah kategori manual → `kategori_override = true` + alasan wajib 3–200 huruf; Jadikan HOT tidak menyalakan override; Abaikan menghapus saran + `dismissed = true`. Tahap boleh maju/mundur; Closing/Batal → follow-up dibatalkan trigger. Update bersyarat → 409 `conflict` jika lead berubah duluan.
- **Edit Data Lead (5e):** `PATCH /api/leads/:id`; hanya kolom yang **diubah agen** dikirim; kolom berubah → `field_sources = manual`; **dikosongkan = manual kosong**; Request khusus bisa diedit; kategori dihitung ulang via `classifyLead` (Abaikan tidak di-reset); update bersyarat `updated_at` → 409. `kategori_reason` keputusan agen tidak ditimpa pesan masuk (`classificationPatch`).
- **Perbaikan bug tes browser:** setelah aksi agen berhasil (kirim, edit, ubah kategori/tahap, keputusan saran) layar **langsung memuat ulang**; Realtime hanya cadangan. Tombol terkunci sampai respons + muat ulang selesai (`lib/inFlightGuard.ts`) → mencegah kiriman ganda.
- **Keterbatasan:** override manual belum bisa kembali ke otomatis; lead dibuka lagi dari Batal tidak dapat follow-up baru; `usage_count` bisa kurang 1 bila bersamaan; tanpa transaksi, kegagalan setelah pesan tersimpan tidak membatalkan kiriman; "Catat manual" di luar 24 jam belum dibuat.

### 7g. Hari Ini & follow-up (Sesi 6, 6 Des)
- **Layar Hari Ini** (READ langsung lewat RLS): `follow_ups` status `pending` dengan `due_at` < awal lusa WIB (= sampai akhir hari besok), digabung nama/kategori/tahap/paket lead. Tiga grup sesuai #12: **Terlambat / Hari Ini / Besok**. `GET /api/follow-ups/today` **tidak dibuat** (READ sederhana boleh langsung `supabase-js`, aturan 7).
- **Terlambat = jatuh tempo di hari sebelum hari ini (tanggal WIB), bukan soal jam** — sesuai konsep "daftar pengingat pagi". Zona tetap Asia/Jakarta (UTC+7, tanpa DST). **Badge bottom nav = Terlambat + Hari Ini** (tanpa Besok).
- **Selesai / Lewati:** `PATCH /api/follow-ups/:id` (#14). Selesai → `done` + `completed_at`; Lewati → `skipped`. Update bersyarat `status = pending` → 409 jika sudah berubah. **Final (tanpa undo).**
- **Tambah manual:** `POST /api/leads/:id/follow-ups` (#13), dari Hari Ini (pilih lead dulu) dan dari header Chat. Ditolak: tanggal lampau (toleransi 1 menit), > 365 hari, catatan > 200 huruf, lead Closing/Batal. Tidak ada edit/hapus follow-up.
- **Log `activities`:** tanpa migration; `followup_done` dengan `payload.action` = `done` / `skipped` / `created` (seed lama tanpa `action` = selesai).
- Sistem hanya **mengingatkan**: tidak ada kode follow-up yang memanggil WabaClient (aturan 1). Setelah aksi agen, layar langsung memuat ulang dan badge dihitung ulang; Realtime hanya cadangan.
- **Keterbatasan:** `profiles.timezone` & `profiles.followup_time` belum dibaca (semua WIB, pilihan cepat jam 09:00); follow-up yang `cancelled` oleh trigger tidak bisa dihidupkan lagi.

### 7h. Pipeline (Sesi 7, 7 Des)
- **Papan Pipeline** (READ langsung lewat RLS): 1 query `leads` + `packages(nama)`, dikelompokkan di klien ke 6 kolom **Baru → Dihubungi → Negosiasi → DP → Closing / Batal** dengan jumlah per kolom (`lib/pipeline.ts`: `buildBoard`, `toPipelineCard`, `planDrop`). Kartu: nama (atau nomor), kategori, paket, pax, badge **Saran HOT** (aturan sama dengan Inbox/Chat lewat `isSaranHot`). Urutan: pesan terakhir terbaru di atas.
- **Pindah tahap:** `PATCH /api/leads/:id/stage` (#7, dari Sesi 5d; **tidak ada route baru**). Dua cara: **Seret** (@dnd-kit) dan **Pindah** (`StageSheet`) untuk HP; ketuk kartu = buka Chat.
- **Alur:** kirim → **tunggu respons** → `await reload()`. Tidak optimistic. Selama satu aksi berjalan semua kartu terkunci (`inFlightGuard`). Gagal (409 `conflict`, 422 `no_change`, jaringan) → kartu tetap di kolom lama, pesan server tampil, papan dimuat ulang. Realtime `leads` hanya cadangan.
- **Closing/Batal:** follow-up pending dibatalkan oleh **trigger DB** (tanpa kode tambahan); tidak ada tampilan khusus.
- **Corong penjualan:** kartu di atas papan, dihitung di klien dari lead yang dimuat. `GET /api/stats/funnel` (Should) **tidak dibuat**.
- **Keterbatasan:** tidak ada urut ulang manual dalam kolom; semua lead dimuat sekaligus (tanpa paginasi).

### 7i. Rekap (Sesi 8, 7 Des)
- **Tabel Rekap** (READ langsung lewat RLS, hanya baca): 1 query `leads` + `packages(nama)` dan 1 query `packages` untuk opsi filter. 11 kolom sesuai sheet recap: No (**dihitung saat tampil**, bukan disimpan), Nama, No Telp, Tanggal Masuk, Jenis Paket, Jumlah Pax, Daerah, Sumber, Kategori, Prioritas, Keterangan (`lib/rekap.ts`: `toRekapRow`, `buildRekap`). Terbaru di atas; **Closing/Batal tetap tampil**.
- **Tampilan HP (390px):** tabel geser horizontal, kolom Nama sticky; tap baris → Chat; kolom kosong "—"; badge "otomatis" berupa titik kecil + legenda (dari `field_sources`, hanya sel terisi bersumber `auto`).
- **Filter** (`filterRekap`, digabung AND): Kategori, Tahap, Jenis Paket (+ "Belum ada paket"), Sumber, Tanggal Masuk Dari–Sampai (**hari WIB, inklusif**), cari nama/nomor (`matchesNameOrPhone`, 08… = 62…, dipakai bersama "Tambah follow-up"). Hitungan "N dari M". Dari > Sampai → pesan + hasil kosong.
- **PERUBAHAN DESAIN #24 (keputusan user, 7 Des):** `GET /api/leads/export` **tidak dibuat**. Export CSV dibuat **di browser dari baris hasil filter yang sudah dimuat** (`lib/rekapCsv.ts` → `buildCsv`, fungsi murni + test). Alasan: hasil ekspor persis sama dengan layar, tanpa route tambahan, tanpa dua tempat logika filter yang bisa berbeda; semua READ lewat RLS. 11 kolom sama dengan tabel; BOM UTF-8; nomor telepon dibungkus agar Excel tidak mengubahnya jadi angka ilmiah; sel berawalan `=` `+` `-` `@` diberi pengaman CSV injection (Nama/Keterangan berasal dari chat orang lain).
- **Keterbatasan:** header tabel tidak menempel saat digulir vertikal; semua lead dimuat sekaligus (tanpa paginasi).

### 7j. Lainnya (Sesi 9, 7 Des)
- **Halaman Lainnya** (`/lainnya/[[...slug]]`): kartu **Profil** (baca saja: inisial, nama agen, nama travel, email, badge Akun demo, status WA + nomor, Keluar) lalu menu: Template Smart Reply, Aturan Kategori, Pengaturan follow-up, Jenis Paket, dan **"Simulator (untuk peneliti)"** paling bawah (keputusan user: supaya responden SUS tidak bingung).
- **PERUBAHAN DESAIN #4 (keputusan user, 7 Des):** `POST /api/demo/reset` **tidak dibuat**; tidak ada tombol Reset di aplikasi. Reset dijalankan dari laptop: `pnpm demo:reset` (`scripts/demo-reset.mjs` + `lib/demo/exportLog.ts`). Alur: login akun demo → cek `is_demo` → ekspor `activities` (JSON + CSV, waktu WIB) ke `demo-logs/` dan **verifikasi file** → konfirmasi ketik `RESET` (atau `--yes`) → rpc `reset_demo_data()` dengan sesi akun demo (tanpa service role key). `--export-only` hanya mengekspor. Alasan: responden SUS tidak bisa menghapus data tidak sengaja, dan log sesi tersimpan untuk analisis. Env baru `DEMO_EMAIL`/`DEMO_PASSWORD` hanya di `.env.local` laptop (tidak di Vercel, tidak di repo, tidak dicetak).
- **Seed demo v2** (`20261207000000_demo_seed_25_leads.sql`, diterapkan ATHENA): **25 lead** (6281200000001–025, semua `is_simulated`), **76 pesan**, **77 follow-up** (Terlambat 2 / Hari Ini 7 / Besok 6), 3 template, 6 paket, aturan kategori bawaan, profil fiktif **agen Rayyan Malik, travel Rihlah Nusantara Tour**. Menggantikan seed v1 (8 lead / 20 pesan / 24 follow-up).
- **Tambah lead manual (#5):** `POST /api/leads` (tombol "+ Lead" di Inbox). `no_telp` dinormalkan; duplikat → **409 + `existing_lead`** (sheet menampilkan tombol ke lead lama); kolom yang diisi agen → `field_sources = manual`; trigger follow-up 3/5/7 berjalan. Bentuk Zod kolom lead dipakai bersama dengan `PATCH /api/leads/:id` (`leadFieldsSchema`).
- **Template Smart Reply:** `POST /api/templates`, `PATCH`/`DELETE /api/templates/:id`, `POST /api/templates/test` ("Coba pesan", matcher V2 yang sama dengan Chat). Judul ≤ 80, jawaban ≤ 1000, kata kunci 1–30.
- **Simulator:** layar memakai `POST /api/simulator/inbound` (#3); nomor acak `62812000xxxxx`; contoh pesan siap pakai.
- **Aturan Kategori (#19–20):** `POST /api/category-rules`, `PATCH /api/category-rules/:id`. Tiga aturan: kelengkapan (hanya on/off), kata kunci HOT (request khusus → **saran** HOT), kata kunci WARM. Maks 50 kata kunci × 60 huruf; kata kunci yang kosong setelah normalisasi ditolak. Berlaku untuk pesan masuk & edit berikutnya; kategori lead lama tidak dihitung ulang.
- **Pengaturan follow-up (#21):** `PATCH /api/settings` `{followup_days[], followup_time}`; berlaku untuk **lead baru** (trigger membaca `profiles`). Hari diatur lewat **chip** (× hapus) + satu input angka + "+ Tambah" (revisi dari tes HP: numpad tidak punya koma); validasi 1–10 hari, tiap hari 1–60, urut, tanpa duplikat. Tombol reset berlabel **"Kembalikan ke default (3, 5, 7 · 09:00)"**. Pilihan cepat jam di Tambah follow-up memakai `profiles.followup_time`; label "Besok pagi" → "Besok".
- **Jenis Paket (#22):** `POST /api/packages`, `PATCH /api/packages/:id` (ubah data **atau** `move: up|down`). Nama 2–40 huruf, unik per agen tanpa membedakan huruf besar/kecil (409; constraint UNIQUE DB sebagai pengaman terakhir); alias maks 20 (dipakai `extractFields`). **Tidak ada hapus** (hanya nonaktif): paket nonaktif hilang dari dropdown lead baru dan tidak diisi otomatis oleh ekstraksi (`loadContext` hanya paket aktif), tetapi tetap tampil di lead yang sudah memakainya. Ganti nama ikut ke semua lead (lead menyimpan `package_id`). Menonaktifkan paket aktif terakhir → peringatan di sheet, tanpa dialog.
- **Tanpa log `activities`** untuk template, aturan, pengaturan, dan paket (tabel terikat ke lead; enum tidak diubah, tanpa migration).
- **Keterbatasan:** (1) **▲▼ urutan paket = beberapa UPDATE tanpa transaksi**; bila gagal di tengah, urutan bisa setengah berubah, layar selalu `reload()` sehingga sesuai DB; (2) pengaturan follow-up tidak mengubah follow-up yang sudah terjadwal; (3) `profiles.timezone` belum dibaca (tetap Asia/Jakarta); (4) profil dan nomor WA tidak bisa diubah dari aplikasi; (5) `pnpm demo:reset` hanya jalan di laptop dengan `.env.local` yang memuat kredensial akun demo.

### 7k. PWA & polish (Sesi 10, 11–14 Des)
- **PERUBAHAN DESAIN (bagian 1, keputusan user 7 Des):** PWA **tanpa service worker**. Alasan: saat SUS satu HP dipakai bergantian oleh beberapa responden, jadi tidak boleh ada data lead yang tersimpan di cache HP. Akibatnya **tidak ada mode offline**; aplikasi tetap bisa dipasang ("Add to Home Screen") dan terbuka tanpa address bar.
- **Manifest:** `app/manifest.ts` (fitur bawaan Next 16 → `/manifest.webmanifest`): nama "Umrah Lead CRM", `short_name` "Umrah CRM", `display: standalone`, `start_url: /`, `lang: id`, `theme_color #0f6b4f`. File manifest & ikon dibiarkan publik oleh `proxy.ts` (tanpa login).
- **Ikon:** `public/icon.svg` = kotak hijau `#0f6b4f` + huruf "U" putih (menggantikan logo v0). PNG di `public/icons/`: `icon-192`/`icon-512` (sudut membulat, pojok transparan), `maskable-512` & `apple-touch-icon` 180 (hijau penuh sampai tepi; Android/iOS memotong sendiri). Dibuat dengan alat bawaan macOS, tanpa dependency baru; dicek per piksel tanpa latar putih. `metadata.icons` memuat favicon SVG + PNG dan ikon Apple (sebelumnya menunjuk file yang tidak ada). File sisa v0 di `public/` dihapus.
- **Centang delivered/read palsu (mode mock, desain 3d):** setelah `POST /api/messages/send` menyimpan pesan, `after()` (Next 16) dijadwalkan **hanya jika lead `is_simulated` dan `WABA_MODE=mock`** (`shouldSimulateStatuses`). Respons ke HP tidak menunggu. Alur `lib/messages/simulateStatuses.ts`: jeda 2 dtk → payload Meta `statuses[]` "delivered" (`buildSimulatedStatusPayload`) → `parseInboundPayload` → `processStatuses()`; jeda 3 dtk → "read". Jalur yang sama akan dipakai webhook mode live (#2): cukup memanggil `processStatuses(parsed.statuses, …)`.
- **Aturan status (`planStatusUpdate`, murni):** status **hanya naik** sent → delivered → read (boleh lompat sent → read); `failed` hanya dari `sent` dan final; pesan masuk (`received`) tidak pernah diubah. `processStatuses` (lewat interface `StatusStore`) memakai **update bersyarat `status = <lama>`**; 0 baris berubah → baca ulang & rencana ulang (maks 3), sehingga update yang datang bersamaan tidak bisa menurunkan status. Error satu status tidak menghentikan yang lain.
- **Sesi & keamanan:** `after()` memakai **client Supabase sesi agen yang dibuat di awal request** (RLS), bukan service role. Next 16 mengizinkan membaca cookie di dalam `after()` pada Route Handler; menulis cookie setelah respons tidak mungkin, tetapi `setAll` di `lib/supabase/server.ts` sudah aman (try/catch) dan sesi sudah disegarkan `getClaims()` sebelum respons.
- **Layar Chat:** Realtime UPDATE `messages` memuat ulang centang; cadangan: satu kali muat ulang 8 dtk setelah kirim jika respons berisi `simulated_status: true`. Perubahan status **tidak dicatat di `activities`** (bukan aksi agen).
- **Bukti di Vercel (14 Des, deploy `78317f4`, `sin1`):** 3 balasan dari akun demo → ketiganya `read` di DB; log `status simulasi … updated → updated` 3×, selesai ±5,4–5,7 dtk setelah pesan tersimpan; 0 log error/warning. Di HP centang berubah sendiri tanpa refresh.
- **Functional testing:** `docs/functional-testing.md` — 97 kasus di 16 modul (AUTH, IN, CHAT, SR, KAT, DATA, LEAD, FU, PIPE, REKAP, TPL, RULE, SET, PKG, PWA, DEMO), **44 P1 wajib dites** + 53 P2, ID unik `MODUL-NN` yang tidak pernah dipakai ulang, ringkasan per modul, dan **jejak Aturan 1–10 → ID kasus** (A6 & A10 dibuktikan lewat unit test / dokumen, bukan black-box).
- **Keterbatasan:** (1) tanpa mode offline; (2) status palsu selalu berakhir "dibaca" (simulasi tampilan, bukan perilaku calon jamaah); (3) jika function Vercel berhenti sebelum `after()` selesai, pesan tetap tersimpan tetapi centang tertinggal di ✓ (tanpa percobaan ulang); (4) lead asli di mode mock tetap berhenti di ✓ (status palsu hanya untuk lead simulasi).

### 7l. Evaluasi LLM V3 — `pnpm eval:llm` (keputusan 14 Des, dikerjakan Sesi 12)
- **Keputusan user (14 Des):** V3 memakai **Gemini API tier gratis**, bukan Claude API. **RQ3 tidak berubah:** membandingkan matcher rule-based V1 (exact) dan V2 (suffix stripping) dengan LLM V3 pada **set uji dummy yang sama** (`eval/smart-reply/`, dibekukan, cek SHA-256), metrik P/R/F1 top-1 · Hit@3 · FP pada "none" (fungsi metrik yang sama dengan `pnpm eval`) + latensi + biaya.
- **Skrip offline di laptop**, tidak masuk aplikasi dan tidak di Vercel. Kunci `GEMINI_API_KEY` hanya di `.env.local` (tidak di-commit, tidak dicetak).
- **Model:** model **stabil** (bukan preview/eksperimental) yang tersedia di tier gratis; **model ID persis dan tanggal akses dicatat** di output & BAB 4. Dipilih saat Sesi 12 setelah membaca dokumentasi resmi Gemini API.
- **Pengaturan:** **temperature 0**, **zero-shot** (tanpa contoh). **Prompt identik** untuk semua pesan (daftar template + pesan → jawab maks 3 template atau "none"), **disimpan sebagai file di `eval/`** dan ikut di-commit supaya bisa diaudit/diulang.
- **Privasi:** hanya **data dummy** yang dikirim, karena data di tier gratis dapat dipakai Google untuk perbaikan produk (aturan 5).
- **Biaya:** dilaporkan dua angka: **biaya aktual $0** (tier gratis) dan **estimasi biaya** = jumlah token input/output (dari metadata respons API) × harga tier berbayar model yang sama; sumber & tanggal harga dicatat.
- **Latensi:** diukur per panggilan (request → respons). **Waktu tunggu karena rate limit** (jeda antar-request, antre, coba ulang setelah 429) **tidak dihitung** sebagai latensi.
- **Implementasi (rencana):** utamakan **`fetch` REST tanpa dependency baru**; parsing jawaban LLM sebagai fungsi murni + unit test (aturan 6); hasil dibandingkan berdampingan dengan V1/V2 dalam satu tabel.
