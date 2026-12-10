import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatIndonesianDate, toArabicDigits } from '../utils/prayerUtils';

interface HijriCalendarViewProps {
  onBack: () => void;
}

interface HijriParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..30
}

interface HijriDayCell {
  hijri: HijriParts;
  gregorian: Date;
  weekday: number; // 0 (Sun) .. 6 (Sat)
  pasaran: string;
  isToday: boolean;
  isAyyamulBidh: boolean;
  isSeninKamis: boolean;
  eventTitle: string | null;
  forbiddenFast: boolean;
}

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Sya’ban',
  'Ramadhan',
  'Syawal',
  'Dzulqa’dah',
  'Dzulhijjah',
];

const JAVANESE_MONTHS = [
  'Sura',
  'Sapar',
  'Mulud',
  'Bakda Mulud',
  'Jumadilawal',
  'Jumadilakhir',
  'Rejeb',
  'Ruwah',
  'Pasa',
  'Sawwal',
  'Kapit',
  'Besar',
];

function formatHijriMonthLabel(monthNum: number): string {
  const hijri = HIJRI_MONTHS[monthNum - 1] ?? '';
  const jawa = JAVANESE_MONTHS[monthNum - 1] ?? '';
  return jawa ? `${hijri} (${jawa})` : hijri;
}

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const WEEKDAY_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const PASARAN_JAWA = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
const PASARAN_EPOCH_UTC = Date.UTC(1945, 7, 17); // 17 Agustus 1945 = Jumat Legi

function getJavanesePasaran(date: Date): string {
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((targetUtc - PASARAN_EPOCH_UTC) / 86400000);
  const index = ((diffDays % 5) + 5) % 5;
  return PASARAN_JAWA[index] ?? 'Legi';
}

const umalquraFormatter = (() => {
  try {
    return new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
  } catch {
    return null;
  }
})();

function gregorianToHijriTabular(date: Date): HijriParts {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();

  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  const jd =
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045;

  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l3) / 709);
  const day = l3 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

function getHijriParts(date: Date): HijriParts {
  if (umalquraFormatter) {
    try {
      const parts = umalquraFormatter.formatToParts(date);
      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      if (
        Number.isInteger(year) &&
        year >= 1300 &&
        year <= 1650 &&
        Number.isInteger(month) &&
        month >= 1 &&
        month <= 12 &&
        Number.isInteger(day) &&
        day >= 1 &&
        day <= 30
      ) {
        return { year, month, day };
      }
    } catch {
      // Fallback below
    }
  }
  return gregorianToHijriTabular(date);
}

function getIslamicEvent(month: number, day: number): { title: string | null; forbiddenFast: boolean } {
  if (month === 1 && day === 1) return { title: 'Tahun Baru Islam (1 Muharram)', forbiddenFast: false };
  if (month === 1 && day === 9) return { title: "Puasa Tasu'a (9 Muharram)", forbiddenFast: false };
  if (month === 1 && day === 10) return { title: 'Puasa Asyura (10 Muharram)', forbiddenFast: false };
  if (month === 3 && day === 12) return { title: 'Maulid Nabi Muhammad SAW', forbiddenFast: false };
  if (month === 7 && day === 27) return { title: "Isra' Mi'raj Nabi Muhammad SAW", forbiddenFast: false };
  if (month === 8 && day === 15) return { title: "Nisfu Sya'ban", forbiddenFast: false };
  if (month === 9 && day === 1) return { title: 'Awal Ramadhan', forbiddenFast: false };
  if (month === 9 && day === 17) return { title: "Nuzulul Qur'an", forbiddenFast: false };
  if (month === 10 && day === 1) return { title: 'Hari Raya Idul Fitri', forbiddenFast: true };
  if (month === 12 && day === 9) return { title: 'Hari Arafah (Puasa Arafah)', forbiddenFast: false };
  if (month === 12 && day === 10) return { title: 'Hari Raya Idul Adha', forbiddenFast: true };
  if (month === 12 && (day === 11 || day === 12 || day === 13)) {
    return { title: 'Hari Tasyriq (Dilarang Puasa)', forbiddenFast: true };
  }
  return { title: null, forbiddenFast: false };
}

