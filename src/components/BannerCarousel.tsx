import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import bannerKiriman from '../assets/images/banner_kiriman_1798639198130.jpg';
import bannerCelengan from '../assets/images/banner_celengan_1798639199845.jpg';
import bannerPatungan from '../assets/images/banner_patungan_1798639199642.jpg';

interface SlideItem {
  id: string;
  tag: string;
  tagClass: string;
  title: string;
  desc: string;
  ctaTo: string;
  image: string;
  imageAlt: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'kiriman',
    tag: 'Siklus Bulanan',
    tagClass: 'bg-[#FFE66D] text-[#1A1A1A]',
    title: 'Atur Tanggal Kirimanmu',
    desc: 'Biar hitungan saldo dan batas aman harian selalu pas.',
    ctaTo: '/pengaturan',
    image: bannerKiriman,
    imageAlt: 'Ilustrasi dompet, kalender, dan koin untuk pengaturan siklus kiriman',
  },
  {
    id: 'celengan',
    tag: 'Target Nabung',
    tagClass: 'bg-[#4ECDC4] text-[#1A1A1A]',
    title: 'Sisihkan Receh di Celengan',
    desc: 'Pantau progres tabungan buat barang impianmu.',
    ctaTo: '/celengan',
    image: bannerCelengan,
    imageAlt: 'Ilustrasi celengan geometris dengan koin dan daun bertumbuh',
  },
  {
    id: 'patungan',
    tag: 'Bareng Teman Kos',
    tagClass: 'bg-[#FF6B6B] text-white',
    title: 'Patungan & Tagihan Rapi',
    desc: 'Catat Wi-Fi, sewa kos, dan makan bareng tanpa ribet.',
    ctaTo: '/patungan',
    image: bannerPatungan,
    imageAlt: 'Ilustrasi struk tagihan patungan bersama ikon Wi-Fi dan kopi',
  },
];

export function BannerCarousel() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const goToSlide = useCallback((index: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const bounded = (index + SLIDES.length) % SLIDES.length;
    setActiveIndex(bounded);
    el.scrollTo({
      left: el.clientWidth * bounded,
      behavior: 'smooth',
    });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (nextIdx >= 0 && nextIdx < SLIDES.length && nextIdx !== activeIndex) {
      setActiveIndex(nextIdx);
    }
  }, [activeIndex]);

  // Subtle auto-slide every 6s when not hovered/touched
  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const next = (activeIndex + 1) % SLIDES.length;
      setActiveIndex(next);
      el.scrollTo({
        left: el.clientWidth * next,
        behavior: 'smooth',
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeIndex, isPaused]);

  return (
    <div
      className="space-y-2"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="relative">
        {/* Scrollable snap track */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth brutal-border shadow-[3px_3px_0px_#1A1A1A] bg-[#FDFCF8] [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none' }}
        >
          {SLIDES.map((slide) => (
            <Link
              key={slide.id}
              to={slide.ctaTo}
              aria-label={`${slide.title} — ${slide.desc}`}
              className="group relative w-full shrink-0 snap-center overflow-hidden min-h-[116px] sm:min-h-[144px] md:min-h-[156px] flex items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1A1A1A]"
            >
              {/* Responsive illustration positioned right */}
              <img
                src={slide.image}
                alt={slide.imageAlt}
                className="absolute inset-0 w-full h-full object-cover object-right select-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                loading="lazy"
                decoding="async"
              />

              {/* Clean left cream fade for crisp text contrast on all screen sizes */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#FDFCF8] via-[#FDFCF8]/95 to-[#FDFCF8]/15 sm:via-[#FDFCF8]/90 sm:to-transparent pointer-events-none" />

              {/* Slide Content */}
              <div className="relative z-10 w-[78%] sm:w-[64%] md:w-[58%] py-4 pl-10 pr-4 sm:py-5 sm:pl-12 sm:pr-6 md:py-6 md:pl-14 space-y-1.5">
                <span
                  className={cn(
                    'inline-block px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider border border-[#1A1A1A]',
                    slide.tagClass
                  )}
                >
                  {slide.tag}
                </span>
                <h3 className="font-display font-bold text-sm sm:text-lg md:text-xl text-[#1A1A1A] leading-tight group-hover:underline underline-offset-2 decoration-2">
                  {slide.title}
                </h3>
                <p className="text-[11px] sm:text-xs font-medium text-stone-700 leading-snug">
                  {slide.desc}
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* Always-visible Transparent Previous / Next Buttons */}
        <button
          type="button"
          onClick={() => goToSlide(activeIndex - 1)}
          aria-label="Banner sebelumnya"
          className="flex absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center bg-transparent text-[#1A1A1A]/70 hover:text-[#1A1A1A] hover:bg-white/60 active:bg-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => goToSlide(activeIndex + 1)}
          aria-label="Banner berikutnya"
          className="flex absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 z-20 h-9 w-9 items-center justify-center bg-transparent text-[#1A1A1A]/70 hover:text-[#1A1A1A] hover:bg-white/60 active:bg-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Pagination Dots */}
      <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Pilih banner">
        {SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Tampilkan banner ${idx + 1}: ${slide.title}`}
              onClick={() => goToSlide(idx)}
              className={cn(
                'h-2 border border-[#1A1A1A] transition-all',
                isActive ? 'w-6 bg-[#1A1A1A]' : 'w-2 bg-white hover:bg-[#FFE66D]'
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
