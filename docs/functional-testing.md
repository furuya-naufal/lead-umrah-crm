# Functional Testing — Umrah Lead CRM

Checklist pengujian fungsional (black-box) untuk prototype skripsi. Setiap kasus punya **ID unik** yang dirujuk di BAB 4.
Hasil yang diharapkan ditulis berdasarkan desain (`docs/system-design.md`) dan perilaku kode yang sudah dibangun (Sesi 1–10).

> **Status dokumen:** 10c-1 (AUTH, IN, CHAT, SR, KAT, DATA, LEAD). Modul FU, PIPE, REKAP, TPL, RULE, SET, PKG, PWA, DEMO menyusul di 10c-2.

---

## 1. Lingkungan uji

| Item | Isi |
|---|---|
| URL | https://lead-umrah-crm.vercel.app |
| Versi yang diuji (commit) | `________` (isi dari Vercel → Deployments, baris Production) |
| Tanggal uji | `__ Des 2026` |
| Penguji | `________` |
| Perangkat utama | HP Android/iPhone, browser bawaan, lebar layar ±390px |
| Perangkat kedua | Laptop (Chrome), untuk Simulator dan kasus yang butuh 2 layar |
| Akun | Akun demo `demo@umrahcrm.test` (password tidak ditulis di dokumen ini) |
| Mode WhatsApp | `WABA_MODE=mock` (semua data DUMMY, tidak ada pesan ke WhatsApp sungguhan) |

**Sebelum mulai (wajib):**
1. Di laptop: `pnpm demo:reset` → data kembali ke seed v2 (25 lead, 3 template, 6 Jenis Paket). Log aktivitas sesi sebelumnya otomatis diekspor ke `demo-logs/`.
2. Login akun demo di HP dan di laptop.
3. Nomor uji: pakai tombol **"Buat nomor dummy baru"** di Simulator (nomor `62812000xxxxx`). Catat nomor yang dipakai di kolom Catatan.

## 2. Cara membaca tabel

- **ID** `MODUL-NN`. ID **tidak pernah dipakai ulang atau dinomori ulang**. Kasus yang tidak dipakai lagi ditandai *dibatalkan* (tidak dihapus), supaya rujukan di skripsi tetap benar.
- **P** = prioritas. **P1 = wajib dites** (fitur inti & aturan yang tidak boleh dilanggar). **P2** = dites jika waktu cukup.
- **Rujukan**: `A1`–`A10` = Aturan 1–10 di CLAUDE.md; `#n` = endpoint di `system-design.md` bagian 4; `S5c` = sesi pembangunan.
- **Hasil**: isi `Lulus` / `Gagal`. Jika Gagal, tulis apa yang terjadi di Catatan (lebih baik dengan tangkapan layar).
- "Simulator" = **Lainnya → Simulator (untuk peneliti)**. "Kirim simulasi" = isi form lalu tekan **"Kirim sebagai pesan masuk"**.

---

## 3. Kasus uji

### AUTH — Login & proteksi halaman

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| AUTH-01 | P1 | Login berhasil | Belum login | Buka URL → isi email & password akun demo → Masuk | Masuk ke Inbox; bottom nav tampil (Inbox, Hari Ini, Pipeline, Rekap, Lainnya) | S2 | | |
| AUTH-02 | P1 | Password salah | Belum login | Isi email demo + password salah → Masuk | Pesan "Email atau password salah."; tetap di halaman login | S2 | | |
| AUTH-03 | P1 | Halaman dilindungi + kembali ke tujuan | Jendela private (belum login) | Buka `/pipeline` → login | Diarahkan ke `/login`; setelah login langsung ke Pipeline (bukan Inbox) | S2, A8 | | |
| AUTH-04 | P2 | API tanpa login | Jendela private | Buka `/api/leads/00000000-0000-0000-0000-000000000000/suggestions` | Respons JSON 401 `unauthorized` ("Harus login"); tidak ada data | S2, A8 | | |
| AUTH-05 | P2 | Tujuan login ke situs luar ditolak | Jendela private | Buka `/login?next=https://example.com` → login | Masuk ke Inbox aplikasi; **tidak** pindah ke example.com | S2 | | |
| AUTH-06 | P1 | Keluar | Sudah login | Lainnya → Keluar → tekan tombol Back browser | Kembali ke halaman login; Back tidak menampilkan data lead (diarahkan ke login lagi) | S2, S9a | | |

