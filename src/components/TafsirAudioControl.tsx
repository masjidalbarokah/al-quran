import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';
import { isBackendAvailable, markBackendUnavailable } from '../utils/apiClient';

interface TafsirAudioControlProps {
  source: string;
  translation: string;
  tafsir: string;
  tadabbur?: string;
  externalPauseSignal?: boolean;
}

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function pickIndonesianVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
    voices.find((v) => v.lang.toLowerCase().includes('id')) ||
    null
  );
}

export const TafsirAudioControl: React.FC<TafsirAudioControlProps> = ({
  source,
  translation,
  tafsir,
  tadabbur,
  externalPauseSignal = false,
}) => {
  const quoteKey = `${source}::${tafsir.slice(0, 80)}::${tadabbur?.slice(0, 40) || ''}`;

  const [loading, setLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSpeechFallback, setIsSpeechFallback] = useState(false);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const loadedKeyRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const speechActiveRef = useRef<boolean>(false);

  const stopSpeechFallback = useCallback(() => {
    speechActiveRef.current = false;
    setSpeechPaused(false);
    setIsSpeechFallback(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const cleanupAudio = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeechFallback();

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    loadedKeyRef.current = '';
    setLoading(false);
    setIsPlaying(false);
    setHasLoaded(false);
    setCurrentTime(0);
    setDuration(0);
    setError('');
  }, [stopSpeechFallback]);

  // Reset audio state whenever the 30-minute rotating verse changes
  useEffect(() => {
    if (loadedKeyRef.current && loadedKeyRef.current !== quoteKey) {
      cleanupAudio();
    } else if (speechActiveRef.current) {
      cleanupAudio();
    } else if (!loadedKeyRef.current) {
      setError('');
    }
  }, [cleanupAudio, quoteKey]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupAudio();
      audioRef.current = null;
    };
  }, [cleanupAudio]);

  // Pause automatically if Adzan audio starts playing
  useEffect(() => {
    if (externalPauseSignal) {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      if (speechActiveRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.pause();
          setSpeechPaused(true);
          setIsPlaying(false);
        } catch {
          // ignore
        }
      }
    }
  }, [externalPauseSignal]);

  const getOrCreateAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';

      audio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(audio.duration)) {
          setDuration(audio.duration);
        }
      });
      audio.addEventListener('timeupdate', () => {
        setCurrentTime(audio.currentTime);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          setDuration(audio.duration);
        }
      });
      audio.addEventListener('play', () => setIsPlaying(true));
      audio.addEventListener('pause', () => setIsPlaying(false));
      audio.addEventListener('ended', () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
      audio.addEventListener('error', () => {
        setIsPlaying(false);
        setError('Audio tafsir gagal diputar di perangkat ini.');
      });

      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const startSpeechFallback = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setError('Pemutaran suara tafsir tidak didukung oleh browser ini.');
      return false;
    }

    const cleanTranslation = translation.replace(/[“”"]/g, '').trim();
    const scriptParts = [
      source ? `Tafsir ${source}.` : 'Tafsir ayat Al-Qur’an.',
      cleanTranslation ? `Artinya: ${cleanTranslation}.` : '',
      tafsir.trim(),
      tadabbur?.trim() ? `Tadabbur dan refleksi diri. ${tadabbur.trim()}` : '',
    ].filter(Boolean);

    const fullText = scriptParts.join(' ');
    if (!fullText) return false;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(fullText);
      utterance.lang = 'id-ID';
      utterance.rate = 0.96;
      const idVoice = pickIndonesianVoice();
      if (idVoice) utterance.voice = idVoice;

      utterance.onstart = () => {
        speechActiveRef.current = true;
        setIsSpeechFallback(true);
        setSpeechPaused(false);
        setIsPlaying(true);
      };
      utterance.onend = () => {
        speechActiveRef.current = false;
        setIsSpeechFallback(false);
        setSpeechPaused(false);
        setIsPlaying(false);
      };
      utterance.onerror = () => {
        speechActiveRef.current = false;
        setIsSpeechFallback(false);
        setSpeechPaused(false);
        setIsPlaying(false);
      };

      speechActiveRef.current = true;
      setIsSpeechFallback(true);
      setSpeechPaused(false);
      setIsPlaying(true);
      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }, [source, tafsir, tadabbur, translation]);

  const handleTogglePlay = async () => {
    if (loading) return;
    setError('');

    // Handle active Web Speech fallback play/pause/resume
    if (isSpeechFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (isPlaying) {
        window.speechSynthesis.pause();
        setSpeechPaused(true);
        setIsPlaying(false);
      } else if (speechPaused) {
        window.speechSynthesis.resume();
        setSpeechPaused(false);
        setIsPlaying(true);
      } else {
        startSpeechFallback();
      }
      return;
    }

    const audio = getOrCreateAudio();

    if (loadedKeyRef.current === quoteKey && blobUrlRef.current) {
      if (!audio.paused) {
        audio.pause();
        setIsPlaying(false);
      } else {
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setError('Tidak dapat memulai pemutaran audio.');
        }
      }
      return;
    }

    // If running statically (e.g., GitHub Pages), use browser SpeechSynthesis directly
    if (!isBackendAvailable()) {
      startSpeechFallback();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const response = await fetch('/api/quran/tafsir-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          source,
          translation,
          tafsir,
          tadabbur,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (response.status === 404 || response.status === 503 || (!response.ok && !contentType.includes('application/json'))) {
        if (response.status === 404) {
          markBackendUnavailable();
        }
        setLoading(false);
        startSpeechFallback();
        return;
      }

      if (!response.ok) {
        let errMessage = 'Gagal memuat audio tafsir.';
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload?.error) errMessage = payload.error;
        } catch {
          // keep default
        }
        throw new Error(errMessage);
      }

      const wavBlob = await response.blob();
      if (controller.signal.aborted) return;

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(wavBlob);
      blobUrlRef.current = nextUrl;
      loadedKeyRef.current = quoteKey;

      audio.src = nextUrl;
      audio.currentTime = 0;
      setHasLoaded(true);

      await audio.play();
      setIsPlaying(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!startSpeechFallback()) {
        setError(err instanceof Error ? err.message : 'Gagal memuat audio tafsir.');
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleStop = () => {
    if (isSpeechFallback) {
      stopSpeechFallback();
      setIsPlaying(false);
      return;
    }
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    if (!audioRef.current || !Number.isFinite(nextTime)) return;
    audioRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const buttonLabel = loading
    ? 'Menyiapkan audio...'
    : isPlaying
      ? 'Jeda Audio'
      : hasLoaded || speechPaused
        ? 'Lanjutkan'
        : 'Dengarkan Tafsir';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wide text-amber-300">
          <span>Tafsir Ayat</span>
          <span aria-hidden="true">·</span>
          <span>{source}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={loading}
            aria-label={buttonLabel}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-70 ${
              isPlaying
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-white/10 hover:bg-white/15 border-amber-200/30 text-amber-100'
            }`}
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : isPlaying ? (
              <Pause className="w-3.5 h-3.5 shrink-0" />
            ) : hasLoaded || speechPaused ? (
              <Play className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span>{buttonLabel}</span>
          </button>

          {isSpeechFallback && (
            <button
              type="button"
              onClick={handleStop}
              aria-label="Hentikan suara tafsir"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-amber-200/30 text-slate-200 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {hasLoaded && (
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/8 border border-amber-200/20">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Jeda' : 'Putar'}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-amber-300/20 hover:bg-amber-300/30 text-amber-200 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 1}
            step={0.1}
            value={Math.min(currentTime, duration > 0 ? duration : 1)}
            onChange={handleSeek}
            aria-label="Posisi pemutaran audio tafsir"
            className="flex-1 h-1.5 accent-amber-300 cursor-pointer"
          />

          <span className="text-[11px] font-medium text-amber-100/90 tabular-nums whitespace-nowrap shrink-0">
            {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
          </span>

          <button
            type="button"
            onClick={handleStop}
            aria-label="Hentikan audio"
            className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/10 text-slate-300 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-400/35 text-xs text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
