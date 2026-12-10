import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudRain,
  MapPin,
  Moon,
  MoonStar,
  Sun,
} from 'lucide-react';
import type { PrayerPeriod, PrayerSchedule, WeatherCondition, WeatherData } from '../types';
import {
  formatHijriDate,
  formatIndonesianDate,
  getPrayerStatus,
  getRotatingAyahQuote,
  resolveWeatherCondition,
  type AyahQuote,
} from '../utils/prayerUtils';
import { PWAInstallButton } from './PWAInstallButton';

const MOSQUE_BACKDROPS: Record<PrayerPeriod, string> = {
  subuh: '/src/assets/images/mosque_subuh_1796366110336.jpg',
  dzuhur: '/src/assets/images/mosque_dzuhur_1796366110638.jpg',
  ashar: '/src/assets/images/mosque_ashar_1796366110660.jpg',
  maghrib: '/src/assets/images/mosque_maghrib_1796366112780.jpg',
  isya: '/src/assets/images/mosque_isya_1796366112620.jpg',
};

interface AtmosphericDashboardProps {
  schedule: PrayerSchedule | null;
  weather: WeatherData | null;
  cityName: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenCityPicker: () => void;
  onOpenPrayerDetail: () => void;
  children?: React.ReactNode | ((quote: AyahQuote) => React.ReactNode);
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  opacity: number;
}

interface StarPoint {
  x: number;
  y: number;
  radius: number;
  phase: number;
  speed: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  opacity: number;
}