### IN — Pesan masuk (Simulator) & Inbox

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| IN-01 | P1 | Pesan teks dari nomor baru → lead baru | Login | Simulator: "Buat nomor dummy baru", Nama kosong, Jenis pesan Teks, contoh **"Tanya harga"** → Kirim simulasi → buka Inbox | Simulator: "Pesan masuk. Lead baru dibuat." Inbox: lead baru paling atas, nama "Nama belum diketahui", cuplikan pesan, penanda belum dibaca. Kategori **COLD** (Jenis Paket Reguler terisi; Nama & Jumlah Pax belum) | #3, S4, A4 | | |
| IN-02 | P1 | Inbox update tanpa refresh (Realtime) | Inbox terbuka di HP; Simulator di laptop | Dari laptop kirim simulasi ke nomor baru | Dalam beberapa detik lead baru muncul di Inbox HP **tanpa refresh** | S4 | | |
| IN-03 | P1 | Data lengkap → WARM otomatis | Login | Simulator: nomor baru, Nama **"Bu Rina (dummy)"**, contoh **"Paket + pax"** → Kirim simulasi → buka chat lead itu | Kategori **WARM**; Data Lead: Nama Bu Rina (dummy), Jenis Paket **Plus Turkey**, Jumlah Pax **4**, Prioritas Jadwal; kolom bertanda OTOMATIS | S3, S4, A2 | | Nomor ini dipakai lagi di KAT-02 |
| IN-04 | P2 | Voice note | Login | Simulator: nomor baru, Jenis pesan Voice note → Kirim simulasi | Inbox: cuplikan "🎤 Pesan suara". Chat: bubble pesan suara (visual). Kategori tidak berubah karena VN (tidak diproses rule engine) | S4, S5a | | |
| IN-05 | P2 | Gambar dengan keterangan | Login | Simulator: Jenis pesan Gambar, keterangan "brosur paket" → Kirim simulasi | Inbox: cuplikan "[Gambar] brosur paket"; Chat: label [Gambar] | S4 | | |
| IN-06 | P2 | Pesan kedua dari nomor yang sama | Nomor IN-01 | Simulator: pakai nomor IN-01 lagi, contoh "Tanya jadwal" → Kirim simulasi | "Pesan masuk ke lead yang sudah ada."; Inbox tetap **1 baris** untuk nomor itu (tidak ada lead ganda) | S4 | | |
| IN-07 | P1 | Penanda belum dibaca | Ada lead dengan pesan belum dibaca | Lihat badge Inbox di bottom nav → buka chat lead itu → kembali ke Inbox | Badge di bottom nav = jumlah **lead** yang belum dibaca; setelah chat dibuka, penanda lead itu hilang dan badge berkurang 1 | S5a, S5b | | |
| IN-08 | P2 | Filter Inbox | Data seed | Tap filter **HOT**, **WARM**, **COLD**, **Belum dibalas**, lalu **Semua** | Setiap filter hanya menampilkan lead sesuai; filter kosong → "Tidak ada chat di filter ini" | S4 | | |
| IN-09 | P2 | Ringkasan "X lead bisa masuk HOT" | Ada lead dengan Saran HOT (mis. setelah KAT-02) | Di Inbox tap banner "… lead bisa masuk HOT" → tap lagi | Tap 1: hanya lead dengan badge **Saran HOT**. Tap 2: kembali ke semua chat | S5d | | |

