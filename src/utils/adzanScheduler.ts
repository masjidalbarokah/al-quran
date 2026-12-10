import type { PrayerPeriod, PrayerSchedule } from '../types';
import { assetUrl } from './assetUrl';

export type AdzanVoice = 'makkah' | 'alafasy';

export interface AdzanSettings {
  masterEnabled: boolean;
  prayers: Record<PrayerPeriod, boolean>;
  voice: AdzanVoice;
  useFajrSpecial: boolean;
  volume: number;
}

export interface AdzanPlaybackState {
  isPlaying: boolean;
  prayerKey: PrayerPeriod | null;
  prayerLabel: string;
  prayerTime: string;
  voiceLabel: string;
  isTest: boolean;
  currentTime: number;
  duration: number;
}

export const ADZAN_STORAGE_KEY = 'adzan_settings_v1';
const LEGACY_REMINDER_KEY = 'prayer_reminders';
const LAST_TRIGGERED_KEY = 'adzan_last_triggered_v1';

export const PRAYER_LABELS: Record<PrayerPeriod, string> = {
  subuh: 'Subuh',
  dzuhur: 'Dzuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya: 'Isya',
};

export const ADZAN_AUDIO_SOURCES = {
  makkah: assetUrl('/audio/adzan-makkah.mp3'),
  alafasy: assetUrl('/audio/adzan-alafasy.mp3'),
  subuh: assetUrl('/audio/adzan-subuh.mp3'),
} as const;