function findFirstGregorianOfHijriMonth(hy: number, hm: number): Date {
  // Approximate days since Gregorian 1970-01-01 using Hijri epoch JD 1948439.5
  const approxJd = Math.round(1948439.5 + (hy - 1) * 354.36667 + (hm - 1) * 29.530588);
  const unixDays = approxJd - 2440588;
  const guess = new Date(Date.UTC(1970, 0, 1 + unixDays, 12, 0, 0));

  let candidate = new Date(guess.getUTCFullYear(), guess.getUTCMonth(), guess.getUTCDate(), 12, 0, 0);
  for (let i = 0; i < 45; i++) {
    const p = getHijriParts(candidate);
    const diff = (hy - p.year) * 355 + (hm - p.month) * 30 + (1 - p.day);
    if (p.year === hy && p.month === hm && p.day === 1) {
      return candidate;
    }
    const step = diff === 0 ? 0 : Math.max(-15, Math.min(15, diff));
    candidate = new Date(
      candidate.getFullYear(),
      candidate.getMonth(),
      candidate.getDate() + (step !== 0 ? step : 1),
      12,
      0,
      0
    );
  }
  return candidate;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildHijriMonthDays(hy: number, hm: number, today: Date): HijriDayCell[] {
  const start = findFirstGregorianOfHijriMonth(hy, hm);
  const days: HijriDayCell[] = [];

  for (let offset = 0; offset < 31; offset++) {
    const g = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset, 12, 0, 0);
    const h = getHijriParts(g);
    if (h.year !== hy || h.month !== hm) {
      if (days.length > 0) break;
      continue;
    }
    const weekday = g.getDay();
    const ev = getIslamicEvent(h.month, h.day);
    const isAyyamulBidh = (h.day === 13 || h.day === 14 || h.day === 15) && !ev.forbiddenFast;
    const isSeninKamis = (weekday === 1 || weekday === 4) && !ev.forbiddenFast;

    days.push({
      hijri: h,
      gregorian: g,
      weekday,
      pasaran: getJavanesePasaran(g),
      isToday: isSameCalendarDay(g, today),
      isAyyamulBidh,
      isSeninKamis,
      eventTitle: ev.title,
      forbiddenFast: ev.forbiddenFast,
    });
  }

  return days;
}

function getMonthRangeLabel(days: HijriDayCell[]): string {
  if (days.length === 0) return '';
  const first = days[0].gregorian;
  const last = days[days.length - 1].gregorian;
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  if (first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear()) {
    return `${months[first.getMonth()]} ${first.getFullYear()}`;
  }
  if (first.getFullYear() === last.getFullYear()) {
    return `${months[first.getMonth()]} – ${months[last.getMonth()]} ${first.getFullYear()}`;
  }
  return `${months[first.getMonth()]} ${first.getFullYear()} – ${months[last.getMonth()]} ${last.getFullYear()}`;
}