### CHAT — Detail chat & kirim balasan

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| CHAT-01 | P1 | Buka chat | Lead IN-01 | Tap lead di Inbox | Riwayat pesan urut waktu; header: nama/nomor, kategori, tahap **Baru**; panel Data Lead; tab Aktivitas | S5a | | |
| CHAT-02 | P1 | Kirim balasan dalam 24 jam | Lead IN-01 (pesan masuk < 24 jam) | Ketik "Waalaikumsalam, baik kak" → Kirim | Bubble keluar langsung tampil tanpa refresh; kotak ketik kosong; tombol terkunci selama "Mengirim…" | #11, S5c | | |
| CHAT-03 | P1 | Centang terkirim → sampai → dibaca | Setelah CHAT-02 | Perhatikan centang bubble ±10 detik tanpa menyentuh layar | ✓ (Terkirim) → ✓✓ abu-abu (Diterima) ±2 dtk → ✓✓ berwarna (Dibaca) ±5 dtk; **tanpa refresh** | S10b, A4 | | |
| CHAT-04 | P1 | Balasan pertama → Baru → Dihubungi | Lead tahap Baru (IN-01 sebelum CHAT-02) | Setelah CHAT-02, lihat header & tab Aktivitas | Tahap otomatis **Dihubungi**; Aktivitas mencatat pesan terkirim & perubahan tahap | S5c | | |
| CHAT-05 | P1 | Di luar jendela 24 jam | Lead seed yang pesan masuk terakhirnya > 24 jam lalu | Buka chat lead itu | Muncul "Sudah lewat 24 jam sejak pesan terakhir calon jamaah…" + tombol **Buka di WhatsApp** (membuka wa.me ke nomor lead dengan teks draf); tombol Kirim tidak dipakai; tidak ada pesan tersimpan | S5c | | |
| CHAT-06 | P1 | Sistem tidak pernah membalas sendiri | Login | Kirim simulasi ke nomor baru → buka chat → tunggu 2 menit tanpa menekan Kirim | Tidak ada bubble keluar baru; lead tetap berstatus "Belum dibalas" di Inbox | **A1** | | |
| CHAT-07 | P2 | Tap Kirim dua kali cepat | Lead dalam 24 jam | Ketik pesan → tap Kirim 2× sangat cepat | Hanya **1** pesan terkirim | S5 (perbaikan bug) | | |
| CHAT-08 | P2 | Ubah tahap dari header | Lead mana pun | Header → Ubah tahap → pilih **Negosiasi** | Tahap tersimpan & tampil; Aktivitas mencatat perubahan; pilih tahap yang sama tidak menyimpan apa-apa | #8, S5d | | |
| CHAT-09 | P2 | Tautan chat tidak valid | Login | Buka `/chat/00000000-0000-0000-0000-000000000000` | "Calon jamaah tidak ditemukan" + tombol kembali ke Inbox | S5a, A8 | | |
| CHAT-10 | P2 | Pesan masuk saat chat terbuka | Chat lead IN-01 terbuka di HP | Dari laptop kirim simulasi ke nomor IN-01 | Bubble masuk muncul di HP tanpa refresh | S5a | | |

### SR — Smart Reply (Saran Balasan)

Template seed: **Harga paket** (harga, biaya, berapa, brp) · **Jadwal keberangkatan** (jadwal, kapan, berangkat kapan) · **Kota keberangkatan** (berangkat dari, dari kota, keberangkatan).

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| SR-01 | P1 | Saran muncul sesuai keyword | Login | Kirim simulasi ke nomor baru: contoh "Tanya harga" → buka chat | Kartu **Saran Balasan** tampil dengan template **Harga paket**; keyword yang cocok (mis. "berapa", "biaya") tampil sebagai label | #10, S5b | | |
| SR-02 | P1 | Tap saran tidak mengirim | Setelah SR-01 | Tap kartu Harga paket → tunggu 10 detik | Teks masuk ke kotak ketik + keterangan "Dari Saran Balasan. Periksa dulu sebelum dikirim."; **tidak ada bubble keluar** sampai Kirim ditekan | **A1**, S5b | | |
| SR-03 | P1 | Edit saran lalu kirim | Setelah SR-02 | Ubah sebagian teks → Kirim | Yang terkirim adalah teks **hasil edit**; kartu Saran Balasan hilang (pesan terakhir sekarang balasan agen) | S5b, S5c | | |
| SR-04 | P2 | Maksimal 3 saran | Login | Kirim simulasi: "Berapa biaya, kapan jadwalnya, dan berangkat dari kota mana?" | Tampil **3** saran (ketiga template), tidak lebih | S3c, S5b | | |
| SR-05 | P2 | Tanpa keyword → tanpa saran | Login | Kirim simulasi: "Terima kasih infonya kak" | Kartu Saran Balasan tidak tampil | S5b | | |
| SR-06 | P2 | Pesan terakhir VN → tanpa saran | Login | Kirim simulasi Voice note ke nomor SR-05 | Kartu Saran Balasan tidak tampil | S5b | | |
| SR-07 | P2 | Template nonaktif tidak disarankan | TPL: matikan "Harga paket" (Lainnya → Template) | Kirim simulasi "Tanya harga" ke nomor baru | Template Harga paket **tidak** muncul. Setelah tes, nyalakan lagi | S9b | | |

