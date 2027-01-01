# JagaSaku

Aplikasi pengatur keuangan harian bergaya **Neo-Brutalist** yang dirancang khusus untuk mahasiswa dan anak kos di Indonesia. Kelola uang kiriman bulanan sesuai tanggal masuk masing-masing, pantau batas aman belanja harian, atur tagihan rutin, patungan bersama teman, target celengan, kalender kos, hingga ekspor laporan PDF/CSV langsung dari browser.

---

## Fitur Utama

- **Siklus Kiriman Kustom**: Menghitung sisa saldo dan batas aman harian berdasarkan tanggal masuk uang bulanan (1–31), bukan terpaku pada tanggal 1 kalender.
- **Panduan Langkah Awal Interaktif**: Checklist 3 langkah (`Atur Kiriman`, `Isi Pemasukan`, `Catat Keluar`) dengan penanda progres otomatis agar pengguna baru mudah memulai.
- **Tiga Pos Anggaran (Wajib, Fleksibel, Darurat)**: Pembagian jatah otomatis menggunakan kalkulator Rupiah maupun persentase langsung.
- **Mode Survival & Peringatan Ambang**: Menandai otomatis saat sisa saldo menipis, serta membedakan kondisi darurat kritis (merah) dari pengaturan ambang yang terlalu tinggi (kuning/amber) dengan tombol perbaikan langsung.
- **Catat Pemasukan & Pengeluaran**: Dilengkapi simulasi sisa saldo dan batas harian secara langsung sebelum transaksi disimpan.
- **Tagihan Rutin**: Mendukung siklus tanggal tetap bulanan dan per 30 hari lengkap dengan indikator jatuh tempo.
- **Patungan (Split Bill)**: Menghitung pembagian tagihan secara merata dan melacak status lunas masing-masing teman.
- **Celengan Target**: Saldo tabungan target dipisahkan dari saldo aktif siklus agar hitungan batas harian tetap akurat.
- **Kalender Kos**: Menampilkan transaksi, tagihan jatuh tempo, hari libur nasional, dan agenda pribadi dalam satu tampilan.
- **Laporan PDF & CSV**: Unduh ringkasan keuangan ke format PDF (dibuat di sisi klien) atau CSV yang rapi dibuka di Excel/Google Sheets.
- **Responsif & Ringan**: Nyaman di layar HP, tablet, laptop, maupun desktop dengan animasi CSS ringan, *code splitting*, dan cache offline Firestore.

---

## Alur Singkat Pemakaian

1. **Masuk / Daftar**: Login dengan akun **Google** atau **Email & Kata Sandi** (wajib verifikasi email sebelum masuk).
2. **Atur Kiriman**: Tentukan nominal uang bulanan, tanggal masuk kiriman, ambang pengingat uang tipis, dan pembagian 3 pos anggaran.
3. **Catat Rutin**: Tambahkan uang tambahan lewat **Isi Pemasukan** dan pengeluaran harian lewat **Catat Keluar** untuk memantau sisa saldo dan batas belanja harian secara otomatis.

---

## Teknologi

- **Frontend**: React 19, TypeScript, Vite, React Router v7
- **Styling**: Tailwind CSS v4 (desain Neo-Brutalist, responsif, animasi CSS ringan)
- **Autentikasi & Database**: Firebase Authentication (Google & Email/Password) + Cloud Firestore (dengan cache offline multi-tab)
- **Laporan & Ikon**: jsPDF (pembuatan PDF di browser) & Lucide React

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js** versi 18 ke atas.

```bash
npm install
npm run dev
```

Aplikasi berjalan secara default di `http://localhost:3000`.

Pemeriksaan tipe dan build produksi:

```bash
npm run lint
npm run build
```

---

## Deploy ke Vercel

Repositori ini sudah dilengkapi file [`vercel.json`](./vercel.json) (aturan *rewrite* SPA) agar navigasi langsung atau refresh halaman seperti `/dashboard` dan `/pengaturan` tidak menghasilkan error 404.

Pengaturan build di Vercel:

| Pengaturan | Nilai |
| --- | --- |
| Framework Preset | `Vite` |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

### Konfigurasi Wajib di Firebase Console

Setelah deploy ke Vercel, lakukan langkah berikut pada proyek Firebase Anda:

1. **Authentication → Sign-in method**: Aktifkan **Google** (isi *Project support email*) dan **Email/Password**.
2. **Authentication → Settings → Authorized domains**: Tambahkan domain Vercel Anda (contoh: `nama-proyek.vercel.app`) agar login Google dan tautan email berfungsi.
3. **Authentication → Templates**: Sesuaikan nama pengirim dan teks email untuk *Email address verification* dan *Password reset* (opsional: gunakan SMTP sendiri bila ingin domain pengirim kustom).
4. **Firestore Database → Rules**: Pastikan aturan [`firestore.rules`](./firestore.rules) sudah terpasang agar setiap pengguna hanya dapat mengakses data miliknya sendiri.
5. **Google Cloud Console (Disarankan)**: Batasi *HTTP referrers* pada Web API Key agar hanya mengizinkan domain produksi Anda.

---

## Keamanan & Privasi

- File `.env*`, `.aistudio/`, dan `.firebase/` sudah dikecualikan melalui `.gitignore`.
- File `firebase-applet-config.json` berisi konfigurasi **publik** klien Firebase web (bukan rahasia server). Keamanan data dijaga sepenuhnya oleh **Firebase Authentication** (termasuk verifikasi email) dan aturan **`firestore.rules`** yang memisahkan data antar akun.
- Untuk detail lengkap mengenai model keamanan dan pelaporan kerentanan, baca [`SECURITY.md`](./SECURITY.md).

---

## Dokumentasi Lainnya

- [`KONSEP_DAN_PENGEMBANGAN.md`](./KONSEP_DAN_PENGEMBANGAN.md) — Konsep produk, filosofi desain, dan arsitektur aplikasi.
- [`SECURITY.md`](./SECURITY.md) — Kebijakan keamanan, isolasi data, dan daftar periksa produksi.