export function loadAdzanSettings(): AdzanSettings {
  const defaultPrayers: Record<PrayerPeriod, boolean> = {
    subuh: true,
    dzuhur: true,
    ashar: true,
    maghrib: true,
    isya: true,
  };

  try {
    const raw = localStorage.getItem(ADZAN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdzanSettings>;
      return {
        masterEnabled: typeof parsed.masterEnabled === 'boolean' ? parsed.masterEnabled : true,
        prayers: {
          subuh: parsed.prayers?.subuh ?? true,
          dzuhur: parsed.prayers?.dzuhur ?? true,
          ashar: parsed.prayers?.ashar ?? true,
          maghrib: parsed.prayers?.maghrib ?? true,
          isya: parsed.prayers?.isya ?? true,
        },
        voice: parsed.voice === 'alafasy' ? 'alafasy' : 'makkah',
        useFajrSpecial: typeof parsed.useFajrSpecial === 'boolean' ? parsed.useFajrSpecial : true,
        volume:
          typeof parsed.volume === 'number' && parsed.volume >= 0.1 && parsed.volume <= 1
            ? parsed.volume
            : 0.9,
      };
    }

    // Migrate legacy reminder toggles if present
    const legacyRaw = localStorage.getItem(LEGACY_REMINDER_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Record<string, boolean>;
      const hasAnyLegacy = Object.keys(legacy).length > 0;
      if (hasAnyLegacy) {
        return {
          masterEnabled: true,
          prayers: {
            subuh: legacy.subuh ?? true,
            dzuhur: legacy.dzuhur ?? true,
            ashar: legacy.ashar ?? true,
            maghrib: legacy.maghrib ?? true,
            isya: legacy.isya ?? true,
          },
          voice: 'makkah',
          useFajrSpecial: true,
          volume: 0.9,
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    masterEnabled: true,
    prayers: defaultPrayers,
    voice: 'makkah',
    useFajrSpecial: true,
    volume: 0.9,
  };
}

export function saveAdzanSettings(settings: AdzanSettings): void {
  try {
    localStorage.setItem(ADZAN_STORAGE_KEY, JSON.stringify(settings));
    localStorage.setItem(LEGACY_REMINDER_KEY, JSON.stringify(settings.prayers));
  } catch {
    // ignore
  }
}

export function resolveAdzanAudioUrl(
  prayerKey: PrayerPeriod | null,
  settings: AdzanSettings
): { url: string; voiceLabel: string } {
  if (prayerKey === 'subuh' && settings.useFajrSpecial) {
    return {
      url: ADZAN_AUDIO_SOURCES.subuh,
      voiceLabel: 'Adzan Subuh (Khusus Fajar)',
    };
  }
  if (settings.voice === 'alafasy') {
    return {
      url: ADZAN_AUDIO_SOURCES.alafasy,
      voiceLabel: 'Syaikh Mishary Rashid Alafasy',
    };
  }
  return {
    url: ADZAN_AUDIO_SOURCES.makkah,
    voiceLabel: 'Adzan Masjidil Haram Makkah',
  };
}

export function getTodayDateStamp(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function getCurrentHHMM(now: Date): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function findMatchingPrayerToTrigger(
  schedule: PrayerSchedule | null,
  settings: AdzanSettings,
  now: Date
): { key: PrayerPeriod; label: string; time: string; triggerId: string } | null {
  if (!schedule?.jadwal || !settings.masterEnabled) return null;

  const hhmm = getCurrentHHMM(now);
  const dateStamp = getTodayDateStamp(now);
  const keys: PrayerPeriod[] = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];

  for (const key of keys) {
    if (!settings.prayers[key]) continue;
    const targetTime = schedule.jadwal[key];
    if (!targetTime) continue;
    if (targetTime.slice(0, 5) === hhmm) {
      const triggerId = `${dateStamp}_${key}`;
      if (wasAlreadyTriggered(triggerId)) {
        return null;
      }
      return {
        key,
        label: PRAYER_LABELS[key],
        time: targetTime,
        triggerId,
      };
    }
  }

  return null;
}

export function wasAlreadyTriggered(triggerId: string): boolean {
  try {
    return localStorage.getItem(LAST_TRIGGERED_KEY) === triggerId;
  } catch {
    return false;
  }
}

export function markTriggered(triggerId: string): void {
  try {
    localStorage.setItem(LAST_TRIGGERED_KEY, triggerId);
  } catch {
    // ignore
  }
}

/**
 * Bridge readiness for future Capacitor Android APK packaging.
 * On web browsers this safely checks and no-ops; when bundled into an Android APK
 * with `@capacitor/local-notifications`, it registers exact prayer alarms so Adzan
 * fires even when the screen is locked or app is closed.
 */
interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    LocalNotifications?: {
      requestPermissions?: () => Promise<{ display?: string }>;
      createChannel?: (opts: Record<string, unknown>) => Promise<void>;
      cancel?: (opts: { notifications: Array<{ id: number }> }) => Promise<void>;
      schedule?: (opts: { notifications: Array<Record<string, unknown>> }) => Promise<void>;
    };
  };
}

export function isCapacitorNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function syncNativeApkAdzanSchedule(
  schedule: PrayerSchedule | null,
  settings: AdzanSettings,
  cityName: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !schedule?.jadwal) return false;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const plugin = cap?.Plugins?.LocalNotifications;
  if (!cap?.isNativePlatform?.() || !plugin?.schedule) return false;

  const ids = [101, 102, 103, 104, 105];
  try {
    await plugin.cancel?.({ notifications: ids.map((id) => ({ id })) });
    if (!settings.masterEnabled) return true;

    await plugin.createChannel?.({
      id: 'adzan_channel',
      name: 'Adzan Waktu Sholat',
      description: 'Notifikasi suara adzan otomatis saat masuk waktu sholat',
      importance: 5,
      visibility: 1,
      sound: settings.voice === 'alafasy' ? 'adzan_alafasy.mp3' : 'adzan_makkah.mp3',
      vibration: true,
    });

    const now = new Date();
    const keys: PrayerPeriod[] = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
    const notifications: Array<Record<string, unknown>> = [];

    keys.forEach((key, idx) => {
      if (!settings.prayers[key]) return;
      const timeStr = schedule.jadwal[key];
      const [hStr, mStr] = timeStr.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      if (!Number.isFinite(h) || !Number.isFinite(m)) return;

      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
      if (at.getTime() <= now.getTime()) {
        at.setDate(at.getDate() + 1);
      }

      const soundFile =
        key === 'subuh' && settings.useFajrSpecial
          ? 'adzan_subuh.mp3'
          : settings.voice === 'alafasy'
          ? 'adzan_alafasy.mp3'
          : 'adzan_makkah.mp3';

      notifications.push({
        id: ids[idx],
        title: `Waktu Sholat ${PRAYER_LABELS[key]} (${timeStr})`,
        body: `Telah masuk waktu ${PRAYER_LABELS[key]} untuk wilayah ${cityName}.`,
        channelId: 'adzan_channel',
        sound: soundFile,
        schedule: {
          at,
          allowWhileIdle: true,
          repeats: true,
          every: 'day',
        },
      });
    });

    if (notifications.length > 0) {
      await plugin.schedule({ notifications });
    }
    return true;
  } catch {
    return false;
  }
}

export async function showPrayerNotification(
  prayerLabel: string,
  prayerTime: string,
  cityName: string
): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification(`Waktu Sholat ${prayerLabel} (${prayerTime})`, {
      body: `Hayya 'alash-shalah · Telah masuk waktu ${prayerLabel} untuk ${cityName}.`,
      icon: assetUrl('/assets/aistudio/image_11bd4869.png'),
      tag: `adzan_${prayerLabel}`,
    });
  } catch {
    // ignore browser notification error
  }
}