### KAT — Kategori & Saran HOT

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| KAT-01 | P1 | COLD → WARM otomatis dari pesan | Lead IN-01 (COLD, Jenis Paket Reguler) | Simulator: nomor IN-01, Nama "Pak Budi (dummy)", teks "Kami berangkat 2 orang kak" → Kirim simulasi → buka chat | Kategori berubah **COLD → WARM**; alasan menyebut Nama, Jenis Paket, Jumlah Pax lengkap | S3b, S4, **A2** | | |
| KAT-02 | P1 | Saran HOT muncul, kategori tetap WARM | Lead IN-03 (WARM) | Simulator: nomor IN-03, contoh **"Request khusus"** → Kirim simulasi → buka Inbox lalu chat | Inbox: badge **Saran HOT**. Chat: banner "Sistem menemukan tanda calon jamaah serius." dengan alasan (request khusus); tombol **Jadikan HOT / Abaikan**. Kategori **masih WARM** (tidak pernah otomatis HOT) | **A2**, S5d | | |
| KAT-03 | P1 | Jadikan HOT | Setelah KAT-02 | Tap **Jadikan HOT** | Kategori **HOT**; banner & badge Saran HOT hilang; Aktivitas mencatat "saran diterima" | **A2**, #7, S5d | | |
| KAT-04 | P1 | Abaikan saran | Lead WARM lain dengan Saran HOT (ulangi IN-03 + KAT-02 dengan nomor baru) | Tap **Abaikan** | Banner & badge hilang; kategori tetap **WARM**; Aktivitas mencatat "saran diabaikan" | **A2**, S5d | | |
| KAT-05 | P2 | Saran muncul lagi bila ada request khusus baru | Setelah KAT-04 | Kirim simulasi ke nomor itu: "Kak, ada lansia juga, minta hotel dekat masjid" | Saran HOT muncul lagi | S3b | | |
| KAT-06 | P1 | Ubah kategori manual dengan alasan | Lead WARM mana pun | Header → Ubah kategori → pilih **COLD** → isi alasan "Sudah telepon, belum tertarik" → simpan → lalu kirim simulasi "paket plus dubai 3 orang" ke nomor itu | Simpan hanya bisa jika alasan diisi (min. 3 huruf). Kategori COLD + alasan agen tampil. Pesan berikutnya **tidak** mengubah kategori (override manual) | #7, S5d, A3 | | |

### DATA — Edit Data Lead

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| DATA-01 | P1 | Ubah data lead | Lead IN-03 | Chat → **Ubah data lead** → Jumlah Pax 4 → **3** → Simpan data | Tersimpan tanpa refresh; Jumlah Pax 3 **tanpa** tanda OTOMATIS (jadi manual); Aktivitas mencatat perubahan | #6, S5e | | |
| DATA-02 | P1 | Input manual tidak ditimpa sistem | Setelah DATA-01 | Simulator: nomor IN-03, teks "Jadi berangkat 5 orang kak" | Jumlah Pax **tetap 3** | **A3**, S5e | | |
| DATA-03 | P2 | Mengosongkan kolom → WARM turun ke COLD | Lead WARM yang bukan override manual | Ubah data lead → kosongkan Jumlah Pax → Simpan → kirim simulasi "4 orang" ke nomor itu | Kategori turun otomatis ke **COLD**; pesan berikutnya tidak mengisi Jumlah Pax lagi (kosong manual) | **A2**, **A3**, S5e | | |
| DATA-04 | P2 | Validasi Jumlah Pax | Lead mana pun | Ubah data lead → Jumlah Pax **0** atau **100** → Simpan | Ditolak (batas 1–99); data lama tidak berubah | S5e | | |
| DATA-05 | P2 | Dropdown Jenis Paket | Lead mana pun | Ubah data lead → buka Jenis Paket | Hanya paket **aktif** (urut seperti di Jenis Paket); pilih paket → tersimpan dengan nama paket | S5e, S9i | | |

### LEAD — Tambah lead manual & tanpa hapus

