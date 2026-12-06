# Dataset uji Smart Reply + ekstraksi (DIBEKUKAN 6 Des 2026)

**Semua data di folder ini DUMMY/SINTETIS** (ditulis ATHENA). Tidak ada data pelanggan asli.

## File
| File | Isi | SHA-256 |
|---|---|---|
| `templates.json` | 8 template (T1–T8): keyword + jawaban | `f959a5c720608eb65b1d8760f9d8e760dad5411a7ac6e49bc83285976fe17be1` |
| `messages.json` | 100 pesan calon jamaah + label | `962632d8ecb6969b0f51a9a4bc7f878b439ba316fad902fb3186189d3d3b8e47` |

## Aturan pembekuan
- **Jangan ubah file ini setelah `matchTemplates` mulai dikoding.** Tes `pnpm eval` sebaiknya memeriksa SHA-256 di atas dan gagal kalau berbeda.
- Kalau ada label yang salah: catat sebagai temuan di BAB 4, **jangan** diperbaiki diam-diam. Perubahan hanya lewat versi baru (`version` naik) + alasan tertulis.

## Cara dibuat (untuk BAB 3/4)
1. Template + keyword didraf ATHENA, disetujui user (agen) apa adanya — dibekukan **lebih dulu**.
2. Setelah itu 100 pesan ditulis dengan gaya chat calon jamaah (singkatan, typo, akhiran -nya), sebagian sengaja **tanpa keyword** template.
3. Label `expected_template` = **maksud pertanyaan** (bukan karena ada keyword). `"none"` = tidak ada template yang cocok (mis. DP, dokumen, salam, konfirmasi).
4. Keterbatasan: data sintetis; pembuat pesan dan draf keyword sama (ATHENA) → disebut jujur di BAB 4/5.

## Distribusi
T1 Harga 14 · T2 Jadwal 12 · T3 Kota 10 · T4 Hotel 10 · T5 Fasilitas 8 · T6 Maskapai 8 · T7 Durasi 9 · T8 Itinerary 9 · none 20 = **100**

## Field per pesan
- `expected_template`: `"T1"`…`"T8"` atau `"none"`.
- `also_acceptable`: template lain yang juga masuk akal (pesan dengan 2 maksud). Dipakai hanya untuk **Hit@3**; top-1 tetap dibandingkan dengan `expected_template`.
- `expected_fields`: label ekstraksi versi manusia — `jumlah_pax` (angka/null), `jenis_paket` (nama paket/null), `prioritas` (Harga/Jadwal/Fasilitas), `request_khusus` (keyword HOT yang muncul secara makna).

## Metrik (usulan, sesuai docs/system-design.md 5f)
- **Top-1:** prediksi = template skor tertinggi, atau `none` jika tidak ada skor ≥ 1.
  Precision = benar / jumlah prediksi bukan-none · Recall = benar / jumlah label bukan-none · F1.
- **Hit@3:** untuk label bukan-none, benar jika `expected_template` atau salah satu `also_acceptable` ada di 3 saran teratas.
- **False positive pada `none`:** berapa pesan `none` yang tetap diberi saran.
- **Ablation:** V1 exact (tanpa suffix stripping) vs V2 (+ suffix stripping). V3 LLM di `pnpm eval:llm`.
- **Ekstraksi:** akurasi per kolom terhadap `expected_fields`.
