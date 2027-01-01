import React from 'react';
import { Link } from 'react-router-dom';
import {
  SlidersHorizontal,
  Plus,
  Minus,
  Home,
  ReceiptText,
  Coins,
  Users,
  Calendar,
  FileText,
  Flame,
  HelpCircle,
  ChevronRight,
  Search,
  Compass,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { BackButton } from '../components/BackButton';
import { GlobalSearchTrigger, useGlobalSearch } from '../components/GlobalSearchModal';

interface GuideStep {
  number: string;
  title: string;
  whenLabel: string;
  summary: string;
  details: string[];
  accent: string;
  actions: {
    label: string;
    to: string;
    icon: React.ComponentType<{ className?: string }>;
    variant: 'primary' | 'income' | 'expense' | 'dark' | 'light';
  }[];
}

const GUIDE_STEPS: GuideStep[] = [
  {
    number: '1',
    title: 'Atur uang bulanan & tanggal masuk',
    whenLabel: 'Sekali di awal',
    summary:
      'Masukkan uang rutin yang kamu terima tiap bulan (misalnya kiriman orang tua atau gaji) beserta tanggal masuknya.',
    details: [
      'Nominal ini otomatis menjadi saldo awal setiap siklus baru, jadi tidak perlu dicatat ulang tiap bulan.',
      'Jika kiriman masuk bukan tanggal 1 (misalnya tanggal 25), ubah angka tanggal masuk (1–31) supaya hitungan sisa harinya pas.',
      'Di halaman yang sama, atur jatah pos Wajib, Fleksibel, dan Darurat. Kalau bingung persennya, pilih tab Pakai Rupiah agar dihitung otomatis.',
    ],
    accent: 'bg-[#1A1A1A] text-white',
    actions: [
      { label: 'Buka Pengaturan', to: '/pengaturan', icon: SlidersHorizontal, variant: 'dark' },
    ],
  },
  {
    number: '2',
    title: 'Gunakan Isi Pemasukan khusus uang tambahan',
    whenLabel: 'Saat ada uang ekstra',
    summary:
      'Menu ini hanya untuk uang masuk di luar kiriman rutin, misalnya bonus, hadiah, atau penghasilan sampingan.',
    details: [
      'Jangan masukkan uang bulanan rutin di sini jika sudah diisi di Pengaturan, agar saldo tidak terhitung dua kali.',
      'Sebelum menyimpan, cek kotak estimasi saldo di bawah formulir untuk memastikan nominalnya sudah pas.',
    ],
    accent: 'bg-[#10B981] text-white',
    actions: [
      { label: 'Isi Pemasukan', to: '/catat?tipe=pemasukan', icon: Plus, variant: 'income' },
    ],
  },
  {
    number: '3',
    title: 'Catat pengeluaran setiap kali membayar',
    whenLabel: 'Dipakai setiap hari',
    summary:
      'Ketuk tombol kuning + Catat di tengah bawah (atau Catat Keluar) setiap habis jajan, makan, atau bayar kebutuhan.',
    details: [
      'Pakai tombol cepat +10rb, +25rb, +50rb, atau +100rb untuk mengisi nominal lebih praktis.',
      'Pilih pos yang sesuai: Wajib (kos, listrik, makan pokok), Fleksibel (jajan, kopi, hiburan), atau Darurat (obat dan keperluan mendadak).',
      'Salah catat? Hapus saja dari daftar Transaksi Terakhir di Beranda. Kamu punya beberapa detik untuk menekan Urungkan jika terhapus tidak sengaja.',
    ],
    accent: 'bg-[#FF6B6B] text-white',
    actions: [
      { label: 'Catat Keluar', to: '/catat?tipe=pengeluaran', icon: Minus, variant: 'expense' },
    ],
  },
  {
    number: '4',
    title: 'Pantau sisa saldo & batas Aman/Hari di Beranda',
    whenLabel: 'Cek berkala',
    summary:
      'Beranda merangkum sisa uang siklus ini, tanggal kiriman berikutnya, serta batas Aman/Hari.',
    details: [
      'Angka Aman/Hari menunjukkan batas ideal belanja per hari agar uangmu cukup sampai tanggal kiriman berikutnya.',
      'Kartu Pembagian Kiriman otomatis berkurang sesuai pos yang kamu pilih saat mencatat pengeluaran.',
    ],
    accent: 'bg-[#FFE66D] text-[#1A1A1A]',
    actions: [
      { label: 'Lihat Beranda', to: '/dashboard', icon: Home, variant: 'primary' },
    ],
  },
  {
    number: '5',
    title: 'Simpan jadwal Tagihan agar tidak telat bayar',
    whenLabel: 'Tagihan rutin',
    summary:
      'Catat sewa kos, Wi-Fi, listrik, atau iuran air di menu Tagihan supaya kamu mendapat pengingat sebelum jatuh tempo.',
    details: [
      'Pilih siklus Tiap Tanggal Tetap (misalnya tiap tanggal 5) atau Per Bulan (30 Hari) sesuai jadwal tagihanmu.',
      'Tagihan yang mendekati atau melewati jatuh tempo otomatis muncul di bagian atas layar dan kotak Agenda & Tagihan di Beranda.',
      'Setelah dibayar, ketuk lingkarannya untuk menandai Lunas.',
    ],
    accent: 'bg-[#4ECDC4] text-[#1A1A1A]',
    actions: [
      { label: 'Buka Tagihan', to: '/tagihan', icon: ReceiptText, variant: 'light' },
    ],
  },
  {
    number: '6',
    title: 'Nabung di Celengan & lacak Patungan teman',
    whenLabel: 'Sesuai kebutuhan',
    summary:
      'Gunakan Celengan untuk target tabungan terpisah, dan Patungan saat kamu menalangi bayaran bersama teman.',
    details: [
      'Di Celengan, buat target barang atau dana cadangan lalu catat setiap kali kamu menabung atau mengambil dana.',
      'Di Patungan, masukkan total biaya (misalnya galon, makan bareng, atau Wi-Fi kos) lalu tandai teman yang sudah membayar.',
    ],
    accent: 'bg-white text-[#1A1A1A]',
    actions: [
      { label: 'Buka Celengan', to: '/celengan', icon: Coins, variant: 'light' },
      { label: 'Buka Patungan', to: '/patungan', icon: Users, variant: 'light' },
    ],
  },
  {
    number: '7',
    title: 'Cek jadwal di Kalender & unduh Laporan',
    whenLabel: 'Evaluasi bulanan',
    summary:
      'Lihat riwayat harian di Kalender dan unduh ringkasan catatan keuanganmu di halaman Laporan.',
    details: [
      'Kalender menampilkan jadwal tagihan jatuh tempo, catatan harian, pengingat buatanmu, serta hari libur nasional.',
      'Laporan merangkum total pemasukan, pengeluaran per minggu/pos, serta menyediakan tombol unduh file PDF dan CSV.',
    ],
    accent: 'bg-[#1A1A1A] text-white',
    actions: [
      { label: 'Buka Kalender', to: '/kalender', icon: Calendar, variant: 'light' },
      { label: 'Buka Laporan', to: '/laporan', icon: FileText, variant: 'primary' },
    ],
  },
];

const QUICK_FAQ = [
  {
    q: 'Di mana menu Patungan, Kalender, Laporan, dan Pengaturan di layar HP?',
    a: 'Ketuk tombol Menu di pojok kanan bawah layar untuk membuka semua halaman tersebut. Kamu juga bisa langsung mencarinya lewat ikon Kaca Pembesar (Cari) di pojok kanan atas.',
  },
  {
    q: 'Bagaimana cara mencari tagihan, transaksi lama, atau celengan dengan cepat?',
    a: 'Ketuk ikon Kaca Pembesar di pojok kanan atas (atau tekan Ctrl+K di laptop), lalu ketik kata kuncinya seperti "wifi", "makan", nominal angka, atau nama target celengan. Klik hasilnya untuk langsung membuka dan menyorot item tersebut.',
  },
  {
    q: 'Apa bedanya mengisi uang di Pengaturan dengan Isi Pemasukan?',
    a: 'Pengaturan dipakai untuk uang bulanan tetap (kiriman rutin atau gaji) yang otomatis masuk tiap siklus baru. Isi Pemasukan dipakai hanya untuk uang tambahan di luar kiriman rutin agar saldo tidak terhitung ganda.',
  },
  {
    q: 'Bagaimana kalau bingung membagi persen pos Wajib, Fleksibel, dan Darurat?',
    a: 'Buka Pengaturan di bagian Bagi Jatah Pengeluaran, lalu pilih tab Pakai Rupiah. Ketik saja perkiraan biaya kos, makan, tagihan, dan dana darurat dalam Rupiah—sistem menghitung persentasenya otomatis.',
  },
  {
    q: 'Kenapa tampilan layar dan kartu saldo berubah merah?',
    a: 'Artinya Mode Survival sedang aktif karena sisa saldomu menyentuh batas pengingat hemat, atau saldo sudah minus (Defisit). Kamu bisa mengubah angka batasnya di Pengaturan pada bagian Pengingat Uang Tipis.',
  },
  {
    q: 'Bagaimana jika ingin menghapus semua catatan dan mulai dari nol?',
    a: 'Buka halaman Pengaturan lalu gulir ke bagian paling bawah pada Reset Data. Semua transaksi, tagihan, celengan, dan patungan akan dibersihkan tanpa menghapus akunmu.',
  },
];

export function Guide() {
  const { openSearch } = useGlobalSearch();

  const getBtnClass = (variant: GuideStep['actions'][number]['variant']) => {
    const base =
      'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 brutal-border shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer';
    switch (variant) {
      case 'income':
        return cn(base, 'bg-[#10B981] text-white');
      case 'expense':
        return cn(base, 'bg-[#FF6B6B] text-white');
      case 'dark':
        return cn(base, 'bg-[#1A1A1A] text-white');
      case 'primary':
        return cn(base, 'bg-[#FFE66D] text-[#1A1A1A]');
      default:
        return cn(base, 'bg-white text-[#1A1A1A] hover:bg-stone-50');
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1A1A1A] pb-4">
        <div className="flex items-center gap-3">
          <BackButton fallbackTo="/dashboard" />
          <div>
            <h1 className="text-2xl font-display font-bold text-[#1A1A1A] tracking-tight">
              Panduan Penggunaan
            </h1>
            <p className="text-xs font-semibold text-stone-500 mt-0.5">
              Cara singkat &amp; jelas memakai JagaSaku dari awal sampai akhir bulan
            </p>
          </div>
        </div>
        <GlobalSearchTrigger className="hidden md:inline-flex" />
      </div>

      {/* Intro & Navigation Guide */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#FFE66D] brutal-border brutal-shadow p-4 sm:p-5 space-y-2">
          <p className="text-sm font-bold text-[#1A1A1A] leading-relaxed">
            Baru mulai? Cukup biasakan <strong>Langkah 1 sampai 4</strong> dulu, lalu pakai Langkah 5 sampai 7 sesuai kebutuhan.
          </p>
          <p className="text-xs font-medium text-stone-800 leading-relaxed">
            <strong>Arti “Siklus”:</strong> rentang waktu dari tanggal kirimanmu bulan ini sampai sehari sebelum tanggal kiriman bulan depan.
          </p>
        </div>

        <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#1A1A1A] shrink-0" />
              <h2 className="font-display font-bold text-sm text-[#1A1A1A]">
                Cara Cepat Cari Menu &amp; Data
              </h2>
            </div>
            <p className="text-xs font-medium text-stone-600 leading-relaxed">
              Ketuk ikon <strong>Kaca Pembesar</strong> di pojok kanan atas (atau <kbd className="px-1 py-0.5 border border-[#1A1A1A] bg-stone-50 text-[10px] font-bold">Ctrl+K</kbd>) untuk mencari menu, tagihan, transaksi, maupun celengan dalam satu tempat.
            </p>
          </div>
          <button
            type="button"
            onClick={openSearch}
            className={cn(getBtnClass('primary'), 'w-full sm:w-fit')}
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span>Coba Pencarian Cepat</span>
          </button>
        </div>
      </div>

      {/* Step-by-step Cards */}
      <div className="space-y-4">
        {GUIDE_STEPS.map((step) => (
          <section
            key={step.number}
            className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 flex flex-col sm:flex-row gap-4"
          >
            {/* Step number badge */}
            <div className="flex sm:flex-col items-center sm:items-start gap-2.5 shrink-0">
              <div
                className={cn(
                  'h-10 w-10 brutal-border flex items-center justify-center font-display font-bold text-base shrink-0 tabular-nums',
                  step.accent
                )}
              >
                {step.number}
              </div>
              <span className="sm:hidden text-[11px] font-bold text-stone-500">
                {step.whenLabel}
              </span>
            </div>

            {/* Step content */}
            <div className="flex-1 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display font-bold text-base sm:text-lg text-[#1A1A1A] leading-snug">
                  {step.title}
                </h2>
                <span className="hidden sm:inline text-xs font-semibold text-stone-500 shrink-0">
                  {step.whenLabel}
                </span>
              </div>

              <p className="text-sm font-medium text-stone-700 leading-relaxed">
                {step.summary}
              </p>

              <ul className="space-y-1.5 text-xs sm:text-sm font-medium text-stone-600 leading-relaxed">
                {step.details.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-bold text-[#1A1A1A] mt-0.5 shrink-0" aria-hidden="true">
                      •
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2 pt-1">
                {step.actions.map((action) => (
                  <Link
                    key={action.to}
                    to={action.to}
                    className={getBtnClass(action.variant)}
                  >
                    <action.icon className="h-3.5 w-3.5 shrink-0 stroke-[2.25]" />
                    <span>{action.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Dedicated Mode Survival Explanation */}
      <section className="bg-[#DC2626] text-white brutal-border brutal-shadow p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b-2 border-white/30 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="h-4 w-4 text-[#FFE66D] shrink-0" />
            <h2 className="font-display font-bold text-sm sm:text-base uppercase tracking-wider leading-snug">
              Mode Survival
            </h2>
          </div>
          <span className="bg-[#FFE66D] text-[#1A1A1A] border border-[#1A1A1A] px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shrink-0">
            Otomatis
          </span>
        </div>

        <p className="text-xs sm:text-sm font-medium text-white leading-relaxed">
          Otomatis menyala saat sisa saldo menyentuh batas <strong>Pengingat Uang Tipis</strong> atau minus. Kartu saldo berubah merah dan menampilkan batas belanja harian agar uang cukup sampai kiriman berikutnya.
        </p>

        <div className="flex flex-wrap gap-2">
          <Link to="/pengaturan#survival" className={getBtnClass('dark')}>
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Atur Batas</span>
          </Link>
          <Link
            to="/catat?tipe=pemasukan"
            className={getBtnClass('light')}
          >
            <Plus className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
            <span>Isi Pemasukan</span>
          </Link>
        </div>
      </section>

      {/* Short FAQ Section */}
      <div className="bg-white brutal-border shadow-[3px_3px_0px_#1A1A1A] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b-2 border-[#1A1A1A] pb-2.5">
          <HelpCircle className="h-4 w-4 text-[#0F766E] shrink-0" />
          <h2 className="font-display font-bold text-sm uppercase tracking-wider text-[#1A1A1A]">
            Pertanyaan yang Sering Muncul
          </h2>
        </div>

        <div className="space-y-3.5">
          {QUICK_FAQ.map((item, idx) => (
            <div
              key={idx}
              className="border-b border-stone-200 pb-3.5 last:border-b-0 last:pb-0 space-y-1"
            >
              <p className="text-sm font-bold text-[#1A1A1A]">{item.q}</p>
              <p className="text-xs sm:text-sm font-medium text-stone-600 leading-relaxed">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Closing CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-100 brutal-border p-4">
        <p className="text-xs sm:text-sm font-bold text-[#1A1A1A]">
          Siap mulai mengatur keuangan periode ini?
        </p>
        <Link to="/dashboard" className={getBtnClass('dark')}>
          <span>Kembali ke Beranda</span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