| ID | P | Skenario | Prasyarat | Langkah | Hasil yang diharapkan | Rujukan | Hasil | Catatan |
|---|---|---|---|---|---|---|---|---|
| LEAD-01 | P1 | Tambah lead manual | Login | Inbox → **+ Lead** → Nomor "0812 9900 0001", Nama "Ibu Sari (dummy)" → Simpan lead | Chat lead baru terbuka; nomor tersimpan sebagai **62812…**; karena belum ada pesan masuk → tombol **Buka di WhatsApp** | #5, S9c | | |
| LEAD-02 | P1 | Nomor duplikat ditolak | Setelah LEAD-01 | + Lead → nomor "6281299000001" → Simpan lead | "Nomor ini sudah terdaftar." + tombol **Buka lead lama** (membuka lead LEAD-01); tidak ada lead ganda | #5, S9c | | |
| LEAD-03 | P2 | Nomor tidak valid | Login | + Lead → nomor "123" → Simpan lead | Pesan "Nomor tidak valid. Contoh: 0812 3456 7890 atau 62812…"; tidak tersimpan | S9c | | |
| LEAD-04 | P2 | Lead manual lengkap → WARM + follow-up 3/5/7 | Login | + Lead → nomor baru, Nama, Jenis Paket, Jumlah Pax 2 → Simpan lead | Kategori **WARM**; kolom yang diisi tanpa tanda OTOMATIS; header Chat menampilkan follow-up terdekat: tanggal 3 hari lagi jam 09:00 · "Hari ke-3" | S9c, A2, A3 | | |
| LEAD-05 | P1 | Tidak ada hapus lead | Login | Cari tombol hapus lead di Chat, Pipeline, dan Rekap | **Tidak ada** tombol hapus; lead dihentikan lewat tahap **Batal** | **A9** | | |

---

## 4. Ringkasan hasil

*(Isi setelah pengujian selesai. Baris modul 10c-2 ditambahkan menyusul.)*

| Modul | Jumlah kasus | P1 | P2 | Lulus | Gagal | Tidak dites |
|---|---|---|---|---|---|---|
| AUTH | 6 | 4 | 2 | | | |
| IN | 9 | 4 | 5 | | | |
| CHAT | 10 | 6 | 4 | | | |
| SR | 7 | 3 | 4 | | | |
| KAT | 6 | 5 | 1 | | | |
| DATA | 5 | 2 | 3 | | | |
| LEAD | 5 | 3 | 2 | | | |
| **Subtotal 10c-1** | **48** | **27** | **21** | | | |

**Kasus gagal & tindak lanjut:**

| ID | Apa yang terjadi | Penyebab | Tindak lanjut / commit perbaikan | Dites ulang |
|---|---|---|---|---|
| | | | | |

### Jejak aturan → kasus uji

Setiap aturan yang tidak boleh dilanggar (CLAUDE.md) dibuktikan oleh kasus berikut. Kolom "Unit test" menunjuk bukti otomatis di `pnpm test`.

| Aturan | Isi singkat | Kasus uji (functional) | Unit test pendukung |
|---|---|---|---|
| A1 | Sistem tidak pernah mengirim pesan sendiri | CHAT-06, SR-02 | `smart-reply-strip` hanya mengisi kotak ketik; `sendMessage.test.ts` |
| A2 | COLD ↔ WARM otomatis; WARM → HOT selalu manual | IN-03, KAT-01, KAT-02, KAT-03, KAT-04, DATA-03 | `classifyLead.test.ts` (tidak pernah otomatis HOT) |
| A3 | Input manual tidak ditimpa ekstraksi | DATA-01, DATA-02, DATA-03, KAT-06 | `mergeFields.test.ts`, `planLeadEdit.test.ts` |
| A4 | Mode mock, format payload Meta sama, lead simulasi tidak memanggil Meta | IN-01, CHAT-03 | `payload.test.ts`, `sendMessage.test.ts` (lead simulasi tidak menyentuh WabaClient), `simulateStatuses.test.ts` |
| A5 | Semua data DUMMY | *menyusul 10c-2 (DEMO)* | `eval/` SHA-256 dataset dummy |
| A6 | Logika inti = fungsi murni + unit test | — (dibuktikan oleh `pnpm test`, bukan functional) | seluruh `lib/**/*.test.ts` |
| A7 | Semua WRITE lewat Route Handler | AUTH-04 *(+ menyusul 10c-2)* | — |
| A8 | RLS aktif, service role hanya di server | AUTH-03, AUTH-04, CHAT-09 | — |
| A9 | Tidak ada hapus lead (pakai Batal) | LEAD-05 *(+ PIPE menyusul 10c-2)* | — |
| A10 | Tidak ada fitur di luar desain tanpa persetujuan | — (ditinjau lewat dokumen desain) | — |
