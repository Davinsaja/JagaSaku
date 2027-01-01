# Kebijakan & Panduan Keamanan JagaSaku

Dokumen ini merangkum perlindungan keamanan yang diterapkan di JagaSaku serta langkah-langkah yang perlu diperiksa sebelum mempublikasikan repositori ke GitHub atau membagikan aplikasi secara luas.

## Perlindungan Data yang Sudah Diterapkan

- **Isolasi Data per Akun (`firestore.rules`)**:
  - Setiap koleksi dan subkoleksi (`transactions`, `bills`, `splitSessions`, `savingsTargets`, `calendarEvents`) terkunci di bawah jalur `users/{userId}` dan hanya bisa diakses oleh pemilik akun tersebut.
  - Akses membaca daftar seluruh pengguna (`/users`) ditutup secara default (`allow read, write: if false`).
  - Operasi baca, tulis, dan hapus mewajibkan pengguna sudah masuk dan emailnya terverifikasi (`email_verified == true`).
- **Validasi Struktur & Batas Data**:
  - Aturan Firestore membatasi hanya field yang diizinkan (`hasOnly` / `hasAll`), menjaga agar `userId` dan `id` dokumen tidak bisa diubah, membatasi panjang teks, batas nominal, serta ukuran daftar anggota patungan.
  - Input dari formulir dibersihkan terlebih dahulu sebelum disimpan ke Firestore untuk menjaga konsistensi antara antarmuka dan aturan database.
- **Keamanan Login & Penghapusan Akun**:
  - Akun email/password wajib memverifikasi email sebelum dapat masuk dan mengakses data.
  - Penghapusan akun meminta autentikasi ulang untuk sesi lama sebelum menghapus data Firestore.
- **Ekspor CSV & Rendering Aman**:
  - Sel teks yang diawali karakter formula spreadsheet (`=`, `+`, `-`, `@`) di-escape saat ekspor CSV agar aman dibuka di Excel/Google Sheets.
  - Tampilan antarmuka memakai binding teks bawaan React tanpa injeksi HTML mentah.
- **Pencegahan Kebocoran di Repositori**:
  - Tidak ada kunci rahasia server yang ditanam di kode sumber.
  - Data contoh (demo) tidak lagi memakai email atau nama pribadi.
  - File lingkungan lokal, log debug Firebase, dan folder metadata workspace dikecualikan melalui `.gitignore`.

## Catatan Tentang `firebase-applet-config.json`

File konfigurasi Firebase web (`apiKey`, `projectId`, `authDomain`, dll.) memang bersifat publik di sisi browser oleh desain Firebase SDK. Kunci tersebut bukan kunci rahasia server. Namun, sebelum aplikasi dibuka untuk umum, disarankan untuk:

1. Membatasi **API key** di Google Cloud Console menggunakan *HTTP referrers* agar hanya berjalan di domain milikmu.
2. Memastikan **Authorized Domains** di Firebase Authentication hanya berisi domain yang resmi digunakan.
3. Mengaktifkan pemantauan kuota atau **Firebase App Check** bila penggunaan mulai tinggi.
4. Meninjau ulang `firestore.rules` setiap kali ada perubahan struktur data.

## Melaporkan Masalah Keamanan

Jika kamu menemukan potensi kebocoran data atau celah keamanan pada repositori ini, mohon **jangan** mempublikasikannya di issue publik. Laporkan secara privat kepada pemilik repositori dengan menyertakan langkah reproduksi singkat dan dampak yang diamati.
