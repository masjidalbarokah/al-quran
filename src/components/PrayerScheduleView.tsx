import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import type { MonthlyPrayerDay, PrayerPeriod, PrayerSchedule } from '../types';
import { getPrayerStatus } from '../utils/prayerUtils';
import type { AdzanPlaybackState, AdzanSettings, AdzanVoice } from '../utils/adzanScheduler';
import { isCapacitorNativeAndroid } from '../utils/adzanScheduler';

interface PrayerScheduleViewProps {
  schedule: PrayerSchedule | null;
  cityId: string;
  cityName: string;
  adzanSettings: AdzanSettings;
  adzanPlayback: AdzanPlaybackState;
  audioUnlocked: boolean;
  onUpdateAdzanSettings: (next: AdzanSettings) => void;
  onUnlockAudioAndNotify: () => Promise<void>;
  onTestAdzan: (prayerKey: PrayerPeriod) => void;
  onStopAdzan: () => void;
  onOpenCityPicker: () => void;
  onBack: () => void;
}

const FARDHU_KEYS = new Set<string>(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya']);

export const PrayerScheduleView: React.FC<PrayerScheduleViewProps> = ({
  schedule,
  cityId,
  cityName,
  adzanSettings,
  adzanPlayback,
  audioUnlocked,
  onUpdateAdzanSettings,
  onUnlockAudioAndNotify,
  onTestAdzan,
  onStopAdzan,
  onOpenCityPicker,
  onBack,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [monthlyDays, setMonthlyDays] = useState<MonthlyPrayerDay[]>([]);
  const [loadingMonth, setLoadingMonth] = useState(false);

  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingMonth(true);
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    fetch(`/api/prayer-month?cityId=${encodeURIComponent(cityId)}&year=${year}&month=${month}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.jadwal)) {
          setMonthlyDays(data.jadwal);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMonth(false);
      });
    return () => {
      active = false;
    };
  }, [cityId]);

  const status = getPrayerStatus(schedule, now);
  const j = schedule?.jadwal;
  const isNativeAndroid = isCapacitorNativeAndroid();

  const dailyList = [
    { key: 'imsak', label: 'Imsak', time: j?.imsak ?? '04:05', fardhu: false },
    { key: 'subuh', label: 'Subuh', time: j?.subuh ?? '04:15', fardhu: true },
    { key: 'terbit', label: 'Terbit', time: j?.terbit ?? '05:30', fardhu: false },
    { key: 'dhuha', label: 'Dhuha', time: j?.dhuha ?? '05:58', fardhu: false },
    { key: 'dzuhur', label: 'Dzuhur', time: j?.dzuhur ?? '11:50', fardhu: true },
    { key: 'ashar', label: 'Ashar', time: j?.ashar ?? '15:10', fardhu: true },
    { key: 'maghrib', label: 'Maghrib', time: j?.maghrib ?? '18:00', fardhu: true },
    { key: 'isya', label: 'Isya', time: j?.isya ?? '19:12', fardhu: true },
  ];

  const handleToggleMaster = () => {
    onUpdateAdzanSettings({
      ...adzanSettings,
      masterEnabled: !adzanSettings.masterEnabled,
    });
  };

  const handleTogglePrayerAdzan = async (key: PrayerPeriod) => {
    const nextEnabled = !adzanSettings.prayers[key];
    if (nextEnabled) {
      await onUnlockAudioAndNotify();
      if (typeof Notification !== 'undefined') {
        setNotifPerm(Notification.permission);
      }
    }
    onUpdateAdzanSettings({
      ...adzanSettings,
      prayers: {
        ...adzanSettings.prayers,
        [key]: nextEnabled,
      },
    });
  };

  const handleSelectVoice = (voice: AdzanVoice) => {
    onUpdateAdzanSettings({
      ...adzanSettings,
      voice,
    });
  };

  const handleActivateAudio = async () => {
    await onUnlockAudioAndNotify();
    if (typeof Notification !== 'undefined') {
      setNotifPerm(Notification.permission);
    }
  };

  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  return (
    <div className="min-h-screen relative text-white pb-24">
      <header className="sticky top-0 z-30 bg-[#040D17]/55 backdrop-blur-md border-b border-amber-200/15">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-xl hover:bg-white/10 text-sm font-medium text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Beranda</span>
          </button>
          <h1 className="text-sm sm:text-base font-semibold truncate">Waktu Sholat</h1>
          <button
            type="button"
            onClick={onOpenCityPicker}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-amber-200/25 text-amber-200 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span className="max-w-[120px] truncate">{cityName}</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-7">
        {/* Highlight Next Prayer Summary (Frameless) */}
        <section className="pb-6 border-b border-amber-200/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="text-xs text-amber-100/85 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>{j?.tanggal || 'Jadwal Hari Ini'}</span>
              <span aria-hidden="true">·</span>
              <span>{schedule?.daerah || 'Indonesia'}</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1 drop-shadow-sm">
              Menjelang {status.nextPrayerName}
            </h2>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-xs text-amber-100/80">Waktu Sholat Berikutnya</div>
            <div className="text-3xl sm:text-4xl font-semibold tabular-nums text-amber-300 drop-shadow-sm">
              {status.nextPrayerTime}
            </div>
          </div>
        </section>

        {/* Adzan Otomatis Settings (Cardless) */}
        <section className="pb-6 border-b border-amber-200/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Volume2 className="w-5 h-5 text-amber-300 mt-1 shrink-0" />
              <div>
                <h3 className="text-base font-semibold">Adzan Otomatis</h3>
                <p className="text-xs text-slate-200/85 mt-0.5 leading-relaxed">
                  {isNativeAndroid
                    ? 'Terhubung dengan penjadwalan alarm latar belakang Android APK.'
                    : 'Audio adzan berbunyi otomatis saat masuk waktu sholat ketika aplikasi terbuka, dan siap untuk alarm latar belakang APK Android.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMaster}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
                adzanSettings.masterEnabled
                  ? 'bg-emerald-700/80 hover:bg-emerald-700 border-emerald-400/40 text-white'
                  : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
              }`}
            >
              {adzanSettings.masterEnabled ? 'Adzan Otomatis Aktif' : 'Adzan Nonaktif'}
            </button>
          </div>

          {(!audioUnlocked || notifPerm !== 'granted') && !isNativeAndroid && (
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-2 border-amber-300/70 pl-3.5">
              <div className="text-xs text-amber-100/90 leading-relaxed">
                Ketuk tombol di samping sekali agar browser mengizinkan suara adzan otomatis &amp;
                notifikasi waktu sholat.
              </div>
              <button
                type="button"
                onClick={handleActivateAudio}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-500/85 hover:bg-amber-500 text-slate-950 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Izinkan Audio &amp; Notifikasi
              </button>
            </div>
          )}

          {audioUnlocked && notifPerm === 'granted' && (
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Audio browser &amp; notifikasi waktu sholat sudah siap.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-200/90">Pilihan Suara Muadzin</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectVoice('makkah')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                    adzanSettings.voice === 'makkah'
                      ? 'bg-emerald-700/65 text-amber-100 border-amber-300/65'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/20'
                  }`}
                >
                  <div>Adzan Makkah</div>
                  <div className="text-[10px] opacity-80">Masjidil Haram</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectVoice('alafasy')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                    adzanSettings.voice === 'alafasy'
                      ? 'bg-emerald-700/65 text-amber-100 border-amber-300/65'
                      : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/20'
                  }`}
                >
                  <div>Mishary Alafasy</div>
                  <div className="text-[10px] opacity-80">Kuwait</div>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center justify-between gap-3 py-1 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-white">Adzan Khusus Subuh</div>
                  <div className="text-[11px] text-slate-300/85">
                    Lafadz Ash-shalatu khairum minan-naum
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={adzanSettings.useFajrSpecial}
                  onChange={(e) =>
                    onUpdateAdzanSettings({
                      ...adzanSettings,
                      useFajrSpecial: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-amber-400 cursor-pointer"
                />
              </label>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-200 whitespace-nowrap">
                  Volume {Math.round(adzanSettings.volume * 100)}%
                </span>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={Math.round(adzanSettings.volume * 100)}
                  onChange={(e) =>
                    onUpdateAdzanSettings({
                      ...adzanSettings,
                      volume: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                  aria-label="Volume suara adzan"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {adzanPlayback.isPlaying ? (
              <button
                type="button"
                onClick={onStopAdzan}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Hentikan Suara Adzan</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onTestAdzan('dzuhur')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700/80 hover:bg-emerald-700 border border-emerald-400/35 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tes Adzan Reguler</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTestAdzan('subuh')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500/85 hover:bg-amber-500 text-slate-950 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Tes Adzan Subuh</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Daily Prayer Times List (Cardless) */}
        <section className="pb-6 border-b border-amber-200/20 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold">Jadwal Harian · {cityName}</h3>
            <span className="text-xs text-amber-100/80">Ketuk lonceng untuk aktifkan adzan</span>
          </div>
          <div className="divide-y divide-amber-200/15">
            {dailyList.map((item) => {
              const isNext = item.key === status.nextPrayerKey;
              const isFardhu = FARDHU_KEYS.has(item.key);
              const fardhuKey = item.key as PrayerPeriod;
              const isAdzanOn = isFardhu && adzanSettings.masterEnabled && adzanSettings.prayers[fardhuKey];

              return (
                <div
                  key={item.key}
                  className={`py-3.5 px-2 flex items-center justify-between gap-4 rounded-xl transition-colors ${
                    isNext ? 'bg-amber-300/10' : ''
                  }`}
                >
                  <div>
                    <div className="text-sm sm:text-base font-semibold flex items-center gap-2">
                      <span>{item.label}</span>
                      {isNext && (
                        <span className="text-xs font-medium text-amber-300">· Berikutnya</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-300/85">
                      {item.fardhu
                        ? isAdzanOn
                          ? 'Sholat Fardhu · Adzan Aktif'
                          : 'Sholat Fardhu · Adzan Senyap'
                        : 'Waktu Pendukung'}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-lg sm:text-xl font-semibold tabular-nums text-amber-100">
                      {item.time}
                    </span>
                    {isFardhu ? (
                      <button
                        type="button"
                        onClick={() => handleTogglePrayerAdzan(fardhuKey)}
                        aria-label={`Atur adzan otomatis ${item.label}`}
                        className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                          isAdzanOn
                            ? 'bg-emerald-700/75 border-amber-300/50 text-amber-300'
                            : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {isAdzanOn ? (
                          <Bell className="w-4 h-4" />
                        ) : (
                          <BellOff className="w-4 h-4" />
                        )}
                      </button>
                    ) : (
                      <div className="w-[44px]" aria-hidden="true" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Monthly Schedule Table (Cardless) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-300" />
              <h3 className="text-base font-semibold">Jadwal Sholat Satu Bulan</h3>
            </div>
            <span className="text-xs text-amber-100/80">
              {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(now)}
            </span>
          </div>

          {loadingMonth ? (
            <div className="py-8 text-center text-sm text-slate-200/85">
              Memuat jadwal bulanan Kemenag RI...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="border-b border-amber-200/25 text-amber-200">
                  <tr>
                    <th className="py-3 px-3 font-semibold whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Imsak</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Subuh</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Dzuhur</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Ashar</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Maghrib</th>
                    <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Isya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 tabular-nums text-slate-100">
                  {monthlyDays.map((row) => {
                    const isToday = row.date === todayIso;
                    return (
                      <tr
                        key={row.date}
                        className={
                          isToday ? 'bg-amber-300/15 font-semibold text-amber-100' : 'hover:bg-white/5'
                        }
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">{row.tanggal}</td>
                        <td className="py-2.5 px-2.5">{row.imsak}</td>
                        <td className="py-2.5 px-2.5">{row.subuh}</td>
                        <td className="py-2.5 px-2.5">{row.dzuhur}</td>
                        <td className="py-2.5 px-2.5">{row.ashar}</td>
                        <td className="py-2.5 px-2.5">{row.maghrib}</td>
                        <td className="py-2.5 px-2.5">{row.isya}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