export const AtmosphericDashboard: React.FC<AtmosphericDashboardProps> = ({
  schedule,
  weather,
  cityName,
  darkMode,
  onToggleDarkMode,
  onOpenCityPicker,
  onOpenPrayerDetail,
  children,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  const status = useMemo(() => getPrayerStatus(schedule, now), [schedule, now]);
  const activePeriod: PrayerPeriod = status.currentPeriod;

  const resolvedWeather = useMemo(
    () => resolveWeatherCondition(weather, activePeriod),
    [weather, activePeriod]
  );

  const activeCondition: WeatherCondition = resolvedWeather.condition;
  const activeWeatherLabel = resolvedWeather.label;
  const { quote: localQuote, slotIndex: quoteSlot } = useMemo(
    () => getRotatingAyahQuote(now),
    [now]
  );

  const [liveQuoteState, setLiveQuoteState] = useState<{
    slot: number;
    quote: AyahQuote;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/quran/rotating-quote?slot=${quoteSlot}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            slot?: number;
            arabic?: string;
            translation?: string;
            source?: string;
            tafsir?: string;
            tadabbur?: string;
          } | null
        ) => {
          if (data?.arabic && data?.translation && data?.source && data?.tafsir) {
            setLiveQuoteState({
              slot: quoteSlot,
              quote: {
                arabic: data.arabic,
                translation: data.translation,
                source: data.source,
                tafsir: data.tafsir,
                tadabbur: data.tadabbur || localQuote.tadabbur,
              },
            });
          }
        }
      )
      .catch(() => {
        // Keep local fallback quote silently if offline or aborted
      });

    return () => controller.abort();
  }, [quoteSlot]);

  const activeQuote =
    liveQuoteState && liveQuoteState.slot === quoteSlot ? liveQuoteState.quote : localQuote;
  const isLongAyah = activeQuote.arabic.length > 180 || activeQuote.translation.length > 220;

  // Canvas weather & celestial atmospheric engine
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth;
    let height = container.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!container || !canvas) return;
      width = container.clientWidth;
      height = container.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Initialize particles
    const rainDrops: RainDrop[] = Array.from({ length: 110 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 12 + Math.random() * 18,
      speed: 7 + Math.random() * 6,
      opacity: 0.22 + Math.random() * 0.38,
    }));

    const stars: StarPoint[] = Array.from({ length: 78 }, () => ({
      x: Math.random() * width,
      y: Math.random() * (height * 0.62),
      radius: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025,
    }));

    const clouds: CloudPuff[] = Array.from({ length: 7 }, (_, idx) => ({
      x: (idx / 7) * width,
      y: height * (0.1 + (idx % 3) * 0.1),
      rx: 90 + Math.random() * 90,
      ry: 24 + Math.random() * 18,
      speed: 0.14 + Math.random() * 0.16,
      opacity: 0.09 + Math.random() * 0.09,
    }));

    const shootingStar: ShootingStar = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 45,
    };

    let nextMeteorTimer = 110;
    let frameId = 0;
    let tick = 0;

    const renderFrame = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Night clear sky: twinkling stars + occasional shooting stars
      if (activeCondition === 'clear_night') {
        for (const s of stars) {
          s.phase += prefersReducedMotion ? 0 : s.speed;
          const alpha = 0.3 + ((Math.sin(s.phase) + 1) / 2) * 0.7;
          ctx.beginPath();
          ctx.arc(s.x % width, s.y, s.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 250, 252, ${alpha.toFixed(2)})`;
          ctx.fill();
        }

        if (!prefersReducedMotion) {
          if (!shootingStar.active) {
            nextMeteorTimer -= 1;
            if (nextMeteorTimer <= 0) {
              shootingStar.active = true;
              shootingStar.x = width * (0.25 + Math.random() * 0.55);
              shootingStar.y = height * (0.05 + Math.random() * 0.22);
              const dir = Math.random() > 0.4 ? -1 : 1;
              shootingStar.vx = dir * (6.5 + Math.random() * 3.5);
              shootingStar.vy = 2.6 + Math.random() * 1.8;
              shootingStar.life = 0;
              shootingStar.maxLife = 36 + Math.floor(Math.random() * 18);
              nextMeteorTimer = 240 + Math.floor(Math.random() * 260);
            }
          } else {
            shootingStar.life += 1;
            shootingStar.x += shootingStar.vx;
            shootingStar.y += shootingStar.vy;
            const progress = shootingStar.life / shootingStar.maxLife;
            const fade = Math.sin(progress * Math.PI);
            const tailX = shootingStar.x - shootingStar.vx * 8;
            const tailY = shootingStar.y - shootingStar.vy * 8;

            const grad = ctx.createLinearGradient(
              shootingStar.x,
              shootingStar.y,
              tailX,
              tailY
            );
            grad.addColorStop(0, `rgba(255, 251, 235, ${(0.95 * fade).toFixed(2)})`);
            grad.addColorStop(0.4, `rgba(186, 230, 253, ${(0.5 * fade).toFixed(2)})`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

            ctx.strokeStyle = grad;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(shootingStar.x, shootingStar.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(shootingStar.x, shootingStar.y, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(2)})`;
            ctx.fill();

            if (shootingStar.life >= shootingStar.maxLife) {
              shootingStar.active = false;
            }
          }
        }
      }

      // 2. Rainy condition: layered raindrop streaks
      if (activeCondition === 'rain') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.fillRect(0, 0, width, height);

        for (const drop of rainDrops) {
          if (!prefersReducedMotion) {
            drop.y += drop.speed;
            drop.x -= drop.speed * 0.16;
            if (drop.y > height) {
              drop.y = -drop.len;
              drop.x = Math.random() * (width + 60);
            }
            if (drop.x < -20) {
              drop.x = width + 10;
            }
          }

          ctx.strokeStyle = `rgba(224, 242, 254, ${drop.opacity})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - drop.len * 0.16, drop.y + drop.len);
          ctx.stroke();
        }
      }

      // 3. Hot / intense sunny condition: golden sun halo
      if (activeCondition === 'hot') {
        const sunX = width * 0.82;
        const sunY = height * 0.18;
        const pulse = prefersReducedMotion ? 1 : 1 + Math.sin(tick * 0.03) * 0.05;
        const sunGrad = ctx.createRadialGradient(
          sunX,
          sunY,
          8,
          sunX,
          sunY,
          170 * pulse
        );
        sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        sunGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.22)');
        sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // 4. Cloudy condition: drifting atmospheric clouds
      if (activeCondition === 'cloudy') {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.18)';
        ctx.fillRect(0, 0, width, height);
        for (const c of clouds) {
          if (!prefersReducedMotion) {
            c.x += c.speed;
            if (c.x - c.rx > width) {
              c.x = -c.rx;
            }
          }
          const cGrad = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, c.rx);
          cGrad.addColorStop(0, `rgba(241, 245, 249, ${c.opacity})`);
          cGrad.addColorStop(1, 'rgba(241, 245, 249, 0)');
          ctx.fillStyle = cGrad;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        frameId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      resizeObserver.disconnect();
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [activeCondition]);

  const renderWeatherIcon = () => {
    if (activeCondition === 'rain') return <CloudRain className="w-4 h-4 text-sky-200 shrink-0" />;
    if (activeCondition === 'cloudy') return <Cloud className="w-4 h-4 text-slate-200 shrink-0" />;
    if (activeCondition === 'clear_night') return <MoonStar className="w-4 h-4 text-amber-200 shrink-0" />;
    return <Sun className="w-4 h-4 text-amber-300 shrink-0" />;
  };

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen w-full overflow-x-hidden bg-[#081A28] text-white select-none flex flex-col"
    >
      {/* Full-Screen Dynamic Mosque Photograph Layer */}
      {(Object.keys(MOSQUE_BACKDROPS) as PrayerPeriod[]).map((period) => (
        <img
          key={period}
          src={MOSQUE_BACKDROPS[period]}
          alt={`Pemandangan Masjid waktu ${period}`}
          referrerPolicy="no-referrer"
          className={`fixed inset-0 w-full h-full object-cover object-center transition-opacity duration-700 pointer-events-none ${
            activePeriod === period ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {/* Subtle heat shimmer tint for hot sunny weather */}
      {activeCondition === 'hot' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-gradient-to-b from-amber-400/15 via-transparent to-orange-500/10 animate-heat-shimmer pointer-events-none"
        />
      )}

      {/* Atmospheric Canvas Layer */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none"
      />

      {/* Unified Continuous Scrim blending sky & mosque smoothly from top to bottom */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-gradient-to-b from-slate-950/60 via-[#0B2233]/42 to-[#061420]/82 dark:from-slate-950/72 dark:via-[#06121C]/58 dark:to-[#030910]/90 pointer-events-none"
      />

      {/* Top Hero Section */}
      <section
        aria-label="Dashboard Waktu Sholat"
        className="relative z-10 w-full min-h-[42dvh] sm:min-h-[44dvh] max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-4 flex flex-col justify-between gap-4"
      >
        {/* Top Row: Location (+ Date below), Weather Info & Mode Toggle */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col items-start gap-2 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onOpenCityPicker}
                className="min-h-[44px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/30 hover:bg-black/45 backdrop-blur-md border border-white/15 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Ubah lokasi kota jadwal sholat"
              >
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate max-w-[140px] sm:max-w-[220px]">{cityName}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-200/95 bg-black/25 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10">
                {renderWeatherIcon()}
                <span className="tabular-nums font-semibold">
                  {weather ? `${Math.round(weather.temperature)}°C` : '29°C'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">{activeWeatherLabel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-0.5 text-xs sm:text-sm text-amber-200/95 font-medium drop-shadow-sm">
              <span>{formatHijriDate(now)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-100/90">{formatIndonesianDate(now)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-black/30 hover:bg-black/45 backdrop-blur-md border border-white/15 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Ubah mode tampilan siang atau malam"
            >
              {darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-300" />
                  <span className="hidden sm:inline">Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-slate-100" />
                  <span className="hidden sm:inline">Mode Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Center Quote: Automatic Quranic Verse from all 6,236 ayahs rotating every 30 minutes */}
        <div
          key={`${quoteSlot}-${activeQuote.source}`}
          className={`my-auto px-2 sm:px-6 text-center max-w-2xl mx-auto transition-opacity duration-500 ${
            isLongAyah ? 'max-h-[26dvh] overflow-y-auto pr-1' : ''
          }`}
        >
          <p
            dir="rtl"
            lang="ar"
            className={`font-arabic leading-loose text-amber-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
              isLongAyah ? 'text-base sm:text-xl' : 'text-xl sm:text-3xl'
            }`}
          >
            {activeQuote.arabic}
          </p>
          <p className="mt-1.5 text-xs sm:text-sm text-white/95 leading-relaxed italic drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
            {activeQuote.translation}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs font-semibold text-amber-300 tracking-wide drop-shadow-sm">
            {activeQuote.source}
          </p>
        </div>

        {/* Bottom Row: Next Prayer Time & Mobile Weather */}
        <button
          type="button"
          onClick={onOpenPrayerDetail}
          className="min-h-[44px] py-1.5 text-left cursor-pointer group inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm sm:text-base text-slate-100 hover:text-amber-100 transition-colors"
        >
          <span>
            Waktu {status.nextPrayerName} pukul{' '}
            <strong className="font-semibold text-amber-300 tabular-nums">
              {status.nextPrayerTime}
            </strong>
          </span>
          <span className="sm:hidden text-white/50" aria-hidden="true">
            ·
          </span>
          <span className="sm:hidden inline-flex items-center gap-1 text-xs text-slate-100">
            {renderWeatherIcon()}
            <span className="tabular-nums">
              {weather ? `${Math.round(weather.temperature)}°C` : '29°C'}
            </span>
            <span>{activeWeatherLabel}</span>
          </span>
        </button>
      </section>

      {/* Seamless Frosted Continuation Over Mosque Backdrop */}
      {children && (
        <div className="relative flex-1 flex flex-col">
          <div
            aria-hidden="true"
            className="absolute -top-14 inset-x-0 bottom-0 backdrop-blur-md bg-[#091D2C]/45 dark:bg-[#040C14]/65 pointer-events-none"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 56px, black 124px)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 56px, black 124px)',
            }}
          />
          <div className="relative z-10 flex-1 flex flex-col">
            {typeof children === 'function' ? children(activeQuote) : children}
          </div>
        </div>
      )}
    </div>
  );
};