export const HijriCalendarView: React.FC<HijriCalendarViewProps> = ({ onBack }) => {
  const today = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
  }, []);

  const todayHijri = useMemo(() => getHijriParts(today), [today]);

  const [viewYear, setViewYear] = useState<number>(todayHijri.year);
  const [viewMonth, setViewMonth] = useState<number>(todayHijri.month);

  const monthDays = useMemo(
    () => buildHijriMonthDays(viewYear, viewMonth, today),
    [viewYear, viewMonth, today]
  );

  const leadingBlankCount = monthDays[0]?.weekday ?? 0;

  const upcomingEvents = useMemo(() => {
    const milestones: Array<{ month: number; day: number; label: string }> = [
      { month: 1, day: 1, label: 'Tahun Baru Islam 1 Muharram' },
      { month: 1, day: 10, label: 'Puasa Asyura (10 Muharram)' },
      { month: 3, day: 12, label: 'Maulid Nabi Muhammad SAW' },
      { month: 7, day: 27, label: "Isra' Mi'raj" },
      { month: 8, day: 15, label: "Nisfu Sya'ban" },
      { month: 9, day: 1, label: 'Awal Ramadhan' },
      { month: 10, day: 1, label: 'Hari Raya Idul Fitri' },
      { month: 12, day: 9, label: 'Puasa Arafah' },
      { month: 12, day: 10, label: 'Hari Raya Idul Adha' },
    ];

    const results: Array<{
      label: string;
      hijriText: string;
      gregorianText: string;
      daysLeft: number;
    }> = [];

    for (const item of milestones) {
      let targetHy = todayHijri.year;
      if (
        item.month < todayHijri.month ||
        (item.month === todayHijri.month && item.day < todayHijri.day)
      ) {
        targetHy += 1;
      }
      const firstOfMonth = findFirstGregorianOfHijriMonth(targetHy, item.month);
      const targetDate = new Date(
        firstOfMonth.getFullYear(),
        firstOfMonth.getMonth(),
        firstOfMonth.getDate() + (item.day - 1),
        12,
        0,
        0
      );
      const daysLeft = Math.round((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      results.push({
        label: item.label,
        hijriText: `${item.day} ${formatHijriMonthLabel(item.month)} ${targetHy} H`,
        gregorianText: formatIndonesianDate(targetDate),
        daysLeft,
      });
    }

    return results.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 5);
  }, [today, todayHijri]);

  const goToPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    setViewYear(todayHijri.year);
    setViewMonth(todayHijri.month);
  };

  const isViewingCurrentMonth =
    viewYear === todayHijri.year && viewMonth === todayHijri.month;

  return (
    <div className="min-h-screen relative text-white pb-12">
      <header className="sticky top-0 z-30 bg-[#040D17]/60 backdrop-blur-md border-b border-amber-200/15">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-xl hover:bg-white/10 text-sm font-medium text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda</span>
          </button>
          <h1 className="text-sm sm:text-base font-semibold truncate">Kalender Hijriyah</h1>
          <div className="w-16" aria-hidden="true" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Today Banner */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/15 pb-5">
          <div className="space-y-1">
            <p className="text-xs text-amber-200/90 font-medium">Hari Ini</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              {todayHijri.day} {formatHijriMonthLabel(todayHijri.month)} {todayHijri.year} H
            </h2>
            <p className="text-xs sm:text-sm text-slate-200">
              {WEEKDAY_LONG[today.getDay()]} {getJavanesePasaran(today)}
              <span aria-hidden="true"> · </span>
              Hisab Ummul Qura
            </p>
          </div>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={jumpToToday}
              className="min-h-[44px] self-start sm:self-auto px-4 py-2 rounded-xl bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400/30 text-xs sm:text-sm font-medium text-white cursor-pointer"
            >
              Kembali ke Hari Ini
            </button>
          )}
        </section>

        {/* Interactive Monthly Grid */}
        <section
          aria-label="Kalender Bulanan Hijriyah"
          className="rounded-3xl bg-white/8 backdrop-blur-md border border-amber-200/20 p-4 sm:p-6 space-y-4"
        >
          {/* Month Header Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goToPrevMonth}
              aria-label="Bulan Hijriyah sebelumnya"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="text-center min-w-0">
              <h3 className="text-base sm:text-xl font-semibold text-amber-100 truncate">
                {formatHijriMonthLabel(viewMonth)} {viewYear} H
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {getMonthRangeLabel(monthDays)}
              </p>
            </div>

            <button
              type="button"
              onClick={goToNextMonth}
              aria-label="Bulan Hijriyah berikutnya"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] sm:text-xs font-medium text-amber-200/80 pt-1">
            {WEEKDAY_SHORT.map((dayName) => (
              <div key={dayName} className="py-1">
                {dayName}
              </div>
            ))}
          </div>

          {/* Calendar Cells */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: leadingBlankCount }).map((_, idx) => (
              <div key={`blank-${idx}`} className="min-h-[54px] sm:min-h-[64px]" aria-hidden="true" />
            ))}

            {monthDays.map((cell) => (
              <div
                key={cell.hijri.day}
                title={cell.eventTitle ?? undefined}
                className={`min-h-[56px] sm:min-h-[66px] p-1 sm:p-1.5 rounded-xl flex flex-col items-center justify-between border ${
                  cell.isToday
                    ? 'bg-emerald-600/85 border-amber-300 text-white shadow-md'
                    : 'bg-white/5 border-white/8 text-slate-100'
                }`}
              >
                <div className="w-full flex items-center justify-between px-0.5 text-[10px] leading-none">
                  <span className="text-amber-200/80 font-arabic hidden sm:inline">
                    {toArabicDigits(cell.hijri.day)}
                  </span>
                  <span className="ml-auto text-[10px] font-medium">
                    {cell.eventTitle ? '★' : cell.isAyyamulBidh ? '●' : ''}
                  </span>
                </div>

                <span className="text-sm sm:text-base font-semibold tabular-nums leading-tight">
                  {cell.hijri.day}
                </span>

                <span className="text-[9px] sm:text-[10px] text-amber-200/90 truncate max-w-full leading-none">
                  {cell.pasaran}
                </span>
              </div>
            ))}
          </div>

          {/* Legend (unboxed quiet text) */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
            <span>★ Hari Besar / Keutamaan Islam</span>
            <span>● Puasa Ayyamul Bidh (13–15 Hijriyah)</span>
          </div>
        </section>

        {/* Upcoming Islamic Holidays */}
        <section className="space-y-3">
          <h3 className="text-base font-semibold text-white">Hari Besar &amp; Ibadah Terdekat</h3>
          <div className="divide-y divide-white/12 border-t border-b border-white/12">
            {upcomingEvents.map((ev) => (
              <div key={ev.label} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{ev.label}</div>
                  <div className="text-xs text-slate-300 truncate">
                    {ev.hijriText}
                    <span aria-hidden="true"> · </span>
                    {ev.gregorianText}
                  </div>
                </div>
                <span className="text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                  {ev.daysLeft === 0 ? 'Hari ini' : `${ev.daysLeft} hari lagi`}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
