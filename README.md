# JagaSaku

Aplikasi pengatur keuangan harian bergaya Neo-Brutalist yang dirancang khusus untuk mahasiswa dan anak kos di Indonesia. Kelola uang kiriman bulanan sesuai tanggal masuk masing-masing, pantau batas belanja harian, atur tagihan rutin, patungan bersama teman, target celengan, kalender kos, dan ekspor laporan PDF/CSV.

## Fitur Utama

- **Siklus Kiriman Kustom**: Hitung sisa saldo dan batas aman harian berdasarkan tanggal masuk uang bulanan (1–31), bukan hanya tanggal 1 kalender.
- **Tiga Pos Anggaran (Wajib, Fleksibel, Darurat)**: Bagi otomatis lewat kalkulator Rupiah maupun persentase langsung.
- **Mode Survival & Peringatan Ambang**: Menandai otomatis ketika sisa saldo menyentuh ambang tipis, serta membedakan kondisi darurat kritis (merah) dari pengaturan ambang yang terlalu tinggi (kuning/amber).
- **Catat Pemasukan & Pengeluaran**: Lengkap dengan simulasi sisa saldo dan batas harian secara langsung sebelum menyimpan.
- **Tagihan Rutin**: Mendukung siklus tanggal tetap bulanan dan per 30 hari dengan penanda jatuh tempo.
- **Patungan (Split Bill)**: Hitung pembagian tagihan merata dan tandai status lunas tiap teman.
- **Celengan Target**: Pisahkan tabungan target dari saldo aktif siklus agar hitungan harian tetap akurat.
- **Kalender Kos**: Pantau transaksi, tagihan jatuh tempo, hari libur nasional, dan agenda pribadi dalam satu tampilan.
- **Laporan PDF & CSV**: Unduh ringkasan keuangan ke format PDF (dibuat langsung di browser) atau CSV ramah Excel/Google Sheets.
- **Responsif & Ringan**: Nyaman di layar HP, tablet, laptop, maupun desktop dengan animasi CSS ringan dan dukungan cache offline.

## Teknologi

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Firebase Authentication (Google & Email/Password dengan verifikasi email)
- Cloud Firestore (penyimpanan cloud + cache offline multi-tab)
- jsPDF (pembuatan laporan PDF di sisi klien)
- Lucide React (ikon ringan)

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Build produksi dan pemeriksaan tipe:

```bash
npm run lint
npm run build
```

## Konfigurasi & Keamanan

- Jangan pernah mengunggah file `.env`, `.env.local`, atau kunci rahasia server ke GitHub. File `.gitignore` sudah dikonfigurasi untuk mengecualikannya.
- File `firebase-applet-config.json` berisi konfigurasi **publik** klien Firebase web (bukan rahasia server). Keamanan data dijaga sepenuhnya oleh **Firebase Authentication** dan aturan **`firestore.rules`**.
- Pastikan aturan Firestore terbaru sudah terpasang dan batasi domain resmi serta HTTP referrer API key di konsol Firebase/Google Cloud sebelum membagikan aplikasi secara luas.
- Detail lengkap mengenai isolasi data, praktik aman, dan panduan pelaporan kerentanan tersedia di [`SECURITY.md`](./SECURITY.md).

## Dokumentasi Konsep

Rincian filosofi desain, alur fitur, dan arsitektur aplikasi dapat dibaca di [`KONSEP_DAN_PENGEMBANGAN.md`](./KONSEP_DAN_PENGEMBANGAN.md).
