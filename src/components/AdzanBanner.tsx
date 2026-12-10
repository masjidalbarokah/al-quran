import React from 'react';
import { Square, Volume2 } from 'lucide-react';
import type { AdzanPlaybackState } from '../utils/adzanScheduler';

interface AdzanBannerProps {
  playback: AdzanPlaybackState;
  cityName: string;
  onStop: () => void;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AdzanBanner: React.FC<AdzanBannerProps> = ({ playback, cityName, onStop }) => {
  if (!playback.isPlaying) return null;

  const progress =
    playback.duration > 0 ? Math.min(100, (playback.currentTime / playback.duration) * 100) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 z-50 max-w-xl mx-auto rounded-2xl islamic-emerald-glass text-white p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5 text-amber-300 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-amber-300 uppercase tracking-wider truncate">
              {playback.isTest
                ? `Uji Coba Adzan · ${playback.prayerLabel}`
                : `Waktu Sholat ${playback.prayerLabel} (${playback.prayerTime})`}
            </div>
            <div className="text-sm sm:text-base font-semibold text-white truncate">
              {playback.voiceLabel}
            </div>
            <div className="text-xs text-emerald-200/90 truncate">
              {cityName} · {formatSeconds(playback.currentTime)} / {formatSeconds(playback.duration)}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onStop}
          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>Hentikan</span>
        </button>
      </div>

      <div className="mt-3 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
