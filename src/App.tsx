import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import type { ActiveView, CityItem, PrayerPeriod, PrayerSchedule, WeatherData } from './types';
import { CITY_COORDINATES } from './utils/prayerUtils';
import { AtmosphericDashboard } from './components/AtmosphericDashboard';
import { MushafBahriyahView } from './components/MushafBahriyahView';
import { PrayerScheduleView } from './components/PrayerScheduleView';
import { TuntunanSholatView } from './components/TuntunanSholatView';
import { QiblaCompassView } from './components/QiblaCompassView';
import { InfaqView } from './components/InfaqView';
import { CityPickerModal } from './components/CityPickerModal';
import {
  ArahKiblatIcon,
  DzikirDoaIcon,
  InfaqIcon,
  KalenderHijriyahIcon,
  TuntunanSholatIcon,
} from './components/MenuIcons';
import { AdzanBanner } from './components/AdzanBanner';
import { IslamicSkyBackdrop } from './components/IslamicSkyBackdrop';
import { NightPanoramaBackdrop } from './components/NightPanoramaBackdrop';
import { TafsirAudioControl } from './components/TafsirAudioControl';

const DzikirDoaView = lazy(() =>
  import('./components/DzikirDoaView').then((mod) => ({ default: mod.DzikirDoaView }))
);
const HijriCalendarView = lazy(() =>
  import('./components/HijriCalendarView').then((mod) => ({ default: mod.HijriCalendarView }))
);
import {
  findMatchingPrayerToTrigger,
  loadAdzanSettings,
  markTriggered,
  PRAYER_LABELS,
  resolveAdzanAudioUrl,
  saveAdzanSettings,
  showPrayerNotification,
  syncNativeApkAdzanSchedule,
  type AdzanPlaybackState,
  type AdzanSettings,
} from './utils/adzanScheduler';

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Selected City & Coordinates
  const [cityId, setCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('selected_city_id') || '1301';
    } catch {
      return '1301';
    }
  });
  const [cityName, setCityName] = useState<string>(() => {
    try {
      return localStorage.getItem('selected_city_name') || 'KOTA JAKARTA';
    } catch {
      return 'KOTA JAKARTA';
    }
  });
  const [coords, setCoords] = useState<{ lat: number; lon: number }>({
    lat: -6.2088,
    lon: 106.8456,
  });

  const [cities, setCities] = useState<CityItem[]>([]);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);

  const [schedule, setSchedule] = useState<PrayerSchedule | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);

  // Last read Mushaf page state
  const [lastReadPage, setLastReadPage] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('mushaf_last_page'));
      return Number.isInteger(saved) && saved >= 1 && saved <= 604 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [lastReadLabel, setLastReadLabel] = useState<string>(() => {
    try {
      return localStorage.getItem('mushaf_last_label') || 'Al-Fatihah';
    } catch {
      return 'Al-Fatihah';
    }
  });

  // Global Automatic Adzan state & persistent audio element
  const [adzanSettings, setAdzanSettings] = useState<AdzanSettings>(() => loadAdzanSettings());
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [adzanPlayback, setAdzanPlayback] = useState<AdzanPlaybackState>({
    isPlaying: false,
    prayerKey: null,
    prayerLabel: '',
    prayerTime: '',
    voiceLabel: '',
    isTest: false,
    currentTime: 0,
    duration: 0,
  });

  const adzanAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);

  const getOrCreateAudio = useCallback(() => {
    if (!adzanAudioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      adzanAudioRef.current = audio;
    }
    return adzanAudioRef.current;
  }, []);

  const stopAdzanPlayback = useCallback(() => {
    const audio = adzanAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setAdzanPlayback((prev) => ({
      ...prev,
      isPlaying: false,
      currentTime: 0,
    }));
  }, []);

  const startAdzanPlayback = useCallback(
    async (prayerKey: PrayerPeriod, prayerLabel: string, prayerTime: string, isTest: boolean) => {
      const audio = getOrCreateAudio();
      const { url, voiceLabel } = resolveAdzanAudioUrl(prayerKey, adzanSettings);

      audio.pause();
      audio.src = url;
      audio.volume = adzanSettings.volume;
      audio.currentTime = 0;

      setAdzanPlayback({
        isPlaying: true,
        prayerKey,
        prayerLabel,
        prayerTime,
        voiceLabel,
        isTest,
        currentTime: 0,
        duration: 0,
      });

      try {
        await audio.play();
        audioUnlockedRef.current = true;
        setAudioUnlocked(true);
      } catch {
        setAdzanPlayback((prev) => ({ ...prev, isPlaying: false }));
      }
    },
    [adzanSettings, getOrCreateAudio]
  );

  const unlockAudioOnly = useCallback(async () => {
    if (audioUnlockedRef.current) return;
    const audio = getOrCreateAudio();
    if (!audio.paused) {
      audioUnlockedRef.current = true;
      setAudioUnlocked(true);
      return;
    }
    try {
      const prevMuted = audio.muted;
      audio.muted = true;
      audio.src = SILENT_WAV_DATA_URI;
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
      audio.muted = prevMuted;
      audioUnlockedRef.current = true;
      setAudioUnlocked(true);
    } catch {
      // Browser may still require direct button tap
    }
  }, [getOrCreateAudio]);

  const unlockAudioAndNotify = useCallback(async () => {
    await unlockAudioOnly();
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore permission prompt error
      }
    }
  }, [unlockAudioOnly]);

  // Attach audio progress/ended listeners & silent unlock on first interaction
  useEffect(() => {
    const audio = getOrCreateAudio();

    const handleTimeUpdate = () => {
      setAdzanPlayback((prev) =>
        prev.isPlaying
          ? {
              ...prev,
              currentTime: audio.currentTime || 0,
              duration: Number.isFinite(audio.duration) ? audio.duration : 0,
            }
          : prev
      );
    };

    const handleEndedOrError = () => {
      setAdzanPlayback((prev) => ({
        ...prev,
        isPlaying: false,
        currentTime: 0,
      }));
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleTimeUpdate);
    audio.addEventListener('ended', handleEndedOrError);
    audio.addEventListener('error', handleEndedOrError);

    const handleFirstGesture = () => {
      void unlockAudioOnly();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true, passive: true });

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleTimeUpdate);
      audio.removeEventListener('ended', handleEndedOrError);
      audio.removeEventListener('error', handleEndedOrError);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [getOrCreateAudio, unlockAudioOnly]);

  // Keep live volume synced while playing
  useEffect(() => {
    if (adzanAudioRef.current) {
      adzanAudioRef.current.volume = adzanSettings.volume;
    }
  }, [adzanSettings.volume]);

  const handleUpdateAdzanSettings = useCallback((next: AdzanSettings) => {
    setAdzanSettings(next);
    saveAdzanSettings(next);
  }, []);

  // Sync Capacitor APK native local notifications when schedule or settings change
  useEffect(() => {
    void syncNativeApkAdzanSchedule(schedule, adzanSettings, cityName);
  }, [schedule, adzanSettings, cityName]);

  // Check every second if any enabled prayer time has just arrived
  useEffect(() => {
    if (!schedule || !adzanSettings.masterEnabled) return;

    const checkPrayerTrigger = () => {
      const match = findMatchingPrayerToTrigger(schedule, adzanSettings, new Date());
      if (!match) return;
      markTriggered(match.triggerId);
      void showPrayerNotification(match.label, match.time, cityName);
      void startAdzanPlayback(match.key, match.label, match.time, false);
    };

    checkPrayerTrigger();
    const timer = window.setInterval(checkPrayerTrigger, 1000);
    return () => window.clearInterval(timer);
  }, [schedule, adzanSettings, cityName, startAdzanPlayback]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Fetch city list once
  useEffect(() => {
    fetch('/api/cities')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.cities)) {
          setCities(data.cities);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch prayer times whenever cityId changes
  useEffect(() => {
    fetch(`/api/prayer-times?cityId=${encodeURIComponent(cityId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.jadwal) {
          setSchedule(data as PrayerSchedule);
        }
      })
      .catch(() => {});
  }, [cityId]);

  // Fetch weather whenever coordinates change
  useEffect(() => {
    fetch(`/api/weather?lat=${coords.lat}&lon=${coords.lon}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.temperature === 'number') {
          setWeather(data as WeatherData);
        }
      })
      .catch(() => {});
  }, [coords.lat, coords.lon]);

  // Initial gentle geolocation attempt for accurate local weather & Qibla
  const detectGpsLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        setDetectingGps(false);
      },
      () => {
        setDetectingGps(false);
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, []);

  useEffect(() => {
    detectGpsLocation();
  }, [detectGpsLocation]);

  const handleSelectCity = (city: CityItem) => {
    setCityId(city.id);
    setCityName(city.lokasi);
    try {
      localStorage.setItem('selected_city_id', city.id);
      localStorage.setItem('selected_city_name', city.lokasi);
    } catch {
      // ignore
    }
    const mapped = CITY_COORDINATES[city.id];
    if (mapped) {
      setCoords({ lat: mapped.lat, lon: mapped.lon });
    }
  };

  const navigateTo = (view: ActiveView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMushafPageChange = useCallback((pageNum: number, label: string) => {
    setLastReadPage(pageNum);
    setLastReadLabel(label);
    try {
      localStorage.setItem('mushaf_last_page', String(pageNum));
      localStorage.setItem('mushaf_last_label', label);
    } catch {
      // ignore
    }
  }, []);

  const gridMenuItems: Array<{
    id: ActiveView;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'quran',
      title: 'Al-Qur’an',
      subtitle: 'Mushaf Standar Bahriyah',
      icon: (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white shadow-sm ring-1.5 ring-amber-400/80 p-0.5 overflow-hidden flex items-center justify-center shrink-0">
          <img
            src="/assets/aistudio/image_e1126909.png"
            alt="Ikon Al-Qur’an"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain scale-[1.03]"
          />
        </div>
      ),
    },
    {
      id: 'prayer',
      title: 'Waktu Sholat',
      subtitle: 'Jadwal Harian & Bulanan',
      icon: (
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white shadow-sm ring-1.5 ring-amber-400/80 overflow-hidden flex items-center justify-center shrink-0">
          <img
            src="/assets/aistudio/image_11bd4869.png"
            alt="Ikon Waktu Sholat"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.06]"
          />
        </div>
      ),
    },
    {
      id: 'guide',
      title: 'Tuntunan Sholat',
      subtitle: 'Wudhu, Gerakan & Bacaan',
      icon: <TuntunanSholatIcon className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm shrink-0" />,
    },
    {
      id: 'qibla',
      title: 'Arah Kiblat',
      subtitle: 'Kompas & Derajat Ka’bah',
      icon: <ArahKiblatIcon className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm shrink-0" />,
    },
    {
      id: 'dzikir',
      title: 'Dzikir & Doa',
      subtitle: 'Pagi, Petang & Tasbih',
      icon: <DzikirDoaIcon className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm shrink-0" />,
    },
    {
      id: 'hijri',
      title: 'Kalender Hijriyah',
      subtitle: 'Hari Besar & Puasa Sunnah',
      icon: <KalenderHijriyahIcon className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm shrink-0" />,
    },
    {
      id: 'infaq',
      title: 'Infaq',
      subtitle: 'Masjid Al-Barokah',
      icon: <InfaqIcon className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-sm shrink-0" />,
    },
  ];

  const handleTestAdzan = useCallback(
    (prayerKey: PrayerPeriod) => {
      const label = PRAYER_LABELS[prayerKey];
      const time = schedule?.jadwal?.[prayerKey] || '12:00';
      void startAdzanPlayback(prayerKey, label, time, true);
    },
    [schedule, startAdzanPlayback]
  );

  const renderActiveView = () => {
    if (activeView === 'quran') {
      return (
        <MushafBahriyahView
          initialPage={lastReadPage}
          onPageChange={handleMushafPageChange}
          onBack={() => navigateTo('home')}
        />
      );
    }

    if (activeView === 'prayer') {
      return (
        <>
          <PrayerScheduleView
            schedule={schedule}
            cityId={cityId}
            cityName={cityName}
            adzanSettings={adzanSettings}
            adzanPlayback={adzanPlayback}
            audioUnlocked={audioUnlocked}
            onUpdateAdzanSettings={handleUpdateAdzanSettings}
            onUnlockAudioAndNotify={unlockAudioAndNotify}
            onTestAdzan={handleTestAdzan}
            onStopAdzan={stopAdzanPlayback}
            onOpenCityPicker={() => setCityPickerOpen(true)}
            onBack={() => navigateTo('home')}
          />
          <CityPickerModal
            open={cityPickerOpen}
            cities={cities}
            selectedCityId={cityId}
            onSelect={handleSelectCity}
            onDetectGps={detectGpsLocation}
            detectingGps={detectingGps}
            onClose={() => setCityPickerOpen(false)}
          />
        </>
      );
    }

    if (activeView === 'guide') {
      return <TuntunanSholatView onBack={() => navigateTo('home')} />;
    }

    if (activeView === 'qibla') {
      return (
        <QiblaCompassView
          lat={coords.lat}
          lon={coords.lon}
          locationLabel={cityName}
          onDetectGps={detectGpsLocation}
          onBack={() => navigateTo('home')}
        />
      );
    }

    if (activeView === 'dzikir') {
      return (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm text-amber-100">
              Memuat Dzikir &amp; Doa...
            </div>
          }
        >
          <DzikirDoaView onBack={() => navigateTo('home')} />
        </Suspense>
      );
    }

    if (activeView === 'hijri') {
      return (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm text-amber-100">
              Memuat Kalender Hijriyah...
            </div>
          }
        >
          <HijriCalendarView onBack={() => navigateTo('home')} />
        </Suspense>
      );
    }

    if (activeView === 'infaq') {
      return <InfaqView onBack={() => navigateTo('home')} />;
    }

    return (
      <>
        <AtmosphericDashboard
          schedule={schedule}
          weather={weather}
          cityName={cityName}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          onOpenCityPicker={() => setCityPickerOpen(true)}
          onOpenPrayerDetail={() => navigateTo('prayer')}
        >
          {(activeQuote) => (
            /* Lower Half: 3-Per-Row Menu Grid (7 Menus + Last Read Shortcut right after Infaq) + Active Verse Tafsir */
            <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-6 sm:py-6 flex flex-col justify-between gap-4">
              <section aria-label="Menu Aplikasi">
                {/* 3-Column Menu Grid: 3+3 Menus, then Infaq + Catatan Terakhir Dibaca on Row 3 */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3 items-stretch">
                  {gridMenuItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className="group w-full min-h-[76px] sm:min-h-[64px] px-1.5 py-2.5 sm:px-3 sm:py-2.5 flex flex-col sm:flex-row items-center sm:justify-between justify-center gap-1.5 sm:gap-2.5 rounded-xl border-b border-amber-200/15 hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer text-center sm:text-left"
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 min-w-0 w-full sm:w-auto">
                        <div className="transition-transform duration-200 group-hover:scale-105 shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0 w-full sm:w-auto">
                          <div className="text-[11px] sm:text-sm md:text-base font-semibold tracking-tight text-white drop-shadow-sm leading-tight">
                            {item.title}
                          </div>
                          <div className="hidden sm:block text-[11px] text-amber-100/80 truncate leading-snug">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="hidden md:block w-4 h-4 text-amber-300/85 group-hover:text-amber-200 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}

                  {/* Catatan Terakhir Dibaca placed immediately after Infaq as the final item on Row 3 */}
                  <div
                    aria-label="Terakhir Dibaca"
                    className="col-span-2 h-full rounded-2xl bg-white/10 backdrop-blur-md border border-amber-200/25 shadow-lg px-3 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-2.5 sm:gap-3 min-w-0"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-300/15 border border-amber-200/25 text-amber-200 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] sm:text-xs text-amber-100/80 truncate">
                          Terakhir Dibaca
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-white truncate">
                          {lastReadLabel} · Hal. {lastReadPage}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateTo('quran')}
                      className="min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-400/30 text-white text-[11px] sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <span className="sm:hidden">Lanjut</span>
                      <span className="hidden sm:inline">Lanjutkan Membaca</span>
                    </button>
                  </div>
                </div>
              </section>

              <div className="space-y-3">

                {/* Tafsir Lengkap & Tadabbur / Refleksi Diri */}
                <section
                  aria-label="Tafsir Ayat dan Tadabbur"
                  className="px-2 sm:px-3 pt-1 pb-2 text-left space-y-3"
                >
                  <div>
                    <TafsirAudioControl
                      source={activeQuote.source}
                      translation={activeQuote.translation}
                      tafsir={activeQuote.tafsir}
                      tadabbur={activeQuote.tadabbur}
                      externalPauseSignal={adzanPlayback.isPlaying}
                    />
                    <p className="mt-2 text-xs sm:text-sm text-slate-100/95 leading-relaxed whitespace-pre-line">
                      {activeQuote.tafsir}
                    </p>
                  </div>

                  {activeQuote.tadabbur && (
                    <div className="pt-2.5 border-t border-amber-200/15">
                      <div className="text-[11px] sm:text-xs font-semibold tracking-wide text-emerald-300">
                        Tadabbur &amp; Refleksi Diri
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-amber-50/90 leading-relaxed italic">
                        {activeQuote.tadabbur}
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </main>
          )}
        </AtmosphericDashboard>

        <CityPickerModal
          open={cityPickerOpen}
          cities={cities}
          selectedCityId={cityId}
          onSelect={handleSelectCity}
          onDetectGps={detectGpsLocation}
          detectingGps={detectingGps}
          onClose={() => setCityPickerOpen(false)}
        />
      </>
    );
  };

  return (
    <>
      {activeView !== 'home' && activeView !== 'quran' ? (
        <NightPanoramaBackdrop />
      ) : (
        <IslamicSkyBackdrop />
      )}
      {renderActiveView()}
      <AdzanBanner playback={adzanPlayback} cityName={cityName} onStop={stopAdzanPlayback} />
    </>
  );
}
