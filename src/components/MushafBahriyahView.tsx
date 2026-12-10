import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Navigation,
  Pause,
  Play,
  Search,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { BookmarkItem, QuranChapter, QuranPageData, QuranVerse, QuranWord } from '../types';
import { JUZ_LIST } from '../data/juzData';
import { toArabicDigits } from '../utils/prayerUtils';

interface MushafBahriyahViewProps {
  onBack: () => void;
  initialPage?: number;
  onPageChange?: (page: number, label: string) => void;
}

type PaperTheme = 'ivory' | 'light' | 'night';
type SwipeMode = 'rtl' | 'ltr';
type DrawerTab = 'surah' | 'juz' | 'bookmark' | 'settings';

interface LineToken {
  word: QuranWord;
  verseKey: string;
  verseNumber: number;
  surahId: number;
}

type ChapterMetaMap = Record<number, { versesCount: number; revelationPlace: string }>;

type LineSlot =
  | {
      type: 'surah-header';
      surahId: number;
      surahNameArabic: string;
      surahName: string;
      versesCount?: number;
      revelationPlace?: string;
    }
  | { type: 'bismillah' }
  | { type: 'tokens'; tokens: LineToken[]; isCentered: boolean };

// Client-side cache so swiping between prefetched pages is instantaneous
const pageMemoryCache = new Map<number, QuranPageData>();
// Memoized row font sizes so underlay/revisited pages lay out in <1ms without reflow loops
const rowFontFitCache = new Map<string, number>();

function buildBahriyahLines(
  pageData: QuranPageData,
  chapterMetaMap?: ChapterMetaMap
): Record<number, LineSlot[]> {
  const rows: Record<number, LineSlot[]> = {};
  const lineTokens: Record<number, LineToken[]> = {};
  for (let i = 1; i <= 15; i++) {
    rows[i] = [];
    lineTokens[i] = [];
  }

  const isCenteredPage = pageData.pageNumber === 1 || pageData.pageNumber >= 602;

  for (const verse of pageData.verses) {
    const validLines = verse.words
      .map((w) => w.lineNumber)
      .filter((ln) => ln >= 1 && ln <= 15);
    const firstLine = validLines.length > 0 ? Math.min(...validLines) : 1;

    if (verse.verseNumber === 1) {
      const meta = chapterMetaMap?.[verse.surahId];
      const surahHeaderSlot: Extract<LineSlot, { type: 'surah-header' }> = {
        type: 'surah-header',
        surahId: verse.surahId,
        surahNameArabic: verse.surahNameArabic,
        surahName: verse.surahName,
        versesCount: verse.versesCount ?? meta?.versesCount,
        revelationPlace: verse.revelationPlace ?? meta?.revelationPlace,
      };
      if (verse.surahId === 1) {
        rows[1].push(surahHeaderSlot);
      } else if (verse.bismillahPre) {
        const headerLine = Math.max(1, firstLine - 2);
        const bismillahLine = Math.max(1, firstLine - 1);
        rows[headerLine].push(surahHeaderSlot);
        rows[bismillahLine].push({ type: 'bismillah' });
      } else {
        const headerLine = Math.max(1, firstLine - 1);
        rows[headerLine].push(surahHeaderSlot);
      }
    }

    for (const w of verse.words) {
      const ln = w.lineNumber >= 1 && w.lineNumber <= 15 ? w.lineNumber : 1;
      lineTokens[ln].push({
        word: w,
        verseKey: verse.verseKey,
        verseNumber: verse.verseNumber,
        surahId: verse.surahId,
      });
    }
  }

  for (let i = 1; i <= 15; i++) {
    if (lineTokens[i].length > 0) {
      rows[i].push({
        type: 'tokens',
        tokens: lineTokens[i],
        isCentered: isCenteredPage,
      });
    }
  }

  return rows;
}

const INDONESIAN_SAJDAH_VERSES = new Set([
  '7:206',
  '13:15',
  '16:50',
  '17:109',
  '19:58',
  '22:18',
  '22:77',
  '25:60',
  '27:26',
  '32:15',
  '38:24',
  '41:38',
  '53:62',
  '84:21',
  '96:19',
]);

type MarginMarkerKind = 'hizb' | 'waqaf-lazim' | 'ruku' | 'sajdah' | 'saktah';

interface MarginMarker {
  kind: MarginMarkerKind;
  lines: string[];
  title: string;
}

function buildIndonesianMarginMarkers(pageData: QuranPageData): Record<number, MarginMarker[]> {
  const byLine: Record<number, MarginMarker[]> = {};
  for (let i = 1; i <= 15; i++) byLine[i] = [];

  const clampLn = (ln?: number) => (ln && ln >= 1 && ln <= 15 ? ln : 1);

  for (const verse of pageData.verses) {
    const addedKindsOnLine = new Set<string>();
    const pushMarker = (ln: number, marker: MarginMarker) => {
      const key = `${ln}:${marker.kind}`;
      if (addedKindsOnLine.has(key)) return;
      addedKindsOnLine.add(key);
      byLine[ln].push(marker);
    };

    const endWord = verse.words.find((w) => w.charType === 'end');
    const lastWord = verse.words[verse.words.length - 1];
    const endLine = clampLn(endWord?.lineNumber ?? lastWord?.lineNumber);

    let sajdahPlaced = false;

    for (const w of verse.words) {
      const ln = clampLn(w.lineNumber);

      if (w.text.includes('\u06DE')) {
        const rem = ((verse.rubElHizbNumber ?? 1) - 1) % 4;
        const hizbArabic = toArabicDigits(verse.hizbNumber || 1);
        if (rem === 0) {
          pushMarker(ln, {
            kind: 'hizb',
            lines: ['الحزب', hizbArabic],
            title: `Awal Hizb ke-${verse.hizbNumber || 1}`,
          });
        } else {
          const fracMap = { 1: '١/٤', 2: '١/٢', 3: '٣/٤' } as const;
          const labelMap = {
            1: 'Seperempat (¼)',
            2: 'Setengah (½)',
            3: 'Tiga Perempat (¾)',
          } as const;
          const fracKey = (rem === 1 || rem === 2 || rem === 3 ? rem : 1) as 1 | 2 | 3;
          pushMarker(ln, {
            kind: 'hizb',
            lines: [fracMap[fracKey], 'الحزب', hizbArabic],
            title: `${labelMap[fracKey]} Hizb ke-${verse.hizbNumber || 1}`,
          });
        }
      }

      if (w.text.includes('\u06D8')) {
        pushMarker(ln, {
          kind: 'waqaf-lazim',
          lines: ['وقف', 'لازم'],
          title: 'Waqaf Lazim (مـ): Wajib berhenti pada tanda ini',
        });
      }

      if (w.text.includes('\u06DC')) {
        pushMarker(ln, {
          kind: 'saktah',
          lines: ['سكتة'],
          title: 'Saktah: Berhenti sejenak tanpa mengambil napas',
        });
      }

      if (w.text.includes('\u06E9')) {
        sajdahPlaced = true;
        pushMarker(ln, {
          kind: 'sajdah',
          lines: ['سجدة'],
          title: `Ayat Sajdah (${verse.surahName}: ${verse.verseNumber}) — Disunnahkan sujud tilawah`,
        });
      }
    }

    if (!sajdahPlaced && (verse.sajdahNumber != null || INDONESIAN_SAJDAH_VERSES.has(verse.verseKey))) {
      pushMarker(endLine, {
        kind: 'sajdah',
        lines: ['سجدة'],
        title: `Ayat Sajdah (${verse.surahName}: ${verse.verseNumber}) — Disunnahkan sujud tilawah`,
      });
    }

    if (verse.rukuEnd) {
      pushMarker(endLine, {
        kind: 'ruku',
        lines: ['ع'],
        title: verse.rukuNumber
          ? `Tanda Ruku’ (Akhir Ruku’ ke-${verse.rukuNumber})`
          : 'Tanda Ruku’ (Akhir kelompok ayat)',
      });
    }
  }

  return byLine;
}

const QORI_LIST = [
  { id: 'Alafasy_128kbps', name: 'Syekh Mishary Rashid Alafasy' },
  { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'Syekh Abdurrahman As-Sudais' },
  { id: 'Husary_128kbps', name: 'Syekh Mahmoud Khalil Al-Husary' },
  { id: 'Minshawy_Murattal_128kbps', name: 'Syekh Mohamed Siddiq Al-Minshawi' },
  { id: 'Ghamadi_40kbps', name: 'Syekh Saad Al-Ghamdi' },
  { id: 'Abdul_Basit_Murattal_192kbps', name: 'Syekh Abdul Basit Abdus Samad' },
] as const;

const DEFAULT_QORI_ID = 'Alafasy_128kbps';

function getAudioUrlForVerse(verseKey: string, qoriId: string = DEFAULT_QORI_ID): string {
  const [s, a] = verseKey.split(':').map((n) => Number(n));
  const folder = qoriId || DEFAULT_QORI_ID;
  return `https://everyayah.com/data/${folder}/${String(s).padStart(3, '0')}${String(a).padStart(
    3,
    '0'
  )}.mp3`;
}

// Auto-fitting single-line Mushaf row so all 15 lines always fit cleanly inside 100dvh without wrapping or scrolling
const FittedMushafRow: React.FC<{
  tokens: LineToken[];
  isCentered: boolean;
  maxFontPx: number;
  activeVerseKey: string | null;
  paperTheme: PaperTheme;
}> = ({ tokens, isCentered, maxFontPx, activeVerseKey, paperTheme }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [fontPx, setFontPx] = useState<number>(maxFontPx);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const rowSig = `${tokens[0]?.verseKey ?? ''}|${tokens[0]?.word.id ?? 0}|${
      tokens[tokens.length - 1]?.word.id ?? 0
    }|${tokens.length}`;

    const fitLine = () => {
      const maxAvailable = container.clientWidth - 2;
      if (maxAvailable <= 0) return;

      const fontsReady =
        typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded';
      const cacheKey = `${Math.round(maxAvailable)}:${Math.round(maxFontPx * 10)}:${rowSig}`;
      if (fontsReady) {
        const cached = rowFontFitCache.get(cacheKey);
        if (cached !== undefined) {
          content.style.width = '100%';
          content.style.fontSize = `${cached}px`;
          setFontPx((prev) => (prev === cached ? prev : cached));
          return;
        }
      }

      content.style.width = 'max-content';
      content.style.fontSize = `${maxFontPx}px`;

      let current = maxFontPx;
      if (content.getBoundingClientRect().width > maxAvailable && maxFontPx > 10.5) {
        const maxSteps = Math.max(0, Math.floor((maxFontPx - 10.5) / 0.5));
        let lo = 0;
        let hi = maxSteps;
        let best = 10.5;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const candidate = Math.max(10.5, maxFontPx - mid * 0.5);
          content.style.fontSize = `${candidate}px`;
          if (content.getBoundingClientRect().width <= maxAvailable) {
            best = candidate;
            hi = mid - 1;
          } else {
            lo = mid + 1;
          }
        }
        current = best;
      }

      content.style.width = '100%';
      content.style.fontSize = `${current}px`;
      if (fontsReady) {
        if (rowFontFitCache.size > 5000) rowFontFitCache.clear();
        rowFontFitCache.set(cacheKey, current);
      }
      setFontPx((prev) => (prev === current ? prev : current));
    };

    fitLine();

    const ro = new ResizeObserver(fitLine);
    ro.observe(container);

    let active = true;
    if (
      typeof document !== 'undefined' &&
      document.fonts?.ready &&
      document.fonts.status !== 'loaded'
    ) {
      document.fonts.ready.then(() => {
        if (active) fitLine();
      });
    }

    return () => {
      active = false;
      ro.disconnect();
    };
  }, [tokens, maxFontPx]);

  return (
    <div
      ref={containerRef}
      dir="rtl"
      data-row-verse-key={tokens[0]?.verseKey}
      className="w-full min-w-0 h-full flex items-center overflow-visible"
    >
      <div
        ref={contentRef}
        style={{ fontSize: `${fontPx}px`, lineHeight: 1.15 }}
        className={`w-full whitespace-nowrap font-arabic flex items-center ${
          isCentered ? 'justify-center gap-2.5' : 'justify-between'
        }`}
      >
        {tokens.map((tok, idx) => {
          const isEnd = tok.word.charType === 'end';
          const isRub = tok.word.text.includes('۞');
          const isActive = activeVerseKey === tok.verseKey;

          if (isEnd) {
            return (
              <span
                key={`${tok.word.id}-${idx}`}
                data-verse-key={tok.verseKey}
                className={`inline-flex items-center justify-center relative mx-0.5 shrink-0 ${
                  paperTheme === 'night' ? 'text-amber-300' : 'text-[#0B4F3B]'
                }`}
                style={{ fontSize: '0.84em' }}
              >
                <span className="inline-flex items-center justify-center w-[1.65em] h-[1.65em] rounded-full border border-[#C89B3C] bg-[#C89B3C]/15 text-[0.68em] font-bold leading-none">
                  {toArabicDigits(tok.verseNumber)}
                </span>
              </span>
            );
          }

          return (
            <span
              key={`${tok.word.id}-${idx}`}
              data-verse-key={tok.verseKey}
              className={`rounded px-[1px] transition-colors ${
                isRub
                  ? paperTheme === 'night'
                    ? 'text-amber-300 font-bold'
                    : 'text-[#C89B3C] font-bold'
                  : ''
              } ${
                isActive
                  ? paperTheme === 'night'
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'bg-emerald-900/10 text-emerald-950'
                  : ''
              }`}
            >
              {tok.word.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const CornerRosette: React.FC<{
  corner: 'tl' | 'tr' | 'bl' | 'br';
  night?: boolean;
}> = ({ corner, night = false }) => {
  const transformMap = {
    br: '',
    bl: 'translate(22 0) scale(-1 1)',
    tr: 'translate(0 22) scale(1 -1)',
    tl: 'translate(22 22) scale(-1 -1)',
  } as const;

  const bandEmerald = night ? '#157F5E' : '#0B4F3B';
  const fillBg = night ? '#121B1D' : '#FCF7EA';
  const petalDark = night ? '#157F5E' : '#0D5C46';
  const petalMid = night ? '#0D5C46' : '#157F5E';

  return (
    <svg
      viewBox="0 0 22 22"
      className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] shrink-0 block"
      aria-hidden="true"
    >
      <g transform={transformMap[corner]}>
        {/* Inner L-shaped emerald & gold corner band */}
        <path d="M0 0 H3.3 V3.3 H0 Z" fill={bandEmerald} />
        <path d="M0 0 H22 V2.2 H0 Z" fill={bandEmerald} />
        <path d="M0 0 V22 H2.2 V0 Z" fill={bandEmerald} />
        <path d="M2.2 2.2 H22 V3.3 H3.3 V22 H2.2 Z" fill="#D4A843" />

        {/* Floral corner cell */}
        <rect x="3.3" y="3.3" width="13.2" height="13.2" fill={fillBg} />
        <path
          d="M3.3 16.5 H16.5 V3.3"
          stroke="#C89B3C"
          strokeWidth="0.7"
          fill="none"
        />

        {/* Corner 8-petal rosette */}
        <g transform="translate(9.9 9.9)">
          <ellipse rx="1.6" ry="4.7" fill={petalDark} stroke="#C89B3C" strokeWidth="0.45" />
          <ellipse
            rx="1.6"
            ry="4.7"
            transform="rotate(45)"
            fill={petalMid}
            stroke="#C89B3C"
            strokeWidth="0.45"
          />
          <ellipse
            rx="1.6"
            ry="4.7"
            transform="rotate(90)"
            fill={petalDark}
            stroke="#C89B3C"
            strokeWidth="0.45"
          />
          <ellipse
            rx="1.6"
            ry="4.7"
            transform="rotate(135)"
            fill={petalMid}
            stroke="#C89B3C"
            strokeWidth="0.45"
          />
          <circle r="2.2" fill="#D4A843" stroke="#0B4F3B" strokeWidth="0.45" />
          <circle r="1" fill="#0B4F3B" />
        </g>

        {/* Outer scalloped corner lace fan */}
        <path
          d="M0 16.5 Q5 22.4 10 16.5 Q16.5 22.8 19.6 19.6 Q22.8 16.5 16.5 10 Q22.4 5 16.5 0 L16.5 16.5 Z"
          fill="#E7C873"
          fillOpacity={night ? 0.24 : 0.42}
          stroke="#C89B3C"
          strokeWidth="1"
        />
        <circle cx="5.2" cy="18.2" r="1" fill={petalDark} />
        <circle cx="18.2" cy="5.2" r="1" fill={petalDark} />
        <circle cx="17.8" cy="17.8" r="1.2" fill="#D4A843" stroke="#0B4F3B" strokeWidth="0.4" />
      </g>
    </svg>
  );
};


const ArabesqueSurahBanner: React.FC<{
  arabicText: string;
  night?: boolean;
  isTop?: boolean;
}> = ({ arabicText, night = false, isTop = true }) => {
  const ground = night ? '#151F21' : '#FBF7EA';
  const emeraldDark = night ? '#157F5E' : '#0B4F3B';
  const emeraldMid = night ? '#1FA37B' : '#0D5C46';
  const cartoucheFill = night ? '#11191A' : '#FFFDF8';

  return (
    <div
      className={`relative h-[50px] sm:h-[58px] w-full overflow-hidden flex items-center justify-center shrink-0 ${
        isTop ? 'border-b-2' : 'border-t-2'
      } ${night ? 'border-[#C89B3C]/70' : 'border-[#0B4F3B]'}`}
      style={{ backgroundColor: ground }}
    >
      <svg
        viewBox="0 0 420 64"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <g id="arabesque-half-carpet">
            {/* Soft geometric emerald frame accent */}
            <rect
              x="4"
              y="4"
              width="206"
              height="56"
              fill="none"
              stroke="#C89B3C"
              strokeOpacity="0.45"
              strokeWidth="0.9"
            />
            {/* Intertwining gold floral vine scrolls */}
            <path
              d="M8 32 Q24 10 46 22 Q64 32 50 48 Q36 58 24 44 Q18 34 32 24"
              fill="none"
              stroke="#C89B3C"
              strokeWidth="1.25"
            />
            <path
              d="M46 22 Q68 8 92 22 Q112 34 94 50 Q78 60 66 44"
              fill="none"
              stroke="#C89B3C"
              strokeWidth="1.2"
            />
            <path
              d="M92 22 Q114 10 132 24"
              fill="none"
              stroke="#C89B3C"
              strokeWidth="1.15"
            />

            {/* Emerald palmette leaves & corner rosettes */}
            <path
              d="M14 14 Q26 10 30 20 Q20 24 14 14 Z"
              fill={emeraldMid}
              fillOpacity="0.82"
              stroke="#C89B3C"
              strokeWidth="0.6"
            />
            <path
              d="M14 50 Q26 54 30 44 Q20 40 14 50 Z"
              fill={emeraldMid}
              fillOpacity="0.82"
              stroke="#C89B3C"
              strokeWidth="0.6"
            />
            <ellipse cx="44" cy="14" rx="5.5" ry="2.8" transform="rotate(-14 44 14)" fill={emeraldDark} />
            <ellipse cx="44" cy="50" rx="5.5" ry="2.8" transform="rotate(14 44 50)" fill={emeraldDark} />
            <ellipse cx="86" cy="14" rx="6" ry="3" transform="rotate(16 86 14)" fill={emeraldMid} />
            <ellipse cx="86" cy="50" rx="6" ry="3" transform="rotate(-16 86 50)" fill={emeraldMid} />
            <ellipse cx="116" cy="16" rx="4.5" ry="2.4" transform="rotate(-18 116 16)" fill={emeraldDark} />
            <ellipse cx="116" cy="48" rx="4.5" ry="2.4" transform="rotate(18 116 48)" fill={emeraldDark} />

            {/* Side Emerald & Gold Floral Medallion */}
            <g transform="translate(66 32)">
              <ellipse rx="2.5" ry="7.2" fill={emeraldDark} stroke="#C89B3C" strokeWidth="0.6" />
              <ellipse rx="2.5" ry="7.2" transform="rotate(60)" fill={emeraldMid} stroke="#C89B3C" strokeWidth="0.6" />
              <ellipse rx="2.5" ry="7.2" transform="rotate(120)" fill={emeraldDark} stroke="#C89B3C" strokeWidth="0.6" />
              <circle r="3.4" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.6" />
            </g>

            {/* Smaller gold accent florets */}
            <circle cx="28" cy="32" r="3.2" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.6" />
            <circle cx="102" cy="32" r="2.8" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.6" />
            <circle cx="52" cy="16" r="1.8" fill="#D4A843" />
            <circle cx="52" cy="48" r="1.8" fill="#D4A843" />
            <circle cx="96" cy="14" r="1.7" fill="#D4A843" />
            <circle cx="96" cy="50" r="1.7" fill="#D4A843" />
          </g>
        </defs>

        <use href="#arabesque-half-carpet" />
        <use href="#arabesque-half-carpet" transform="translate(420 0) scale(-1 1)" />

        {/* Central Scalloped / Ogival Calligraphy Cartouche */}
        <path
          d="M114 32 C122 22, 130 12, 146 11 L274 11 C290 12, 298 22, 306 32 C298 42, 290 52, 274 53 L146 53 C130 52, 122 42, 114 32 Z"
          fill={cartoucheFill}
          stroke={emeraldDark}
          strokeWidth="2"
        />
        <path
          d="M121 32 C128 24, 134 15, 148 14.5 L272 14.5 C286 15, 292 24, 299 32 C292 40, 286 49, 272 49.5 L148 49.5 C134 49, 128 40, 121 32 Z"
          fill="none"
          stroke="#C89B3C"
          strokeWidth="1.2"
        />
        <circle cx="114" cy="32" r="3.2" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.8" />
        <circle cx="306" cy="32" r="3.2" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.8" />
      </svg>

      <span
        className={`relative z-10 font-arabic-title text-lg sm:text-2xl font-bold leading-none px-4 ${
          night ? 'text-amber-200' : 'text-[#0B4F3B]'
        }`}
      >
        {arabicText}
      </span>
    </div>
  );
};

// Authentic 3-cartouche illuminated Islamic Surah banner for surah transitions on pages 3–604
const IslamicSurahHeaderBanner: React.FC<{
  surahNameArabic: string;
  versesCount?: number;
  revelationPlace?: string;
  maxFontPx: number;
  night?: boolean;
}> = ({ surahNameArabic, versesCount, revelationPlace, maxFontPx, night = false }) => {
  const ground = night ? '#151F21' : '#FBF7EA';
  const emeraldDark = night ? '#157F5E' : '#0B4F3B';
  const emeraldMid = night ? '#1FA37B' : '#0D5C46';
  const crimsonAccent = night ? '#C95A5A' : '#9B2226';
  const cartoucheFill = night ? '#11191A' : '#FFFDF8';

  const centerFontPx = Math.max(11.5, Math.min(18, maxFontPx * 0.78));
  const sideFontPx = Math.max(9, Math.min(12.5, maxFontPx * 0.56));
  const versesArabicLabel =
    versesCount && versesCount > 0 ? `آيَاتُهَا ${toArabicDigits(versesCount)}` : 'آيَاتُهَا';
  const revelationArabicLabel = revelationPlace === 'madinah' ? 'مَدَنِيَّةٌ' : 'مَكِّيَّةٌ';

  return (
    <div
      className={`relative w-full h-[90%] flex items-center justify-center overflow-hidden rounded-[2px] border-[1.5px] ${
        night ? 'border-[#C89B3C]/75' : 'border-[#0B4F3B]'
      }`}
      style={{ backgroundColor: ground }}
    >
      <svg
        viewBox="0 0 420 44"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <g id="surah-banner-half">
            {/* Inner gold carpet hairline */}
            <rect
              x="2.5"
              y="2.5"
              width="207.5"
              height="39"
              fill="none"
              stroke="#C89B3C"
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            {/* Rich floral arabesque scrollwork across carpet */}
            <path
              d="M4 22 Q18 6 36 14 Q52 22 40 34 Q26 40 16 28 M74 10 Q90 4 100 18 Q106 30 92 38 M118 12 Q130 6 142 18"
              fill="none"
              stroke="#C89B3C"
              strokeWidth="1.05"
            />
            <path
              d="M6 10 Q24 2 44 10 M6 34 Q24 42 44 34 M88 8 Q102 14 114 8 M88 36 Q102 30 114 36"
              fill="none"
              stroke={crimsonAccent}
              strokeOpacity="0.65"
              strokeWidth="0.85"
            />
            {/* Emerald & crimson corner florets */}
            <circle cx="8" cy="8" r="2.1" fill={crimsonAccent} stroke="#D4A843" strokeWidth="0.5" />
            <circle cx="8" cy="36" r="2.1" fill={crimsonAccent} stroke="#D4A843" strokeWidth="0.5" />
            <ellipse cx="95" cy="10" rx="4.2" ry="2" transform="rotate(-22 95 10)" fill={emeraldMid} />
            <ellipse cx="95" cy="34" rx="4.2" ry="2" transform="rotate(22 95 34)" fill={emeraldMid} />
            <ellipse cx="123" cy="10" rx="4.2" ry="2" transform="rotate(22 123 10)" fill={emeraldDark} />
            <ellipse cx="123" cy="34" rx="4.2" ry="2" transform="rotate(-22 123 34)" fill={emeraldDark} />

            {/* Prominent 8-Petal Gold & Emerald Floral Medallion separating side & center cartouches */}
            <g transform="translate(109 22)">
              <circle r="13.5" fill={crimsonAccent} fillOpacity="0.18" stroke="#C89B3C" strokeWidth="0.7" />
              <ellipse rx="2.4" ry="9.5" fill={emeraldDark} stroke="#D4A843" strokeWidth="0.55" />
              <ellipse rx="2.4" ry="9.5" transform="rotate(45)" fill={crimsonAccent} stroke="#D4A843" strokeWidth="0.55" />
              <ellipse rx="2.4" ry="9.5" transform="rotate(90)" fill={emeraldMid} stroke="#D4A843" strokeWidth="0.55" />
              <ellipse rx="2.4" ry="9.5" transform="rotate(135)" fill={crimsonAccent} stroke="#D4A843" strokeWidth="0.55" />
              <circle r="4.2" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.65" />
              <circle r="1.6" fill={emeraldDark} />
            </g>
          </g>
        </defs>

        <use href="#surah-banner-half" />
        <use href="#surah-banner-half" transform="translate(420 0) scale(-1 1)" />

        {/* Left Pointed Ogival Cartouche (Ayat Count) */}
        <path
          d="M8 22 C13 13, 18 7, 27 6.5 L77 6.5 C86 7, 91 13, 96 22 C91 31, 86 37, 77 37.5 L27 37.5 C18 37, 13 31, 8 22 Z"
          fill={cartoucheFill}
          stroke={emeraldDark}
          strokeWidth="1.5"
        />
        <path
          d="M12.5 22 C16.5 14.8, 20.5 9.8, 28 9.2 L76 9.2 C83.5 9.8, 87.5 14.8, 91.5 22 C87.5 29.2, 83.5 34.2, 76 34.8 L28 34.8 C20.5 34.2, 16.5 29.2, 12.5 22 Z"
          fill="none"
          stroke="#C89B3C"
          strokeWidth="0.95"
        />
        <circle cx="8" cy="22" r="2.1" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.55" />
        <circle cx="96" cy="22" r="2.1" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.55" />

        {/* Center Pointed Ogival Cartouche (Surah Name — Dead Center at x=210) */}
        <path
          d="M124 22 C131 12, 138 5.5, 150 5 L270 5 C282 5.5, 289 12, 296 22 C289 32, 282 38.5, 270 39 L150 39 C138 38.5, 131 32, 124 22 Z"
          fill={cartoucheFill}
          stroke={emeraldDark}
          strokeWidth="1.75"
        />
        <path
          d="M129.5 22 C135.5 13.8, 141.5 8.2, 151.5 7.8 L268.5 7.8 C278.5 8.2, 284.5 13.8, 290.5 22 C284.5 30.2, 278.5 35.8, 268.5 36.2 L151.5 36.2 C141.5 35.8, 135.5 30.2, 129.5 22 Z"
          fill="none"
          stroke="#C89B3C"
          strokeWidth="1.05"
        />
        <circle cx="124" cy="22" r="2.5" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.65" />
        <circle cx="296" cy="22" r="2.5" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.65" />

        {/* Right Pointed Ogival Cartouche (Makkiyah / Madaniyah) */}
        <path
          d="M324 22 C329 13, 334 7, 343 6.5 L393 6.5 C402 7, 407 13, 412 22 C407 31, 402 37, 393 37.5 L343 37.5 C334 37, 329 31, 324 22 Z"
          fill={cartoucheFill}
          stroke={emeraldDark}
          strokeWidth="1.5"
        />
        <path
          d="M328.5 22 C332.5 14.8, 336.5 9.8, 344 9.2 L392 9.2 C399.5 9.8, 403.5 14.8, 407.5 22 C403.5 29.2, 399.5 34.2, 392 34.8 L344 34.8 C336.5 34.2, 332.5 29.2, 328.5 22 Z"
          fill="none"
          stroke="#C89B3C"
          strokeWidth="0.95"
        />
        <circle cx="324" cy="22" r="2.1" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.55" />
        <circle cx="412" cy="22" r="2.1" fill="#D4A843" stroke={emeraldDark} strokeWidth="0.55" />
      </svg>

      {/* Left Cartouche Text: Verse Count */}
      <div className="absolute top-0 bottom-0 left-[2.2%] w-[20.2%] flex items-center justify-center pointer-events-none px-1">
        <span
          dir="rtl"
          style={{ fontSize: `${sideFontPx}px` }}
          className={`font-arabic-title font-bold leading-none whitespace-nowrap ${
            night ? 'text-amber-200' : 'text-[#0B4F3B]'
          }`}
        >
          {versesArabicLabel}
        </span>
      </div>

      {/* Center Cartouche Text: Surah Name (True Horizontal Midpoint Aligned Under Page Number) */}
      <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[38%] flex items-center justify-center pointer-events-none px-1.5">
        <span
          dir="rtl"
          style={{ fontSize: `${centerFontPx}px` }}
          className={`font-arabic-title font-bold leading-none whitespace-nowrap truncate ${
            night ? 'text-amber-200' : 'text-[#0B4F3B]'
          }`}
        >
          سُورَةُ {surahNameArabic}
        </span>
      </div>

      {/* Right Cartouche Text: Makkiyah / Madaniyah */}
      <div className="absolute top-0 bottom-0 right-[2.2%] w-[20.2%] flex items-center justify-center pointer-events-none px-1">
        <span
          dir="rtl"
          style={{ fontSize: `${sideFontPx}px` }}
          className={`font-arabic-title font-bold leading-none whitespace-nowrap ${
            night ? 'text-amber-200' : 'text-[#0B4F3B]'
          }`}
        >
          {revelationArabicLabel}
        </span>
      </div>
    </div>
  );
};

// Framed Top Border Cartouches (Surah left, Dead-center Page Number, Juz right) seated directly on mushaf-lace-top
const TopFrameHeaderBar: React.FC<{
  pageNumber: number;
  juzNumber: number;
  surahLabel: string;
  night?: boolean;
  isUnderlay?: boolean;
  onToggleHud?: () => void;
  onOpenMenu?: () => void;
}> = ({
  pageNumber,
  juzNumber,
  surahLabel,
  night = false,
  isUnderlay = false,
  onToggleHud,
  onOpenMenu,
}) => {
  const sideBadgeClasses = night
    ? 'bg-[#121D1F] border-[#D4A843] text-amber-200 ring-1 ring-[#157F5E]/60'
    : 'bg-[#FFFDF8] border-[#C89B3C] text-[#0B4F3B] ring-1 ring-[#0B4F3B]/45';
  const centerBadgeClasses = night
    ? 'bg-[#121D1F] border-[#D4A843] text-amber-300 ring-1 ring-[#157F5E]/70'
    : 'bg-[#FFFDF8] border-[#0B4F3B] text-[#0B4F3B] ring-1 ring-[#C89B3C]';

  return (
    <div className="relative flex-1 h-full mushaf-lace-top flex items-center justify-between px-1 sm:px-2">
      {/* Left Half: Surah Cartouche centered symmetrically in left half */}
      <div className="flex-1 min-w-0 pr-6 sm:pr-8 flex items-center justify-center">
        <button
          type="button"
          tabIndex={isUnderlay ? -1 : undefined}
          onClick={
            isUnderlay
              ? undefined
              : (e) => {
                  e.stopPropagation();
                  onOpenMenu?.();
                }
          }
          className={`relative h-[20px] sm:h-[22px] max-w-full px-2.5 sm:px-3.5 rounded-[6px] border-[1.25px] shadow-sm text-[10px] sm:text-[11px] font-bold leading-none inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95 ${sideBadgeClasses}`}
        >
          <span className="w-1 h-1 rotate-45 bg-[#C89B3C] shrink-0 hidden sm:inline-block" />
          <span className="truncate">{surahLabel}</span>
          <span className="w-1 h-1 rotate-45 bg-[#C89B3C] shrink-0 hidden sm:inline-block" />
        </button>
      </div>

      {/* Dead-Center Page Number Badge (Aligned vertically with Surah Banner & Bismillah) */}
      <button
        type="button"
        tabIndex={isUnderlay ? -1 : undefined}
        onClick={
          isUnderlay
            ? undefined
            : (e) => {
                e.stopPropagation();
                onToggleHud?.();
              }
        }
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 h-[21px] sm:h-[23px] min-w-[34px] sm:min-w-[40px] px-2 rounded-[6px] border-[1.4px] shadow-sm text-[11px] sm:text-xs font-extrabold leading-none tabular-nums inline-flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${centerBadgeClasses}`}
      >
        {pageNumber}
      </button>

      {/* Right Half: Juz Cartouche centered symmetrically in right half */}
      <div className="flex-1 min-w-0 pl-6 sm:pl-8 flex items-center justify-center">
        <button
          type="button"
          tabIndex={isUnderlay ? -1 : undefined}
          onClick={
            isUnderlay
              ? undefined
              : (e) => {
                  e.stopPropagation();
                  onToggleHud?.();
                }
          }
          className={`relative h-[20px] sm:h-[22px] max-w-full px-2.5 sm:px-3.5 rounded-[6px] border-[1.25px] shadow-sm text-[10px] sm:text-[11px] font-bold leading-none tabular-nums inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-transform active:scale-95 ${sideBadgeClasses}`}
        >
          <span className="w-1 h-1 rotate-45 bg-[#C89B3C] shrink-0 hidden sm:inline-block" />
          <span className="whitespace-nowrap">Juz {juzNumber}</span>
          <span className="w-1 h-1 rotate-45 bg-[#C89B3C] shrink-0 hidden sm:inline-block" />
        </button>
      </div>
    </div>
  );
};

const MUSHAF_THEMES: Record<
  PaperTheme,
  {
    backdrop: string;
    paper: string;
    headerBox: string;
    pageBadge: string;
    ruleLine: string;
    frameInner: string;
    surahBanner: string;
  }
> = {
  ivory: {
    backdrop: 'bg-transparent',
    paper: 'bg-[#FFFDF8] text-[#141A16]',
    headerBox: 'bg-[#FFFDF8] border-[#C89B3C]/75 text-[#0B4F3B]',
    pageBadge: 'bg-[#FFFDF8] border-[#0B4F3B] text-[#0B4F3B]',
    ruleLine: 'border-[#C89B3C]/45',
    frameInner: 'border-[#0D5C46]',
    surahBanner:
      'bg-gradient-to-r from-[#E6F1EC] via-[#FFFDF8] to-[#E6F1EC] border-[#C89B3C]/80 text-[#0B4F3B]',
  },
  light: {
    backdrop: 'bg-transparent',
    paper: 'bg-white text-slate-950',
    headerBox: 'bg-white border-[#0D5C46]/45 text-[#0B4F3B]',
    pageBadge: 'bg-white border-[#0B4F3B] text-[#0B4F3B]',
    ruleLine: 'border-[#C89B3C]/40',
    frameInner: 'border-[#0D5C46]',
    surahBanner: 'bg-emerald-50/70 border-[#C89B3C]/70 text-[#0B4F3B]',
  },
  night: {
    backdrop: 'bg-[#090D0E]/92',
    paper: 'bg-[#12191C] text-[#F3EFE6]',
    headerBox: 'bg-[#172124] border-[#C89B3C]/45 text-amber-200',
    pageBadge: 'bg-[#172124] border-[#D4A843]/80 text-amber-300',
    ruleLine: 'border-[#C89B3C]/25',
    frameInner: 'border-[#157F5E]',
    surahBanner: 'bg-[#172524] border-[#C89B3C]/45 text-amber-200',
  },
};

interface MushafPageSheetProps {
  pageNumber: number;
  pageData: QuranPageData | null;
  chapterMetaMap?: ChapterMetaMap;
  loading?: boolean;
  error?: string | null;
  paperTheme: PaperTheme;
  activeVerseKey: string | null;
  activeMarkerInfo?: string | null;
  isUnderlay?: boolean;
  onToggleHud?: () => void;
  onOpenMenu?: () => void;
  onMarkerClick?: (info: string) => void;
  onDismissMarker?: () => void;
  onRetry?: () => void;
}

const MushafPageSheet = React.memo<MushafPageSheetProps>(
  ({
    pageNumber,
    pageData,
    chapterMetaMap,
    loading = false,
    error = null,
    paperTheme,
    activeVerseKey,
    activeMarkerInfo = null,
    isUnderlay = false,
    onToggleHud,
    onOpenMenu,
    onMarkerClick,
    onDismissMarker,
    onRetry,
  }) => {
    const gridBoxRef = useRef<HTMLDivElement | null>(null);
    const [maxFontPx, setMaxFontPx] = useState<number>(21);
    const theme = MUSHAF_THEMES[paperTheme];

    useEffect(() => {
      const el = gridBoxRef.current;
      if (!el) return;

      const recalc = () => {
        const h = el.clientHeight;
        const w = el.clientWidth;
        if (h > 0 && w > 0) {
          const rowCount = pageNumber <= 2 ? 7 : 15;
          const rowH = h / rowCount;
          const byHeight = rowH * 0.5;
          const byWidth = w * 0.056;
          setMaxFontPx(Math.max(13, Math.min(22, byHeight, byWidth)));
        }
      };

      recalc();
      const ro = new ResizeObserver(recalc);
      ro.observe(el);
      return () => ro.disconnect();
    }, [pageData, pageNumber]);

    const linesMap = useMemo(() => {
      if (!pageData) return null;
      return buildBahriyahLines(pageData, chapterMetaMap);
    }, [pageData, chapterMetaMap]);

    const marginMarkersMap = useMemo(() => {
      if (!pageData || pageNumber <= 2) return null;
      return buildIndonesianMarginMarkers(pageData);
    }, [pageData, pageNumber]);

    const headerSurahLabel = useMemo(() => {
      if (!pageData || pageData.verses.length === 0) return 'Al-Qur’an';
      const first = pageData.verses[0];
      return `${first.surahId}. ${first.surahName}`;
    }, [pageData]);

    const noop = useCallback(() => {}, []);

    if (pageNumber <= 2) {
      return (
        <div
          className={`relative h-full w-full flex flex-col items-center justify-center px-2.5 sm:px-4 py-2 sm:py-4 shadow-xl ${theme.paper}`}
        >
          <div className="w-full max-w-[490px] mx-auto flex flex-col items-center justify-center">
            {/* 4-Sided Illuminated Scalloped Rosette Frame */}
            <div className="w-full flex flex-col shrink-0 drop-shadow-md">
              <div className="relative z-20 flex items-stretch h-[18px] sm:h-[20px] shrink-0">
                <CornerRosette corner="tl" night={paperTheme === 'night'} />
                <TopFrameHeaderBar
                  pageNumber={pageNumber}
                  juzNumber={pageData?.juzNumber ?? 1}
                  surahLabel={pageNumber === 1 ? '1. Al-Fatihah' : '2. Al-Baqarah'}
                  night={paperTheme === 'night'}
                  isUnderlay={isUnderlay}
                  onToggleHud={onToggleHud}
                  onOpenMenu={onOpenMenu}
                />
                <CornerRosette corner="tr" night={paperTheme === 'night'} />
              </div>

              <div className="flex items-stretch min-w-0">
                <div className="w-[18px] sm:w-[20px] shrink-0 mushaf-lace-left" />

                <div
                  className={`flex-1 min-w-0 flex flex-col border-x border-[#C89B3C]/70 ${theme.paper} overflow-hidden`}
                >
                  <ArabesqueSurahBanner
                    arabicText={pageNumber === 1 ? 'سُورَةُ الْفَاتِحَةِ' : 'سُورَةُ الْبَقَرَةِ'}
                    night={paperTheme === 'night'}
                    isTop
                  />

                  <div className="px-3 sm:px-4 py-1 flex flex-col shadow-[inset_0_5px_8px_-5px_rgba(11,79,59,0.2)]">
                    {!pageData || (loading && !pageData) ? (
                      <div className="h-[220px] flex items-center justify-center text-sm opacity-60">
                        Memuat halaman {pageNumber}...
                      </div>
                    ) : (
                      <div
                        ref={gridBoxRef}
                        data-mushaf-content={isUnderlay ? undefined : 'true'}
                        className="w-full min-w-0 flex flex-col"
                      >
                        {pageNumber === 2 && (
                          <div
                            dir="rtl"
                            style={{ fontSize: `${Math.max(15, Math.min(22, maxFontPx))}px` }}
                            className={`h-[5.1dvh] min-h-[30px] max-h-[42px] flex items-center justify-center font-arabic border-b ${theme.ruleLine}`}
                          >
                            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                          </div>
                        )}
                        {Array.from({ length: 15 }, (_, idx) => idx + 1)
                          .filter((ln) => {
                            const slots = linesMap?.[ln] ?? [];
                            return slots.some((s) => s.type === 'tokens');
                          })
                          .map((ln, rowIdx, arr) => {
                            const tokenSlots = (linesMap?.[ln] ?? []).filter(
                              (s): s is Extract<LineSlot, { type: 'tokens' }> => s.type === 'tokens'
                            );
                            const isLast = rowIdx === arr.length - 1;
                            return (
                              <div
                                key={ln}
                                className={`h-[5.1dvh] min-h-[30px] max-h-[42px] w-full min-w-0 flex items-center ${
                                  !isLast ? `border-b ${theme.ruleLine}` : ''
                                }`}
                              >
                                {tokenSlots.map((slot, sIdx) => (
                                  <FittedMushafRow
                                    key={`open-${ln}-${sIdx}`}
                                    tokens={slot.tokens}
                                    isCentered={pageNumber === 1}
                                    maxFontPx={maxFontPx}
                                    activeVerseKey={activeVerseKey}
                                    paperTheme={paperTheme}
                                  />
                                ))}
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <ArabesqueSurahBanner
                    arabicText={
                      pageNumber === 1
                        ? 'وَآيَاتُهَا سَبْعٌ'
                        : 'وَآيَاتُهَا مِائَتَانِ وَسِتٌّ وَثَمَانُونَ'
                    }
                    night={paperTheme === 'night'}
                    isTop={false}
                  />
                </div>

                <div className="w-[18px] sm:w-[20px] shrink-0 mushaf-lace-right" />
              </div>

              <div className="flex items-stretch h-[18px] sm:h-[20px] shrink-0">
                <CornerRosette corner="bl" night={paperTheme === 'night'} />
                <div className="flex-1 h-full mushaf-lace-bottom" />
                <CornerRosette corner="br" night={paperTheme === 'night'} />
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative h-full w-full flex flex-col py-2 sm:py-3 shadow-xl ${theme.paper} ${
          paperTheme === 'night' ? 'dark' : ''
        }`}
      >

        {/* Main Book-Spread Frame */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col">
          <div className="relative z-20 flex items-stretch h-[18px] sm:h-[20px] shrink-0">
            {pageNumber % 2 === 0 && (
              <CornerRosette corner="tl" night={paperTheme === 'night'} />
            )}
            <TopFrameHeaderBar
              pageNumber={pageNumber}
              juzNumber={pageData?.juzNumber ?? 1}
              surahLabel={headerSurahLabel}
              night={paperTheme === 'night'}
              isUnderlay={isUnderlay}
              onToggleHud={onToggleHud}
              onOpenMenu={onOpenMenu}
            />
            {pageNumber % 2 === 1 && (
              <CornerRosette corner="tr" night={paperTheme === 'night'} />
            )}
          </div>

          <div
            className={`flex-1 min-h-0 min-w-0 flex flex-col ${
              pageNumber % 2 === 1 ? 'border-l-[2.5px]' : 'border-r-[2.5px]'
            } ${paperTheme === 'night' ? 'border-[#157F5E]' : 'border-[#0B4F3B]'}`}
          >
            <div
              className={`flex-1 min-h-0 min-w-0 flex items-stretch ${
                pageNumber % 2 === 1
                  ? 'border-l border-l-[#C89B3C]/85 ml-[1.5px]'
                  : 'border-r border-r-[#C89B3C]/85 mr-[1.5px]'
              }`}
            >
              {pageNumber % 2 === 0 && (
                <div className="relative w-[18px] sm:w-[20px] shrink-0 py-1 flex flex-col mushaf-lace-left">
                  <div className="flex-1 min-h-0 w-full grid grid-rows-15 relative z-10">
                    {Array.from({ length: 15 }, (_, idx) => idx + 1).map((lineNum) => {
                      const markers = marginMarkersMap?.[lineNum] ?? [];
                      return (
                        <div
                          key={`hm-even-${lineNum}`}
                          className="relative min-h-0 w-full flex items-center justify-center"
                        >
                          {markers.length > 0 && (
                            <button
                              type="button"
                              tabIndex={isUnderlay ? -1 : undefined}
                              onClick={
                                isUnderlay
                                  ? undefined
                                  : (e) => {
                                      e.stopPropagation();
                                      onMarkerClick?.(markers.map((m) => m.title).join(' · '));
                                    }
                              }
                              title={markers.map((m) => m.title).join(' · ')}
                              className={`absolute left-[1px] min-w-[23px] sm:min-w-[27px] px-[2.5px] py-[2px] rounded-[5px] border-[1.25px] shadow-sm flex flex-col items-center justify-center gap-[1.5px] font-arabic-title cursor-pointer transition-transform active:scale-95 ${
                                paperTheme === 'night'
                                  ? 'bg-[#121D1F] border-[#D4A843] text-amber-300 ring-1 ring-[#157F5E]/50'
                                  : 'bg-[#FFFDF8] border-[#C89B3C] text-[#0B4F3B] ring-1 ring-[#0B4F3B]/25'
                              }`}
                            >
                              {markers.map((m, mIdx) => (
                                <span
                                  key={`${m.kind}-${mIdx}`}
                                  className={`flex flex-col items-center justify-center leading-none ${
                                    m.kind === 'ruku'
                                      ? 'text-[11px] sm:text-[13px] font-bold'
                                      : m.kind === 'sajdah'
                                      ? 'text-[7.5px] sm:text-[9px] font-bold text-[#9B7218] dark:text-amber-300'
                                      : 'text-[7px] sm:text-[8.5px] font-bold'
                                  }`}
                                >
                                  {m.lines.map((lnTxt, tIdx) => (
                                    <span key={tIdx} className="block leading-[1.05]">
                                      {lnTxt}
                                    </span>
                                  ))}
                                </span>
                              ))}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inner 15-Line Mushaf Paper Sheet */}
              <div className={`flex-1 min-h-0 min-w-0 flex flex-col ${theme.paper}`}>
                <div className="flex-1 min-h-0 min-w-0 py-1 flex flex-col">
                  {!pageData && error ? (
                    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4">
                      <p className="text-sm text-rose-600">{error}</p>
                      {!isUnderlay && onRetry && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRetry();
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-medium cursor-pointer"
                        >
                          Muat Ulang
                        </button>
                      )}
                    </div>
                  ) : !pageData || (loading && !pageData) ? (
                    <div className="flex-1 flex items-center justify-center text-sm opacity-60">
                      Memuat halaman {pageNumber}...
                    </div>
                  ) : (
                    <div
                      ref={gridBoxRef}
                      data-mushaf-content={isUnderlay ? undefined : 'true'}
                      className="flex-1 min-h-0 w-full min-w-0 grid grid-rows-15 grid-cols-[minmax(0,1fr)]"
                    >
                      {Array.from({ length: 15 }, (_, idx) => idx + 1).map((lineNum) => {
                        const slots = linesMap?.[lineNum] ?? [];
                        const isLastLine = lineNum === 15;
                        const isOrnamentRow = slots.some(
                          (s) => s.type === 'surah-header' || s.type === 'bismillah'
                        );

                        return (
                          <div
                            key={lineNum}
                            className={`min-h-0 w-full min-w-0 flex items-center overflow-visible ${
                              isOrnamentRow
                                ? 'px-1.5 sm:px-2.5'
                                : pageNumber % 2 === 1
                                  ? 'pr-3 sm:pr-4 pl-3.5 sm:pl-6'
                                  : 'pl-3 sm:pl-4 pr-3.5 sm:pr-6'
                            } ${!isLastLine ? `border-b ${theme.ruleLine}` : ''}`}
                          >
                            {slots.map((slot, sIdx) => {
                              if (slot.type === 'surah-header') {
                                return (
                                  <IslamicSurahHeaderBanner
                                    key={`sh-${lineNum}-${sIdx}`}
                                    surahNameArabic={slot.surahNameArabic}
                                    versesCount={slot.versesCount}
                                    revelationPlace={slot.revelationPlace}
                                    maxFontPx={maxFontPx}
                                    night={paperTheme === 'night'}
                                  />
                                );
                              }

                              if (slot.type === 'bismillah') {
                                return (
                                  <div
                                    key={`bis-${lineNum}-${sIdx}`}
                                    dir="rtl"
                                    style={{ fontSize: `${Math.max(14, maxFontPx * 0.92)}px` }}
                                    className="w-full text-center font-arabic leading-none"
                                  >
                                    بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                                  </div>
                                );
                              }

                              return (
                                <FittedMushafRow
                                  key={`tok-${lineNum}-${sIdx}`}
                                  tokens={slot.tokens}
                                  isCentered={slot.isCentered}
                                  maxFontPx={maxFontPx}
                                  activeVerseKey={activeVerseKey}
                                  paperTheme={paperTheme}
                                />
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {pageNumber % 2 === 1 && (
                <div className="relative w-[18px] sm:w-[20px] shrink-0 py-1 flex flex-col mushaf-lace-right">
                  <div className="flex-1 min-h-0 w-full grid grid-rows-15 relative z-10">
                    {Array.from({ length: 15 }, (_, idx) => idx + 1).map((lineNum) => {
                      const markers = marginMarkersMap?.[lineNum] ?? [];
                      return (
                        <div
                          key={`hm-odd-${lineNum}`}
                          className="relative min-h-0 w-full flex items-center justify-center"
                        >
                          {markers.length > 0 && (
                            <button
                              type="button"
                              tabIndex={isUnderlay ? -1 : undefined}
                              onClick={
                                isUnderlay
                                  ? undefined
                                  : (e) => {
                                      e.stopPropagation();
                                      onMarkerClick?.(markers.map((m) => m.title).join(' · '));
                                    }
                              }
                              title={markers.map((m) => m.title).join(' · ')}
                              className={`absolute right-[1px] min-w-[23px] sm:min-w-[27px] px-[2.5px] py-[2px] rounded-[5px] border-[1.25px] shadow-sm flex flex-col items-center justify-center gap-[1.5px] font-arabic-title cursor-pointer transition-transform active:scale-95 ${
                                paperTheme === 'night'
                                  ? 'bg-[#121D1F] border-[#D4A843] text-amber-300 ring-1 ring-[#157F5E]/50'
                                  : 'bg-[#FFFDF8] border-[#C89B3C] text-[#0B4F3B] ring-1 ring-[#0B4F3B]/25'
                              }`}
                            >
                              {markers.map((m, mIdx) => (
                                <span
                                  key={`${m.kind}-${mIdx}`}
                                  className={`flex flex-col items-center justify-center leading-none ${
                                    m.kind === 'ruku'
                                      ? 'text-[11px] sm:text-[13px] font-bold'
                                      : m.kind === 'sajdah'
                                      ? 'text-[7.5px] sm:text-[9px] font-bold text-[#9B7218] dark:text-amber-300'
                                      : 'text-[7px] sm:text-[8.5px] font-bold'
                                  }`}
                                >
                                  {m.lines.map((lnTxt, tIdx) => (
                                    <span key={tIdx} className="block leading-[1.05]">
                                      {lnTxt}
                                    </span>
                                  ))}
                                </span>
                              ))}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-stretch h-[18px] sm:h-[20px] shrink-0">
            {pageNumber % 2 === 0 && (
              <CornerRosette corner="bl" night={paperTheme === 'night'} />
            )}
            <div className="flex-1 h-full mushaf-lace-bottom" />
            {pageNumber % 2 === 1 && (
              <CornerRosette corner="br" night={paperTheme === 'night'} />
            )}
          </div>
        </div>

        {!isUnderlay && activeMarkerInfo && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onDismissMarker?.();
            }}
            className="absolute bottom-7 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2.5rem)] max-w-[360px] rounded-xl bg-[#0B4F3B]/95 text-white border border-[#C89B3C] px-3.5 py-2 text-xs text-center shadow-lg cursor-pointer"
          >
            {activeMarkerInfo}
          </div>
        )}
      </div>
    );
  }
);

export const MushafBahriyahView: React.FC<MushafBahriyahViewProps> = ({
  onBack,
  initialPage = 1,
  onPageChange,
}) => {
  const [page, setPage] = useState<number>(initialPage);
  const [pageData, setPageData] = useState<QuranPageData | null>(
    () => pageMemoryCache.get(initialPage) ?? null
  );
  const [chapters, setChapters] = useState<QuranChapter[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !pageMemoryCache.has(initialPage));
  const [error, setError] = useState<string | null>(null);

  // Floating HUD overlay (hidden by default so screen is 100% pure Mushaf)
  const [hudVisible, setHudVisible] = useState<boolean>(false);
  const [selectedVerseKey, setSelectedVerseKey] = useState<string | null>(null);
  const [translationSheetOpen, setTranslationSheetOpen] = useState<boolean>(false);
  const [activeMarkerInfo, setActiveMarkerInfo] = useState<string | null>(null);

  // Long-press Mushaf pop-up ("Lihat Terjemah" / "Lihat Tafsir") & Focused Verse Viewer
  const [longPressChoiceVerseKey, setLongPressChoiceVerseKey] = useState<string | null>(null);
  const [focusedDetailModal, setFocusedDetailModal] = useState<{
    verseKey: string;
    tab: 'terjemah' | 'tafsir';
  } | null>(null);
  const [tafsirState, setTafsirState] = useState<{
    loading: boolean;
    teks: string | null;
    meta: string | null;
    error: string | null;
  }>({ loading: false, teks: null, meta: null, error: null });
  const tafsirCacheRef = useRef<
    Map<string, { teks: string; meta: string }>
  >(new Map());

  const [paperTheme, setPaperTheme] = useState<PaperTheme>('ivory');
  const [swipeMode, setSwipeMode] = useState<SwipeMode>('rtl');

  // Menu Tambahan Drawer
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('surah');
  const [surahSearch, setSurahSearch] = useState<string>('');
  const [jumpPageInput, setJumpPageInput] = useState<string>(String(initialPage));

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const raw = localStorage.getItem('mushaf_bookmarks');
      return raw ? (JSON.parse(raw) as BookmarkItem[]) : [];
    } catch {
      return [];
    }
  });

  // Audio playback (Murotal with Qori & full-surah or current-page queue)
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeAudioItem, setActiveAudioItem] = useState<{
    verseKey: string;
    surahName: string;
    verseNumber: number;
  } | null>(null);
  const [selectedQori, setSelectedQori] = useState<string>('');
  const [murotalSurahId, setMurotalSurahId] = useState<number>(1);
  const [murotalFromAyat, setMurotalFromAyat] = useState<string>('');
  const [murotalToAyat, setMurotalToAyat] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioQueueRef = useRef<
    Array<{ verseKey: string; surahId: number; surahName: string; verseNumber: number }>
  >([]);
  const audioQueuePosRef = useRef<number>(-1);
  const currentPageRef = useRef<number>(initialPage);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Pergi ke (3 kolom dalam 1 baris: No. Surat, Ayat, OK — nilai awal kosong)
  const [goSurah, setGoSurah] = useState<string>('');
  const [goAyat, setGoAyat] = useState<string>('');
  const [goSurahRevealed, setGoSurahRevealed] = useState<boolean>(false);
  const [jumpingVerse, setJumpingVerse] = useState<boolean>(false);
  const [jumpError, setJumpError] = useState<string | null>(null);

  // Swipe / Book Page-Turn / Spread Slide / Trackpad / Long-Press state
  const [cacheTick, setCacheTick] = useState<number>(0);
  const [prewarmReadyPage, setPrewarmReadyPage] = useState<number>(0);
  const [dragTargetPage, setDragTargetPage] = useState<number | null>(null);
  const prewarmReadyPageRef = useRef<number>(0);
  const dragTargetReactRef = useRef<number | null>(null);
  const paperThemeRef = useRef<PaperTheme>(paperTheme);
  paperThemeRef.current = paperTheme;

  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const topSheetWrapperRef = useRef<HTMLDivElement | null>(null);
  const topSheetSpecularRef = useRef<HTMLDivElement | null>(null);
  const underlayLayerRef = useRef<HTMLDivElement | null>(null);
  const underlayPrevSlotRef = useRef<HTMLDivElement | null>(null);
  const underlayNextSlotRef = useRef<HTMLDivElement | null>(null);
  const underlayCustomSlotRef = useRef<HTMLDivElement | null>(null);
  const underlayShadeRef = useRef<HTMLDivElement | null>(null);

  const pointerStartRef = useRef<{
    x: number;
    y: number;
    startTime: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    axis: 'x' | 'y' | null;
    maxMoved: number;
  } | null>(null);
  const didDragRef = useRef<boolean>(false);
  const hudBackdropDownRef = useRef<boolean>(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const wheelCooldownRef = useRef<number>(0);
  const animTimersRef = useRef<number[]>([]);
  const pendingTargetPageRef = useRef<number | null>(null);
  const activeDragBasePageRef = useRef<number | null>(null);
  const currentAngleRef = useRef<number>(0);
  const currentSlidePctRef = useRef<number>(0);
  const currentHingeRef = useRef<'left center' | 'right center'>('right center');
  const hasPaintedDragRef = useRef<boolean>(false);
  const dragRafScheduledRef = useRef<boolean>(false);

  const motionStateRef = useRef<{
    phase: 'idle' | 'dragging' | 'preparing' | 'folding' | 'settling';
    mode: 'flip' | 'slide';
    targetPage: number | null;
    angleDeg: number;
    scaleX: number;
    slidePct: number;
    slideDir: 1 | -1;
    hinge: 'left center' | 'right center';
    opacity: number;
    shadeOpacity: number;
    durationMs: number;
    startFromAngle: number;
  }>({
    phase: 'idle',
    mode: 'flip',
    targetPage: null,
    angleDeg: 0,
    scaleX: 1,
    slidePct: 0,
    slideDir: 1,
    hinge: 'right center',
    opacity: 1,
    shadeOpacity: 0,
    durationMs: 320,
    startFromAngle: 0,
  });

  const getBookTransitionMode = useCallback((fromPage: number, toPage: number | null): 'slide' | 'flip' => {
    if (toPage === null) return 'flip';
    if (Math.abs(toPage - fromPage) !== 1) return 'flip';
    return Math.floor((fromPage - 1) / 2) === Math.floor((toPage - 1) / 2) ? 'slide' : 'flip';
  }, []);

  useEffect(() => {
    fetch('/api/quran/chapters')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.chapters)) {
          setChapters(data.chapters);
        }
      })
      .catch(() => {});
  }, []);

  const prefetchPage = useCallback((p: number) => {
    if (p < 1 || p > 604 || pageMemoryCache.has(p)) return;
    fetch(`/api/quran/page/${p}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.verses) {
          pageMemoryCache.set(p, data as QuranPageData);
          setCacheTick((t) => t + 1);
        }
      })
      .catch(() => {});
  }, []);

  const loadPage = useCallback(
    async (targetPage: number) => {
      setError(null);
      setJumpPageInput(String(targetPage));
      currentPageRef.current = targetPage;
      if (!audioRef.current) {
        setSelectedVerseKey(null);
      }

      const cached = pageMemoryCache.get(targetPage);
      if (cached) {
        setPageData(cached);
        setLoading(false);
        const firstSurah = cached.verses[0]?.surahName || '';
        const lastSurah = cached.verses[cached.verses.length - 1]?.surahName || '';
        const label =
          firstSurah && lastSurah && firstSurah !== lastSurah
            ? `${firstSurah} – ${lastSurah}`
            : firstSurah || `Halaman ${targetPage}`;
        onPageChange?.(targetPage, label);
        prefetchPage(targetPage + 1);
        prefetchPage(targetPage - 1);
        prefetchPage(targetPage + 2);
        prefetchPage(targetPage - 2);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(`/api/quran/page/${targetPage}`);
        if (!res.ok) throw new Error(`Gagal memuat halaman ${targetPage}`);
        const data = (await res.json()) as QuranPageData;
        pageMemoryCache.set(targetPage, data);
        setCacheTick((t) => t + 1);
        setPageData(data);

        const firstSurah = data.verses[0]?.surahName || '';
        const lastSurah = data.verses[data.verses.length - 1]?.surahName || '';
        const label =
          firstSurah && lastSurah && firstSurah !== lastSurah
            ? `${firstSurah} – ${lastSurah}`
            : firstSurah || `Halaman ${targetPage}`;
        onPageChange?.(targetPage, label);

        prefetchPage(targetPage + 1);
        prefetchPage(targetPage - 1);
        prefetchPage(targetPage + 2);
        prefetchPage(targetPage - 2);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat halaman Mushaf.');
      } finally {
        setLoading(false);
      }
    },
    [onPageChange, prefetchPage]
  );

  useEffect(() => {
    loadPage(page);
  }, [page, loadPage]);

  const applyMotionToDom = useCallback(
    (s: {
      phase: 'idle' | 'dragging' | 'preparing' | 'folding' | 'settling';
      mode: 'flip' | 'slide';
      targetPage: number | null;
      angleDeg: number;
      scaleX: number;
      slidePct: number;
      slideDir: 1 | -1;
      hinge: 'left center' | 'right center';
      opacity: number;
      shadeOpacity: number;
      durationMs: number;
      startFromAngle: number;
    }) => {
      motionStateRef.current = s;
      const container = pageContainerRef.current;
      const topWrap = topSheetWrapperRef.current;
      const topSpec = topSheetSpecularRef.current;
      const underLayer = underlayLayerRef.current;
      const prevSlot = underlayPrevSlotRef.current;
      const nextSlot = underlayNextSlotRef.current;
      const customSlot = underlayCustomSlotRef.current;
      const shadeEl = underlayShadeRef.current;

      if (s.phase === 'idle') {
        if (container) container.style.overflow = '';
        if (topWrap) {
          topWrap.style.transition = 'none';
          topWrap.style.transform = '';
          topWrap.style.transformOrigin = 'center center';
          topWrap.style.opacity = '1';
          topWrap.style.boxShadow = '';
          topWrap.style.backfaceVisibility = '';
          topWrap.style.willChange = 'auto';
        }
        if (topSpec) {
          topSpec.style.display = 'none';
          topSpec.style.opacity = '0';
          topSpec.style.transition = 'none';
        }
        if (underLayer) {
          underLayer.style.visibility = 'hidden';
        }
        for (const slot of [prevSlot, nextSlot, customSlot]) {
          if (slot) {
            slot.style.visibility = 'hidden';
            slot.style.zIndex = '0';
            slot.style.transition = 'none';
            slot.style.transform = '';
            slot.style.willChange = 'auto';
          }
        }
        if (shadeEl) {
          shadeEl.style.transition = 'none';
          shadeEl.style.opacity = '0';
        }
        return;
      }

      const isSlide = s.mode === 'slide';
      const isFolding = s.phase === 'folding';
      const isSettling = s.phase === 'settling';
      const dur = s.durationMs || 320;
      const isNight = paperThemeRef.current === 'night';

      if (container) {
        container.style.overflow = isSlide ? 'hidden' : 'visible';
      }

      if (underLayer) {
        underLayer.style.visibility = 'visible';
      }

      const base = activeDragBasePageRef.current ?? currentPageRef.current;
      const target = s.targetPage;
      const usePrev = target !== null && target === base - 1;
      const useNext = target !== null && target === base + 1;
      const useCustom = target !== null && !usePrev && !useNext;

      const slideProgress = Math.min(1, Math.abs(s.slidePct) / 100);
      const parallaxPct = isSlide ? -s.slideDir * 14 * (1 - slideProgress) : 0;
      const underlayTransition = isSlide
        ? isFolding
          ? `transform ${dur}ms cubic-bezier(0.22, 0.72, 0.32, 1)`
          : isSettling
            ? 'transform 250ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'none'
        : 'none';

      const applySlot = (slot: HTMLDivElement | null, active: boolean) => {
        if (!slot) return;
        if (active) {
          slot.style.visibility = 'visible';
          slot.style.zIndex = '2';
          slot.style.transition = underlayTransition;
          slot.style.transform = isSlide ? `translate3d(${parallaxPct}%, 0, 0)` : 'none';
          slot.style.willChange = isSlide ? 'transform' : 'auto';
        } else {
          slot.style.visibility = 'hidden';
          slot.style.zIndex = '0';
          slot.style.transition = 'none';
          slot.style.transform = '';
          slot.style.willChange = 'auto';
        }
      };

      applySlot(prevSlot, usePrev);
      applySlot(nextSlot, useNext);
      applySlot(customSlot, useCustom);

      if (shadeEl) {
        shadeEl.style.transition = isFolding
          ? `opacity ${dur}ms ease-out`
          : isSettling
            ? 'opacity 240ms ease-out'
            : 'none';
        shadeEl.style.opacity = String(s.shadeOpacity);
        shadeEl.style.background = isSlide
          ? s.slideDir > 0
            ? isNight
              ? 'linear-gradient(to left, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.18) 100%)'
              : 'linear-gradient(to left, rgba(10,26,20,0.46) 0%, rgba(10,26,20,0.26) 45%, rgba(10,26,20,0.10) 100%)'
            : isNight
              ? 'linear-gradient(to right, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.18) 100%)'
              : 'linear-gradient(to right, rgba(10,26,20,0.46) 0%, rgba(10,26,20,0.26) 45%, rgba(10,26,20,0.10) 100%)'
          : s.hinge === 'right center'
            ? isNight
              ? 'linear-gradient(to left, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.36) 28%, rgba(0,0,0,0.12) 62%, transparent 100%)'
              : 'linear-gradient(to left, rgba(10,26,20,0.42) 0%, rgba(10,26,20,0.2) 28%, rgba(10,26,20,0.06) 62%, transparent 100%)'
            : isNight
              ? 'linear-gradient(to right, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.36) 28%, rgba(0,0,0,0.12) 62%, transparent 100%)'
              : 'linear-gradient(to right, rgba(10,26,20,0.42) 0%, rgba(10,26,20,0.2) 28%, rgba(10,26,20,0.06) 62%, transparent 100%)';
      }

      if (topWrap) {
        const opacityDelay = s.startFromAngle > 55 ? 0 : Math.round(dur * 0.45);
        const opacityDur = Math.max(110, dur - opacityDelay);
        topWrap.style.transformOrigin = isSlide ? 'center center' : s.hinge;
        topWrap.style.backfaceVisibility = isSlide ? '' : 'hidden';
        topWrap.style.willChange = isSlide ? 'transform' : 'transform, opacity';
        topWrap.style.transition = isSlide
          ? isFolding
            ? `transform ${dur}ms cubic-bezier(0.22, 0.72, 0.32, 1)`
            : isSettling
              ? 'transform 250ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none'
          : isFolding
            ? `transform ${dur}ms cubic-bezier(0.24, 0.65, 0.36, 1), opacity ${opacityDur}ms ease-in ${opacityDelay}ms`
            : isSettling
              ? 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease-out'
              : 'none';
        topWrap.style.transform = isSlide
          ? `translate3d(${s.slidePct}%, 0, 0)`
          : `rotateY(${s.angleDeg}deg) scaleX(${s.scaleX})`;
        topWrap.style.opacity = isSlide ? '1' : String(s.opacity);
        topWrap.style.boxShadow = isSlide
          ? s.slideDir > 0
            ? '-18px 0 36px rgba(0, 0, 0, 0.28)'
            : '18px 0 36px rgba(0, 0, 0, 0.28)'
          : s.hinge === 'right center'
            ? `-14px 0 28px rgba(0, 0, 0, ${0.2 * s.shadeOpacity})`
            : `14px 0 28px rgba(0, 0, 0, ${0.2 * s.shadeOpacity})`;
      }

      if (topSpec) {
        if (!isSlide) {
          topSpec.style.display = 'block';
          topSpec.style.transition = isFolding || isSettling ? 'opacity 220ms ease-out' : 'none';
          topSpec.style.opacity = String(Math.min(1, s.shadeOpacity * 0.72));
          topSpec.style.background =
            s.hinge === 'right center'
              ? 'linear-gradient(to left, rgba(0,0,0,0.22) 0%, rgba(255,255,255,0.16) 24%, rgba(0,0,0,0.05) 70%, rgba(0,0,0,0.16) 100%)'
              : 'linear-gradient(to right, rgba(0,0,0,0.22) 0%, rgba(255,255,255,0.16) 24%, rgba(0,0,0,0.05) 70%, rgba(0,0,0,0.16) 100%)';
        } else {
          topSpec.style.display = 'none';
        }
      }
    },
    []
  );

  // Pre-warm adjacent pages shortly after landing on a page so drag start is instantaneous
  useEffect(() => {
    prewarmReadyPageRef.current = 0;
    setPrewarmReadyPage(0);
    const t = window.setTimeout(() => {
      prewarmReadyPageRef.current = page;
      setPrewarmReadyPage(page);
    }, 60);
    return () => window.clearTimeout(t);
  }, [page]);

  // Keep DOM transforms aligned if an underlay slot mounts asynchronously (e.g. fallback jump or rapid swipe)
  useLayoutEffect(() => {
    if (motionStateRef.current.phase !== 'idle') {
      applyMotionToDom(motionStateRef.current);
    }
  }, [dragTargetPage, prewarmReadyPage, applyMotionToDom]);

  // Reset top sheet transform synchronously on the exact React commit of a new page (prevents any flash)
  useLayoutEffect(() => {
    if (pendingTargetPageRef.current === null) {
      applyMotionToDom({
        phase: 'idle',
        mode: 'flip',
        targetPage: null,
        angleDeg: 0,
        scaleX: 1,
        slidePct: 0,
        slideDir: 1,
        hinge: currentHingeRef.current,
        opacity: 1,
        shadeOpacity: 0,
        durationMs: 320,
        startFromAngle: 0,
      });
    }
  }, [page, applyMotionToDom]);

  const clearAnimTimers = useCallback(() => {
    for (const id of animTimersRef.current) {
      window.clearTimeout(id);
      window.cancelAnimationFrame(id);
    }
    animTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      clearAnimTimers();
    };
  }, [clearAnimTimers]);

  const goToPage = useCallback(
    (target: number) => {
      clearAnimTimers();
      pendingTargetPageRef.current = null;
      activeDragBasePageRef.current = null;
      currentAngleRef.current = 0;
      currentSlidePctRef.current = 0;
      dragTargetReactRef.current = null;
      setDragTargetPage(null);
      const clamped = Math.max(1, Math.min(604, target));
      const cached = pageMemoryCache.get(clamped);
      if (cached) {
        setPageData(cached);
        setLoading(false);
      }
      applyMotionToDom({
        phase: 'idle',
        mode: 'flip',
        targetPage: null,
        angleDeg: 0,
        scaleX: 1,
        slidePct: 0,
        slideDir: 1,
        hinge: currentHingeRef.current,
        opacity: 1,
        shadeOpacity: 0,
        durationMs: 320,
        startFromAngle: 0,
      });
      setPage(clamped);
    },
    [applyMotionToDom, clearAnimTimers]
  );

  const settleBack = useCallback(() => {
    clearAnimTimers();
    pendingTargetPageRef.current = null;
    currentAngleRef.current = 0;
    currentSlidePctRef.current = 0;
    const prev = motionStateRef.current;
    applyMotionToDom({
      ...prev,
      phase: 'settling',
      angleDeg: 0,
      scaleX: 1,
      slidePct: 0,
      hinge: currentHingeRef.current,
      opacity: 1,
      shadeOpacity: 0,
    });
    const t = window.setTimeout(() => {
      activeDragBasePageRef.current = null;
      dragTargetReactRef.current = null;
      setDragTargetPage(null);
      applyMotionToDom({
        phase: 'idle',
        mode: 'flip',
        targetPage: null,
        angleDeg: 0,
        scaleX: 1,
        slidePct: 0,
        slideDir: 1,
        hinge: currentHingeRef.current,
        opacity: 1,
        shadeOpacity: 0,
        durationMs: 320,
        startFromAngle: 0,
      });
    }, 270);
    animTimersRef.current.push(t);
  }, [applyMotionToDom, clearAnimTimers]);

  const triggerAnimatedPageTurn = useCallback(
    (target: number, swipeSign: 1 | -1, fromDrag = false) => {
      const clamped = Math.max(1, Math.min(604, target));
      if (clamped === page) {
        settleBack();
        return;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        goToPage(clamped);
        return;
      }

      clearAnimTimers();
      prefetchPage(clamped);
      pendingTargetPageRef.current = clamped;
      activeDragBasePageRef.current = page;

      const isAdjacentPrewarmed =
        prewarmReadyPageRef.current === page && (clamped === page + 1 || clamped === page - 1);
      if (!isAdjacentPrewarmed && dragTargetReactRef.current !== clamped) {
        dragTargetReactRef.current = clamped;
        setDragTargetPage(clamped);
      }

      const mode = getBookTransitionMode(page, clamped);

      if (mode === 'slide') {
        const startPct = fromDrag ? Math.abs(currentSlidePctRef.current) : 0;
        const remainingRatio = Math.max(0.28, (100 - Math.min(98, startPct)) / 100);
        const slideDurationMs = Math.round(300 * remainingRatio);
        const targetPct = swipeSign * 100;

        const startSlide = () => {
          currentSlidePctRef.current = targetPct;
          applyMotionToDom({
            phase: 'folding',
            mode: 'slide',
            targetPage: clamped,
            angleDeg: 0,
            scaleX: 1,
            slidePct: targetPct,
            slideDir: swipeSign,
            hinge: currentHingeRef.current,
            opacity: 1,
            shadeOpacity: 0,
            durationMs: slideDurationMs,
            startFromAngle: 0,
          });

          const doneTimer = window.setTimeout(() => {
            pendingTargetPageRef.current = null;
            activeDragBasePageRef.current = null;
            currentAngleRef.current = 0;
            currentSlidePctRef.current = 0;
            dragTargetReactRef.current = null;
            const cachedTarget = pageMemoryCache.get(clamped);
            if (cachedTarget) {
              setPageData(cachedTarget);
              setLoading(false);
            }
            setDragTargetPage(null);
            setPage(clamped);
          }, slideDurationMs + 16);

          animTimersRef.current.push(doneTimer);
        };

        if (fromDrag && hasPaintedDragRef.current) {
          startSlide();
        } else {
          const initialPct = fromDrag ? currentSlidePctRef.current : 0;
          const initialShade = fromDrag
            ? Math.max(0.16, 0.88 * (1 - (Math.abs(initialPct) / 100) * 0.68))
            : 0.75;
          currentSlidePctRef.current = initialPct;
          applyMotionToDom({
            phase: 'preparing',
            mode: 'slide',
            targetPage: clamped,
            angleDeg: 0,
            scaleX: 1,
            slidePct: initialPct,
            slideDir: swipeSign,
            hinge: currentHingeRef.current,
            opacity: 1,
            shadeOpacity: initialShade,
            durationMs: slideDurationMs,
            startFromAngle: 0,
          });
          const raf1 = window.requestAnimationFrame(() => {
            const raf2 = window.requestAnimationFrame(startSlide);
            animTimersRef.current.push(raf2);
          });
          animTimersRef.current.push(raf1);
        }
        return;
      }

      const foldHinge: 'left center' | 'right center' =
        swipeSign > 0 ? 'right center' : 'left center';
      currentHingeRef.current = foldHinge;

      const startAngle = fromDrag ? Math.abs(currentAngleRef.current) : 0;
      const remainingRatio = Math.max(0.32, (92 - Math.min(89, startAngle)) / 92);
      const foldDurationMs = Math.round(350 * remainingRatio);
      const foldAngle = swipeSign * 92;

      const startFold = () => {
        currentAngleRef.current = foldAngle;
        applyMotionToDom({
          phase: 'folding',
          mode: 'flip',
          targetPage: clamped,
          angleDeg: foldAngle,
          scaleX: 1,
          slidePct: 0,
          slideDir: 1,
          hinge: foldHinge,
          opacity: 0,
          shadeOpacity: 0,
          durationMs: foldDurationMs,
          startFromAngle: startAngle,
        });

        const doneTimer = window.setTimeout(() => {
          pendingTargetPageRef.current = null;
          activeDragBasePageRef.current = null;
          currentAngleRef.current = 0;
          currentSlidePctRef.current = 0;
          dragTargetReactRef.current = null;
          const cachedTarget = pageMemoryCache.get(clamped);
          if (cachedTarget) {
            setPageData(cachedTarget);
            setLoading(false);
          }
          setDragTargetPage(null);
          setPage(clamped);
        }, foldDurationMs + 16);

        animTimersRef.current.push(doneTimer);
      };

      if (fromDrag && hasPaintedDragRef.current) {
        startFold();
      } else {
        const prev = motionStateRef.current;
        const initialAngle = fromDrag ? currentAngleRef.current : 0;
        currentAngleRef.current = initialAngle;
        applyMotionToDom({
          phase: 'preparing',
          mode: 'flip',
          targetPage: clamped,
          angleDeg: initialAngle,
          scaleX: fromDrag ? prev.scaleX : 1,
          slidePct: 0,
          slideDir: 1,
          hinge: foldHinge,
          opacity: 1,
          shadeOpacity: fromDrag ? prev.shadeOpacity : 0.28,
          durationMs: foldDurationMs,
          startFromAngle: startAngle,
        });
        const raf1 = window.requestAnimationFrame(() => {
          const raf2 = window.requestAnimationFrame(startFold);
          animTimersRef.current.push(raf2);
        });
        animTimersRef.current.push(raf1);
      }
    },
    [applyMotionToDom, clearAnimTimers, getBookTransitionMode, goToPage, page, prefetchPage, settleBack]
  );

  const loadVerseTafsir = useCallback(async (surahId: number, verseNumber: number) => {
    const key = `${surahId}:${verseNumber}`;
    const cached = tafsirCacheRef.current.get(key);
    if (cached) {
      setTafsirState({ loading: false, teks: cached.teks, meta: cached.meta, error: null });
      return;
    }

    setTafsirState({ loading: true, teks: null, meta: null, error: null });
    try {
      const res = await fetch(`/api/quran/tafsir/${surahId}?ayah=${verseNumber}`);
      const data = (await res.json()) as {
        teks?: string;
        tempatTurun?: string;
        arti?: string;
        error?: string;
      };
      if (!res.ok || !data.teks) {
        throw new Error(data.error || 'Gagal memuat tafsir ayat tersebut.');
      }
      const metaParts = [data.tempatTurun, data.arti ? `Arti: ${data.arti}` : ''].filter(Boolean);
      const meta = metaParts.join(' · ');
      tafsirCacheRef.current.set(key, { teks: data.teks, meta });
      setTafsirState({ loading: false, teks: data.teks, meta, error: null });
    } catch (err) {
      setTafsirState({
        loading: false,
        teks: null,
        meta: null,
        error: err instanceof Error ? err.message : 'Gagal memuat tafsir Kemenag RI.',
      });
    }
  }, []);

  // Load Tafsir automatically whenever Tafsir view is opened or switched
  useEffect(() => {
    if (!focusedDetailModal || focusedDetailModal.tab !== 'tafsir') return;
    const [surahStr, ayahStr] = focusedDetailModal.verseKey.split(':');
    const sId = Number(surahStr);
    const aNum = Number(ayahStr);
    if (sId > 0 && aNum > 0) {
      loadVerseTafsir(sId, aNum);
    }
  }, [focusedDetailModal, loadVerseTafsir]);

  // Update active surah for Murotal when page changes (keep "Pergi ke" fields empty)
  useEffect(() => {
    if (pageData?.verses?.[0]) {
      setMurotalSurahId(pageData.verses[0].surahId);
    }
    if (!audioRef.current) {
      setMurotalFromAyat('');
      setMurotalToAyat('');
    }
  }, [pageData]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (menuOpen || hudVisible || translationSheetOpen || longPressChoiceVerseKey || focusedDetailModal) {
        if (e.key === 'Escape') {
          setHudVisible(false);
          setTranslationSheetOpen(false);
          setLongPressChoiceVerseKey(null);
          setFocusedDetailModal(null);
          setMenuOpen(false);
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        const target = swipeMode === 'rtl' ? page + 1 : page - 1;
        if (target >= 1 && target <= 604) {
          triggerAnimatedPageTurn(target, swipeMode === 'rtl' ? 1 : -1);
        }
      } else if (e.key === 'ArrowRight') {
        const target = swipeMode === 'rtl' ? page - 1 : page + 1;
        if (target >= 1 && target <= 604) {
          triggerAnimatedPageTurn(target, swipeMode === 'rtl' ? -1 : 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, menuOpen, hudVisible, translationSheetOpen, longPressChoiceVerseKey, focusedDetailModal, swipeMode, triggerAnimatedPageTurn]);

  // Window-bound pointer/touch drag, tap & long-press handlers
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      menuOpen ||
      translationSheetOpen ||
      hudVisible ||
      longPressChoiceVerseKey !== null ||
      focusedDetailModal !== null
    ) {
      return;
    }
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('button, input, select, a')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    // If previous page-turn exit animation was still mid-flight, finish swap cleanly first
    let dragBasePage = page;
    if (pendingTargetPageRef.current !== null) {
      const pending = pendingTargetPageRef.current;
      dragBasePage = pending;
      clearAnimTimers();
      pendingTargetPageRef.current = null;
      currentAngleRef.current = 0;
      currentSlidePctRef.current = 0;
      dragTargetReactRef.current = null;
      setDragTargetPage(null);
      const cachedPending = pageMemoryCache.get(pending);
      if (cachedPending) {
        setPageData(cachedPending);
        setLoading(false);
      }
      applyMotionToDom({
        phase: 'idle',
        mode: 'flip',
        targetPage: null,
        angleDeg: 0,
        scaleX: 1,
        slidePct: 0,
        slideDir: 1,
        hinge: currentHingeRef.current,
        opacity: 1,
        shadeOpacity: 0,
        durationMs: 320,
        startFromAngle: 0,
      });
      setPage(pending);
    } else {
      clearAnimTimers();
    }

    activeDragBasePageRef.current = dragBasePage;
    if (prewarmReadyPageRef.current !== dragBasePage) {
      prewarmReadyPageRef.current = dragBasePage;
      setPrewarmReadyPage(dragBasePage);
    }

    const directVerseKey =
      targetEl.closest('[data-verse-key]')?.getAttribute('data-verse-key') ||
      targetEl.closest('[data-row-verse-key]')?.getAttribute('data-row-verse-key') ||
      (targetEl.closest('[data-mushaf-content]') ? pageData?.verses?.[0]?.verseKey ?? null : null);

    const now = performance.now();
    pointerStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startTime: now,
      lastX: e.clientX,
      lastTime: now,
      velocityX: 0,
      axis: null,
      maxMoved: 0,
    };
    didDragRef.current = false;
    longPressTriggeredRef.current = false;
    hasPaintedDragRef.current = false;
    dragRafScheduledRef.current = false;

    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (directVerseKey) {
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        longPressTriggeredRef.current = true;
        pointerStartRef.current = null;
        activeDragBasePageRef.current = null;
        currentAngleRef.current = 0;
        currentSlidePctRef.current = 0;
        applyMotionToDom({
          phase: 'idle',
          mode: 'flip',
          targetPage: null,
          angleDeg: 0,
          scaleX: 1,
          slidePct: 0,
          slideDir: 1,
          hinge: currentHingeRef.current,
          opacity: 1,
          shadeOpacity: 0,
          durationMs: 320,
          startFromAngle: 0,
        });
        setSelectedVerseKey(directVerseKey);
        navigator.vibrate?.(15);
        setLongPressChoiceVerseKey(directVerseKey);
      }, 450);
    }

    const clearLongPress = () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };

    const resolveTargetForDrag = (dx: number): number | null => {
      if (dx === 0) return null;
      if (swipeMode === 'rtl') {
        if (dx > 0 && dragBasePage < 604) return dragBasePage + 1;
        if (dx < 0 && dragBasePage > 1) return dragBasePage - 1;
      } else {
        if (dx < 0 && dragBasePage < 604) return dragBasePage + 1;
        if (dx > 0 && dragBasePage > 1) return dragBasePage - 1;
      }
      return null;
    };

    const onMove = (ev: PointerEvent) => {
      const state = pointerStartRef.current;
      if (!state) return;

      const dx = ev.clientX - state.x;
      const dy = ev.clientY - state.y;
      state.maxMoved = Math.max(state.maxMoved, Math.abs(dx), Math.abs(dy));

      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        clearLongPress();
      }

      if (state.axis === null) {
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
        state.axis = Math.abs(dx) >= Math.abs(dy) * 0.55 ? 'x' : 'y';
      }

      if (state.axis !== 'x') return;

      didDragRef.current = true;
      if (!dragRafScheduledRef.current) {
        dragRafScheduledRef.current = true;
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            hasPaintedDragRef.current = true;
          });
        });
      }
      const moveNow = performance.now();
      const dt = Math.max(8, moveNow - state.lastTime);
      const instantVx = (ev.clientX - state.lastX) / dt;
      state.velocityX = state.velocityX * 0.45 + instantVx * 0.55;
      state.lastX = ev.clientX;
      state.lastTime = moveNow;

      const containerWidth = pageContainerRef.current?.clientWidth || 380;
      const perspectivePx = 2000;
      const absDx = Math.abs(dx);
      const targetPage = resolveTargetForDrag(dx);
      const mode = getBookTransitionMode(dragBasePage, targetPage);
      const hinge: 'left center' | 'right center' = dx >= 0 ? 'right center' : 'left center';
      currentHingeRef.current = hinge;

      if (
        targetPage !== null &&
        (prewarmReadyPageRef.current !== dragBasePage ||
          (targetPage !== dragBasePage + 1 && targetPage !== dragBasePage - 1)) &&
        dragTargetReactRef.current !== targetPage
      ) {
        dragTargetReactRef.current = targetPage;
        setDragTargetPage(targetPage);
      }

      if (mode === 'slide' && targetPage !== null) {
        prefetchPage(targetPage);
        const slideDir: 1 | -1 = dx >= 0 ? 1 : -1;
        const slidePct = Math.max(-100, Math.min(100, (dx / containerWidth) * 100));
        const slideProgress = Math.min(1, absDx / containerWidth);
        const slideShade = Math.max(0.16, 0.88 * (1 - slideProgress * 0.68));
        currentAngleRef.current = 0;
        currentSlidePctRef.current = slidePct;
        applyMotionToDom({
          phase: 'dragging',
          mode: 'slide',
          targetPage,
          angleDeg: 0,
          scaleX: 1,
          slidePct,
          slideDir,
          hinge,
          opacity: 1,
          shadeOpacity: slideShade,
          durationMs: 300,
          startFromAngle: 0,
        });
        return;
      }

      currentSlidePctRef.current = 0;
      let angleDeg = 0;
      let scaleX = 1;
      let opacity = 1;
      let shadeOpacity = 0;

      if (targetPage !== null) {
        prefetchPage(targetPage);
        const progress = Math.min(1, absDx / containerWidth);
        const liftCurve = Math.pow(progress, 0.72);
        const thetaAbs = liftCurve * 89;
        const rad = (thetaAbs * Math.PI) / 180;
        const rawSpanFrac = Math.max(
          0.02,
          Math.cos(rad) *
            (perspectivePx / Math.max(150, perspectivePx - containerWidth * Math.sin(rad)))
        );
        const desiredScreenSpanFrac = Math.max(0.03, 1 - progress);
        scaleX = Math.max(0.25, Math.min(1, desiredScreenSpanFrac / rawSpanFrac));
        angleDeg = (dx >= 0 ? 1 : -1) * thetaAbs;
        opacity = progress > 0.85 ? Math.max(0.55, 1 - (progress - 0.85) * 3) : 1;
        shadeOpacity = Math.min(1, 0.32 + (1 - progress * 0.5) * 0.68);
      } else {
        const progress = Math.min(1, absDx / 220);
        const thetaAbs = Math.pow(progress, 0.72) * 18;
        const rad = (thetaAbs * Math.PI) / 180;
        const rawSpanFrac = Math.max(
          0.05,
          Math.cos(rad) *
            (perspectivePx / Math.max(150, perspectivePx - containerWidth * Math.sin(rad)))
        );
        const desiredScreenSpanFrac = Math.max(0.75, 1 - (absDx * 0.24) / containerWidth);
        scaleX = Math.max(0.9, Math.min(1, desiredScreenSpanFrac / rawSpanFrac));
        angleDeg = (dx >= 0 ? 1 : -1) * thetaAbs;
        shadeOpacity = progress * 0.35;
      }

      currentAngleRef.current = angleDeg;
      applyMotionToDom({
        phase: 'dragging',
        mode: 'flip',
        targetPage,
        angleDeg,
        scaleX,
        slidePct: 0,
        slideDir: 1,
        hinge,
        opacity,
        shadeOpacity,
        durationMs: 320,
        startFromAngle: 0,
      });
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onCancel = () => {
      cleanupListeners();
      clearLongPress();
      longPressTriggeredRef.current = false;
      pointerStartRef.current = null;
      settleBack();
    };

    const onEnd = (ev: PointerEvent) => {
      cleanupListeners();
      clearLongPress();

      if (longPressTriggeredRef.current) {
        longPressTriggeredRef.current = false;
        pointerStartRef.current = null;
        activeDragBasePageRef.current = null;
        currentAngleRef.current = 0;
        currentSlidePctRef.current = 0;
        applyMotionToDom({
          phase: 'idle',
          mode: 'flip',
          targetPage: null,
          angleDeg: 0,
          scaleX: 1,
          slidePct: 0,
          slideDir: 1,
          hinge: currentHingeRef.current,
          opacity: 1,
          shadeOpacity: 0,
          durationMs: 320,
          startFromAngle: 0,
        });
        return;
      }

      const state = pointerStartRef.current;
      if (!state) return;

      const dx = ev.clientX - state.x;
      const dy = ev.clientY - state.y;
      const wasTap = state.maxMoved < 10 && Math.abs(dx) < 10 && Math.abs(dy) < 10;
      const axis = state.axis;

      pointerStartRef.current = null;

      if (wasTap) {
        activeDragBasePageRef.current = null;
        currentAngleRef.current = 0;
        currentSlidePctRef.current = 0;
        applyMotionToDom({
          phase: 'idle',
          mode: 'flip',
          targetPage: null,
          angleDeg: 0,
          scaleX: 1,
          slidePct: 0,
          slideDir: 1,
          hinge: currentHingeRef.current,
          opacity: 1,
          shadeOpacity: 0,
          durationMs: 320,
          startFromAngle: 0,
        });
        hudBackdropDownRef.current = false;
        setHudVisible((prev) => !prev);
        return;
      }

      if (axis !== 'x') {
        settleBack();
        return;
      }

      const containerWidth = pageContainerRef.current?.clientWidth || 380;
      // Strict 3/4 (75%) drag threshold: new page never opens before dragging 3/4 across the page
      const commitThreshold = containerWidth * 0.75;
      const committed = Math.abs(dx) >= commitThreshold;
      const targetPage = resolveTargetForDrag(dx);

      if (committed && targetPage !== null) {
        triggerAnimatedPageTurn(targetPage, dx >= 0 ? 1 : -1, true);
      } else {
        settleBack();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onCancel);
  };

  // Trackpad two-finger horizontal swipe support on laptop
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (
      menuOpen ||
      translationSheetOpen ||
      hudVisible ||
      longPressChoiceVerseKey !== null ||
      focusedDetailModal !== null
    ) {
      return;
    }
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2 || Math.abs(e.deltaX) < 34) return;
    const now = Date.now();
    if (now - wheelCooldownRef.current < 620) return;
    wheelCooldownRef.current = now;

    if (swipeMode === 'rtl') {
      if (e.deltaX < 0 && page < 604) triggerAnimatedPageTurn(page + 1, 1);
      else if (e.deltaX > 0 && page > 1) triggerAnimatedPageTurn(page - 1, -1);
    } else {
      if (e.deltaX > 0 && page < 604) triggerAnimatedPageTurn(page + 1, -1);
      else if (e.deltaX < 0 && page > 1) triggerAnimatedPageTurn(page - 1, 1);
    }
  };

  const activePageData = useMemo(() => {
    void cacheTick;
    if (pageData?.pageNumber === page) return pageData;
    return pageMemoryCache.get(page) ?? null;
  }, [cacheTick, page, pageData]);

  const prevPageData = useMemo(() => {
    void cacheTick;
    if (page <= 1) return null;
    return pageMemoryCache.get(page - 1) ?? null;
  }, [cacheTick, page]);

  const nextPageData = useMemo(() => {
    void cacheTick;
    if (page >= 604) return null;
    return pageMemoryCache.get(page + 1) ?? null;
  }, [cacheTick, page]);

  const customUnderlayPageData = useMemo(() => {
    void cacheTick;
    if (!dragTargetPage) return null;
    if (dragTargetPage === page) return activePageData;
    return pageMemoryCache.get(dragTargetPage) ?? null;
  }, [activePageData, cacheTick, dragTargetPage, page]);

  const chapterMetaById = useMemo<ChapterMetaMap>(() => {
    const map: ChapterMetaMap = {};
    for (const ch of chapters) {
      map[ch.id] = {
        versesCount: ch.verses_count,
        revelationPlace: ch.revelation_place,
      };
    }
    return map;
  }, [chapters]);

  const handleToggleHud = useCallback(() => setHudVisible((prev) => !prev), []);
  const handleOpenMenu = useCallback(() => setMenuOpen(true), []);
  const handleMarkerClick = useCallback((info: string) => setActiveMarkerInfo(info), []);
  const handleDismissMarker = useCallback(() => setActiveMarkerInfo(null), []);
  const handleRetryPage = useCallback(() => loadPage(page), [loadPage, page]);

  useEffect(() => {
    setActiveMarkerInfo(null);
  }, [page]);

  const headerSurahLabel = useMemo(() => {
    if (!pageData || pageData.verses.length === 0) return 'Al-Qur’an';
    const first = pageData.verses[0];
    return `${first.surahId}. ${first.surahName}`;
  }, [pageData]);

  const isBookmarked = useMemo(
    () => bookmarks.some((b) => b.page === page),
    [bookmarks, page]
  );

  const toggleBookmark = () => {
    const next = isBookmarked
      ? bookmarks.filter((b) => b.page !== page)
      : [
          {
            page,
            label: `${headerSurahLabel} (Hal. ${page})`,
            savedAt: new Date().toLocaleDateString('id-ID'),
          },
          ...bookmarks,
        ];
    setBookmarks(next);
    try {
      localStorage.setItem('mushaf_bookmarks', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlaying(false);
    setActiveAudioItem(null);
    audioQueueRef.current = [];
    audioQueuePosRef.current = -1;
  }, []);

  const syncPageForVerseIfNeeded = useCallback(
    (surahId: number, verseNumber: number, verseKey: string) => {
      const currentCached = pageMemoryCache.get(currentPageRef.current);
      if (currentCached?.verses.some((v) => v.verseKey === verseKey)) {
        return;
      }
      fetch(`/api/quran/verse-page?surah=${surahId}&ayah=${verseNumber}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { pageNumber?: number } | null) => {
          if (data?.pageNumber && data.pageNumber !== currentPageRef.current) {
            goToPage(data.pageNumber);
          }
        })
        .catch(() => {});
    },
    [goToPage]
  );

  const playQueueAt = useCallback(
    (pos: number, qoriOverride?: string) => {
      const queue = audioQueueRef.current;
      if (pos < 0 || pos >= queue.length) {
        stopAudio();
        return;
      }

      if (audioRef.current) audioRef.current.pause();

      const item = queue[pos];
      const activeQori = qoriOverride !== undefined ? qoriOverride : selectedQori || DEFAULT_QORI_ID;
      const audio = new Audio(getAudioUrlForVerse(item.verseKey, activeQori));
      audioRef.current = audio;
      audioQueuePosRef.current = pos;
      setActiveAudioItem({
        verseKey: item.verseKey,
        surahName: item.surahName,
        verseNumber: item.verseNumber,
      });
      setSelectedVerseKey(item.verseKey);
      setIsPlaying(true);

      syncPageForVerseIfNeeded(item.surahId, item.verseNumber, item.verseKey);

      audio.onended = () => playQueueAt(pos + 1, activeQori);
      audio.onerror = () => stopAudio();
      audio.play().catch(() => setIsPlaying(false));
    },
    [selectedQori, stopAudio, syncPageForVerseIfNeeded]
  );

  const playPageFromIndex = useCallback(
    (startIdx: number) => {
      if (!pageData || pageData.verses.length === 0) return;
      audioQueueRef.current = pageData.verses.map((v) => ({
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: v.surahName,
        verseNumber: v.verseNumber,
      }));
      playQueueAt(Math.max(0, Math.min(startIdx, pageData.verses.length - 1)));
    },
    [pageData, playQueueAt]
  );

  const pageSurahs = useMemo(() => {
    if (!pageData) return [];
    const seen = new Map<number, { surahId: number; surahName: string }>();
    for (const v of pageData.verses) {
      if (!seen.has(v.surahId)) {
        seen.set(v.surahId, { surahId: v.surahId, surahName: v.surahName });
      }
    }
    return Array.from(seen.values());
  }, [pageData]);

  const activeMurotalChapter = useMemo(
    () => chapters.find((c) => c.id === murotalSurahId) ?? null,
    [chapters, murotalSurahId]
  );

  const playMurotalSelection = () => {
    if (!pageData || pageData.verses.length === 0) return;

    const fromRaw = murotalFromAyat.trim();
    const toRaw = murotalToAyat.trim();

    // If user leaves ayat inputs empty, automatically recite the active Mushaf page
    if (!fromRaw && !toRaw) {
      audioQueueRef.current = pageData.verses.map((v) => ({
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: v.surahName,
        verseNumber: v.verseNumber,
      }));
      playQueueAt(0, selectedQori || DEFAULT_QORI_ID);
      return;
    }

    // Custom ayah range on the opened surah (e.g. Al-Baqarah 1 - 286)
    const maxAyat = activeMurotalChapter?.verses_count || 286;
    const surahName =
      activeMurotalChapter?.name_simple ||
      pageSurahs.find((s) => s.surahId === murotalSurahId)?.surahName ||
      `Surah ${murotalSurahId}`;

    const startNum = fromRaw ? Math.max(1, Math.min(maxAyat, Math.round(Number(fromRaw) || 1))) : 1;
    const endNum = toRaw
      ? Math.max(startNum, Math.min(maxAyat, Math.round(Number(toRaw) || startNum)))
      : maxAyat;

    const queue: Array<{ verseKey: string; surahId: number; surahName: string; verseNumber: number }> = [];
    for (let ayah = startNum; ayah <= endNum; ayah++) {
      queue.push({
        verseKey: `${murotalSurahId}:${ayah}`,
        surahId: murotalSurahId,
        surahName,
        verseNumber: ayah,
      });
    }
    audioQueueRef.current = queue;
    playQueueAt(0, selectedQori || DEFAULT_QORI_ID);
  };

  const togglePlayPauseMurotal = () => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    if (audioQueuePosRef.current >= 0 && audioRef.current) {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
      return;
    }
    playMurotalSelection();
  };

  const selectedGoChapter = useMemo(() => {
    const id = Number(goSurah);
    return Number.isFinite(id) && id > 0 ? chapters.find((c) => c.id === id) ?? null : null;
  }, [chapters, goSurah]);

  const handleGoToVerse = async (e: React.FormEvent) => {
    e.preventDefault();
    setJumpError(null);
    const surahId = Number(goSurah);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      setJumpError('Masukkan nomor urutan surat 1–114.');
      return;
    }

    const maxAyat = selectedGoChapter?.verses_count || 286;
    const rawAyat = goAyat.trim() ? Number(goAyat) : 1;
    const clampedAyat = Math.max(1, Math.min(maxAyat, Math.round(rawAyat || 1)));

    setJumpingVerse(true);
    try {
      const res = await fetch(`/api/quran/verse-page?surah=${surahId}&ayah=${clampedAyat}`);
      const data = (await res.json()) as { pageNumber?: number; verseKey?: string; error?: string };
      if (!res.ok || !data.pageNumber) {
        throw new Error(data.error || 'Ayat tidak ditemukan.');
      }
      goToPage(data.pageNumber);
      setSelectedVerseKey(data.verseKey || `${surahId}:${clampedAyat}`);
      setGoSurah('');
      setGoAyat('');
      setGoSurahRevealed(false);
      setHudVisible(false);
    } catch (err) {
      if (selectedGoChapter?.pages?.[0] && clampedAyat === 1) {
        goToPage(selectedGoChapter.pages[0]);
        setGoSurah('');
        setGoAyat('');
        setGoSurahRevealed(false);
        setHudVisible(false);
      } else {
        setJumpError(err instanceof Error ? err.message : 'Gagal berpindah ke ayat tersebut.');
      }
    } finally {
      setJumpingVerse(false);
    }
  };

  const handleCopyVerse = (verse: QuranVerse) => {
    const text = `${verse.textUthmani}\n"${verse.translation}"\n(QS. ${verse.surahName}: ${verse.verseNumber})`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(verse.verseKey);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const filteredChapters = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter(
      (c) =>
        c.name_simple.toLowerCase().includes(q) ||
        (c.translated_name?.name || '').toLowerCase().includes(q) ||
        String(c.id) === q
    );
  }, [chapters, surahSearch]);

  const theme = MUSHAF_THEMES[paperTheme];

  const activeVerseKey = activeAudioItem?.verseKey ?? selectedVerseKey;

  const longPressVerse = useMemo(() => {
    if (!longPressChoiceVerseKey || !pageData) return null;
    return (
      pageData.verses.find((v) => v.verseKey === longPressChoiceVerseKey) ??
      pageData.verses[0] ??
      null
    );
  }, [longPressChoiceVerseKey, pageData]);

  const focusedDetailVerseIndex = useMemo(() => {
    if (!focusedDetailModal || !pageData) return -1;
    return pageData.verses.findIndex((v) => v.verseKey === focusedDetailModal.verseKey);
  }, [focusedDetailModal, pageData]);

  const focusedDetailVerse = useMemo(() => {
    if (!focusedDetailModal || !pageData) return null;
    return (
      pageData.verses[focusedDetailVerseIndex >= 0 ? focusedDetailVerseIndex : 0] ?? null
    );
  }, [focusedDetailModal, focusedDetailVerseIndex, pageData]);

  return (
    <div
      onPointerDown={startDrag}
      onWheel={handleWheel}
      onContextMenu={(e) => {
        if (!menuOpen && !hudVisible && !translationSheetOpen && !focusedDetailModal) {
          e.preventDefault();
        }
      }}
      onDragStart={(e) => e.preventDefault()}
      style={{
        touchAction:
          menuOpen ||
          hudVisible ||
          translationSheetOpen ||
          longPressChoiceVerseKey !== null ||
          focusedDetailModal !== null
            ? 'pan-y'
            : 'none',
        WebkitTouchCallout: 'none',
      }}
      className={`h-[100dvh] w-full overflow-hidden flex items-center justify-center relative select-none cursor-grab active:cursor-grabbing ${
        paperTheme === 'night' ? 'dark' : ''
      } ${theme.backdrop}`}
    >
      {/* Subtle Desktop Side Navigation Arrows Outside Mushaf Page */}
      <button
        type="button"
        disabled={page >= 604}
        onClick={(e) => {
          e.stopPropagation();
          triggerAnimatedPageTurn(page + 1, swipeMode === 'rtl' ? 1 : -1);
        }}
        aria-label="Halaman berikutnya"
        className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/25 hover:bg-white/40 dark:bg-white/10 dark:hover:bg-white/20 backdrop-blur-md border border-white/35 text-white disabled:opacity-20 transition-colors mr-4 cursor-pointer shrink-0"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      {/* Full-Viewport Mushaf Bahriyah Page (Zero Vertical Scroll, Direct-DOM Spread Slide + 3D Book Page-Turn) */}
      <div
        ref={pageContainerRef}
        style={{ perspective: '2000px' }}
        className={`relative h-full w-full ${
          page <= 2 ? 'max-w-[490px]' : 'max-w-[540px]'
        } flex items-center justify-center`}
      >
        {/* Bottom layer (z-0): Pre-warmed adjacent pages + directional cast shadow (zero React re-renders during drag) */}
        <div
          ref={underlayLayerRef}
          aria-hidden="true"
          style={{ visibility: 'hidden' }}
          className={`absolute inset-0 pointer-events-none z-0 overflow-hidden shadow-lg ${theme.paper}`}
        >
          {page > 1 && (prewarmReadyPage === page || dragTargetPage === page - 1) && (
            <div
              ref={underlayPrevSlotRef}
              style={{ visibility: 'hidden' }}
              className="absolute inset-0 h-full w-full"
            >
              <MushafPageSheet
                key={`underlay-prev-${page - 1}`}
                pageNumber={page - 1}
                pageData={prevPageData}
                chapterMetaMap={chapterMetaById}
                loading={!prevPageData}
                paperTheme={paperTheme}
                activeVerseKey={activeVerseKey}
                isUnderlay
              />
            </div>
          )}

          {page < 604 && (prewarmReadyPage === page || dragTargetPage === page + 1) && (
            <div
              ref={underlayNextSlotRef}
              style={{ visibility: 'hidden' }}
              className="absolute inset-0 h-full w-full"
            >
              <MushafPageSheet
                key={`underlay-next-${page + 1}`}
                pageNumber={page + 1}
                pageData={nextPageData}
                chapterMetaMap={chapterMetaById}
                loading={!nextPageData}
                paperTheme={paperTheme}
                activeVerseKey={activeVerseKey}
                isUnderlay
              />
            </div>
          )}

          {dragTargetPage !== null &&
            dragTargetPage !== page - 1 &&
            dragTargetPage !== page + 1 && (
              <div
                ref={underlayCustomSlotRef}
                style={{ visibility: 'hidden' }}
                className="absolute inset-0 h-full w-full"
              >
                <MushafPageSheet
                  key={`underlay-custom-${dragTargetPage}`}
                  pageNumber={dragTargetPage}
                  pageData={customUnderlayPageData}
                  chapterMetaMap={chapterMetaById}
                  loading={!customUnderlayPageData}
                  paperTheme={paperTheme}
                  activeVerseKey={activeVerseKey}
                  isUnderlay
                />
              </div>
            )}

          {/* Dynamic cast shadow falling onto the revealed page from the moving upper sheet */}
          <div
            ref={underlayShadeRef}
            className="absolute inset-0 z-10 pointer-events-none"
            style={{ opacity: 0 }}
          />
        </div>

        {/* Top layer (z-20): Always stays mounted in the exact same tree position; transforms driven directly via DOM refs */}
        <div ref={topSheetWrapperRef} className="relative z-20 h-full w-full">
          <div
            ref={topSheetSpecularRef}
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none z-30"
            style={{ display: 'none', opacity: 0 }}
          />

          <MushafPageSheet
            key={`active-${page}`}
            pageNumber={page}
            pageData={activePageData}
            chapterMetaMap={chapterMetaById}
            loading={loading && !activePageData}
            error={error}
            paperTheme={paperTheme}
            activeVerseKey={activeVerseKey}
            activeMarkerInfo={activeMarkerInfo}
            onToggleHud={handleToggleHud}
            onOpenMenu={handleOpenMenu}
            onMarkerClick={handleMarkerClick}
            onDismissMarker={handleDismissMarker}
            onRetry={handleRetryPage}
          />
        </div>
      </div>

      <button
        type="button"
        disabled={page <= 1}
        onClick={(e) => {
          e.stopPropagation();
          triggerAnimatedPageTurn(page - 1, swipeMode === 'rtl' ? -1 : 1);
        }}
        aria-label="Halaman sebelumnya"
        className="hidden md:flex items-center justify-center w-11 h-11 rounded-full bg-white/25 hover:bg-white/40 dark:bg-white/10 dark:hover:bg-white/20 backdrop-blur-md border border-white/35 text-white disabled:opacity-20 transition-colors ml-4 cursor-pointer shrink-0"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Unobtrusive Active Murotal Mini Bar (visible only while audio plays & popup is closed) */}
      {(isPlaying || activeAudioItem !== null) &&
        !hudVisible &&
        !longPressChoiceVerseKey &&
        !focusedDetailModal && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[440px] rounded-2xl bg-[#0B4F3B]/95 backdrop-blur-md border border-[#C89B3C]/70 text-white px-3.5 py-2 flex items-center justify-between gap-3 shadow-xl"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {activeAudioItem
                  ? `QS. ${activeAudioItem.surahName} : ${activeAudioItem.verseNumber}`
                  : 'Murotal Al-Qur’an'}
              </div>
              <div className="text-[11px] text-emerald-100/80 truncate">
                {QORI_LIST.find((q) => q.id === (selectedQori || DEFAULT_QORI_ID))?.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={togglePlayPauseMurotal}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-amber-400 text-[#0B4F3B] flex items-center justify-center cursor-pointer"
              aria-label={isPlaying ? 'Jeda murotal' : 'Lanjutkan murotal'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={stopAudio}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              aria-label="Hentikan murotal"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom-to-Center Pop-up Menu (Appears when Mushaf screen is tapped) */}
      {hudVisible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4"
          onPointerDown={(e) => {
            hudBackdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && hudBackdropDownRef.current) {
              setHudVisible(false);
            }
            hudBackdropDownRef.current = false;
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-mushaf-popup w-full max-w-[440px] max-h-[88dvh] flex flex-col rounded-2xl bg-[#FFFDF8] dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-2 border-[#C89B3C]/80 shadow-2xl overflow-hidden"
          >
            {/* Pop-up Header */}
            <div className="px-4 py-3 bg-[#0B4F3B] text-white border-b border-[#C89B3C]/60 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">
                  Menu Mushaf · Halaman {page}
                </div>
                <div className="text-[11px] text-amber-200/90 truncate tabular-nums">
                  {headerSurahLabel} · Juz {pageData?.juzNumber ?? 1}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setHudVisible(false);
                    setTranslationSheetOpen(true);
                  }}
                  className="h-9 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  Terjemahan
                </button>
                <button
                  type="button"
                  onClick={() => setHudVisible(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  aria-label="Tutup menu pop-up"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body with the 5 Menu Items */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
              {/* 1. Pergi ke (3 kolom dalam 1 baris: No. Surat ketik langsung, Ayat, OK — nilai awal kosong) */}
              <form
                onSubmit={handleGoToVerse}
                className="rounded-xl border border-[#C89B3C]/50 bg-[#FBF7EA]/70 dark:bg-slate-800/70 p-3 space-y-2"
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B4F3B] dark:text-amber-300">
                  <Navigation className="w-4 h-4 shrink-0" />
                  <span>1. Pergi ke</span>
                </div>

                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 items-center">
                  <input
                    type="number"
                    min={1}
                    max={114}
                    value={goSurah}
                    onChange={(e) => {
                      setGoSurah(e.target.value);
                      setGoSurahRevealed(false);
                      setGoAyat('');
                      setJumpError(null);
                    }}
                    onBlur={() => {
                      if (goSurah.trim()) setGoSurahRevealed(true);
                    }}
                    placeholder="No. Surat"
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                    aria-label="Nomor urutan surat (1 sampai 114)"
                  />

                  <input
                    type="number"
                    min={1}
                    max={selectedGoChapter?.verses_count || 286}
                    value={goAyat}
                    onFocus={() => {
                      if (goSurah.trim()) setGoSurahRevealed(true);
                    }}
                    onChange={(e) => {
                      setGoSurahRevealed(true);
                      setGoAyat(e.target.value);
                      setJumpError(null);
                    }}
                    placeholder="Ayat"
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                    aria-label="Nomor ayat tujuan"
                  />

                  <button
                    type="submit"
                    disabled={jumpingVerse || !goSurah.trim()}
                    className="h-10 px-4 rounded-lg bg-[#0B4F3B] hover:bg-[#0D5C46] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {jumpingVerse ? '...' : 'OK'}
                  </button>
                </div>

                {goSurahRevealed && goSurah.trim() && (
                  selectedGoChapter ? (
                    <p className="text-xs font-medium text-[#0B4F3B] dark:text-amber-300">
                      Surat ke-{selectedGoChapter.id}: {selectedGoChapter.name_simple} ({selectedGoChapter.verses_count} ayat)
                    </p>
                  ) : (
                    <p className="text-xs text-rose-600">
                      Nomor surat harus antara 1 sampai 114.
                    </p>
                  )
                )}

                {jumpError && <p className="text-xs text-rose-600">{jumpError}</p>}
              </form>

              {/* 2. Pilihan Surat dan Juz */}
              <button
                type="button"
                onClick={() => {
                  setHudVisible(false);
                  setDrawerTab('surah');
                  setMenuOpen(true);
                }}
                className="w-full min-h-[50px] rounded-xl border border-[#C89B3C]/50 bg-white dark:bg-slate-800 hover:bg-[#FBF7EA] dark:hover:bg-slate-800/80 px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-[#0B4F3B]/10 dark:bg-amber-400/15 text-[#0B4F3B] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold">2. Pilihan Surat & Juz</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Daftar 114 Surah, 30 Juz & Pengaturan Kertas
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {/* 3. Tandai Halaman */}
              <div className="rounded-xl border border-[#C89B3C]/50 bg-white dark:bg-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleBookmark}
                  className="flex-1 min-h-[42px] flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isBookmarked
                        ? 'bg-[#C89B3C]/20 text-[#9B7218] dark:text-amber-300'
                        : 'bg-[#0B4F3B]/10 dark:bg-amber-400/15 text-[#0B4F3B] dark:text-amber-300'
                    }`}
                  >
                    {isBookmarked ? (
                      <BookmarkCheck className="w-4 h-4" />
                    ) : (
                      <Bookmark className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold">
                      3. {isBookmarked ? `Halaman ${page} Ditandai` : `Tandai Halaman ${page}`}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {isBookmarked
                        ? 'Ketuk untuk menghapus penanda halaman ini'
                        : 'Simpan posisi terakhir membaca Anda'}
                    </div>
                  </div>
                </button>

                {bookmarks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setHudVisible(false);
                      setDrawerTab('bookmark');
                      setMenuOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FBF7EA] dark:bg-slate-700 border border-[#C89B3C]/50 text-[11px] font-medium text-[#0B4F3B] dark:text-amber-300 whitespace-nowrap cursor-pointer shrink-0"
                  >
                    Lihat ({bookmarks.length})
                  </button>
                )}
              </div>

              {/* 4. Murotal (Pilihan Qori & Rentang Ayat pada Surat; Kosongkan untuk putar otomatis halaman ini) */}
              <div className="rounded-xl border border-[#C89B3C]/50 bg-[#FBF7EA]/70 dark:bg-slate-800/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B4F3B] dark:text-amber-300">
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>4. Murotal</span>
                  </div>
                  {activeAudioItem && (
                    <span className="text-[11px] font-medium text-[#0D5C46] dark:text-amber-300 truncate">
                      QS. {activeAudioItem.surahName} : {activeAudioItem.verseNumber}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Pilihan Qori
                  </label>
                  <select
                    value={selectedQori}
                    onChange={(e) => setSelectedQori(e.target.value)}
                    className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                    aria-label="Pilihan Qori Murotal"
                  >
                    <option value="">Pilih Qori</option>
                    {QORI_LIST.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.name}
                      </option>
                    ))}
                  </select>
                </div>

                {pageSurahs.length > 1 && (
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Surat di Halaman Ini
                    </label>
                    <select
                      value={murotalSurahId}
                      onChange={(e) => {
                        setMurotalSurahId(Number(e.target.value));
                        setMurotalFromAyat('');
                        setMurotalToAyat('');
                      }}
                      className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                    >
                      {pageSurahs.map((s) => (
                        <option key={s.surahId} value={s.surahId}>
                          {s.surahId}. {s.surahName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    <span>
                      Ayat {activeMurotalChapter ? `QS. ${activeMurotalChapter.name_simple}` : ''}
                    </span>
                    <span className="tabular-nums">
                      (1 – {activeMurotalChapter?.verses_count || 286})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      max={activeMurotalChapter?.verses_count || 286}
                      value={murotalFromAyat}
                      onChange={(e) => setMurotalFromAyat(e.target.value)}
                      placeholder="Dari ayat"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                      aria-label="Dari ayat"
                    />
                    <input
                      type="number"
                      min={1}
                      max={activeMurotalChapter?.verses_count || 286}
                      value={murotalToAyat}
                      onChange={(e) => setMurotalToAyat(e.target.value)}
                      placeholder="Sampai ayat"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0B4F3B]"
                      aria-label="Sampai ayat"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={isPlaying ? togglePlayPauseMurotal : playMurotalSelection}
                    className="flex-1 h-10 rounded-lg bg-[#0B4F3B] hover:bg-[#0D5C46] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Jeda Audio' : 'Putar Murotal'}</span>
                  </button>

                  {(isPlaying || activeAudioItem !== null) && (
                    <button
                      type="button"
                      onClick={stopAudio}
                      className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 5. Kembali ke Beranda / Menu */}
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setHudVisible(false);
                  onBack();
                }}
                className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/70 px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>5. Kembali ke Beranda / Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Long-Press Action Pop-up ("Lihat Terjemah" & "Lihat Tafsir") */}
      {longPressChoiceVerseKey && longPressVerse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setLongPressChoiceVerseKey(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-mushaf-popup w-full max-w-[380px] rounded-2xl bg-[#FFFDF8] dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-2 border-[#C89B3C]/85 shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#0B4F3B] text-white border-b border-[#C89B3C]/60 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate tabular-nums">
                  QS. {longPressVerse.surahName} : Ayat {longPressVerse.verseNumber}
                </div>
                <div className="text-[11px] text-amber-200/90 truncate tabular-nums">
                  Halaman {page} · Juz {longPressVerse.juzNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLongPressChoiceVerseKey(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/15 flex items-center justify-center cursor-pointer"
                aria-label="Tutup pop-up ayat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              <p
                dir="rtl"
                className="font-arabic text-lg leading-relaxed text-slate-800 dark:text-slate-100 line-clamp-2 text-right px-3 py-2 rounded-xl bg-[#FBF7EA] dark:bg-slate-800/80 border border-[#C89B3C]/40"
              >
                {longPressVerse.textUthmani}
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const targetKey = longPressVerse.verseKey;
                    setLongPressChoiceVerseKey(null);
                    setFocusedDetailModal({ verseKey: targetKey, tab: 'terjemah' });
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0B4F3B] hover:bg-[#0D5C46] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Lihat Terjemah</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const targetKey = longPressVerse.verseKey;
                    setLongPressChoiceVerseKey(null);
                    setFocusedDetailModal({ verseKey: targetKey, tab: 'tafsir' });
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-[#C89B3C] bg-[#FBF7EA] hover:bg-[#F4EBD1] dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0B4F3B] dark:text-amber-300 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Lihat Tafsir</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Focused Verse Detail Modal (Terjemah / Tafsir Kemenag RI for the long-pressed verse) */}
      {focusedDetailModal && focusedDetailVerse && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setFocusedDetailModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-mushaf-popup w-full sm:max-w-lg max-h-[86dvh] bg-[#FFFDF8] dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-2xl border-t-2 sm:border-2 border-[#C89B3C]/80 flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-[#0B4F3B] text-white border-b border-[#C89B3C]/60 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold truncate tabular-nums">
                  QS. {focusedDetailVerse.surahName} · Ayat {focusedDetailVerse.verseNumber}
                </h2>
                <p className="text-[11px] text-amber-200/90 truncate tabular-nums">
                  Halaman {page} · Juz {focusedDetailVerse.juzNumber}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={!pageData || focusedDetailVerseIndex <= 0}
                  onClick={() => {
                    if (!pageData || focusedDetailVerseIndex <= 0) return;
                    const prevVerse = pageData.verses[focusedDetailVerseIndex - 1];
                    setSelectedVerseKey(prevVerse.verseKey);
                    setFocusedDetailModal({
                      verseKey: prevVerse.verseKey,
                      tab: focusedDetailModal.tab,
                    });
                  }}
                  className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-white/15 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  aria-label="Ayat sebelumnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={
                    !pageData ||
                    focusedDetailVerseIndex < 0 ||
                    focusedDetailVerseIndex >= pageData.verses.length - 1
                  }
                  onClick={() => {
                    if (!pageData || focusedDetailVerseIndex >= pageData.verses.length - 1) return;
                    const nextVerse = pageData.verses[focusedDetailVerseIndex + 1];
                    setSelectedVerseKey(nextVerse.verseKey);
                    setFocusedDetailModal({
                      verseKey: nextVerse.verseKey,
                      tab: focusedDetailModal.tab,
                    });
                  }}
                  className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-white/15 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  aria-label="Ayat berikutnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFocusedDetailModal(null)}
                  className="min-h-[40px] min-w-[40px] rounded-xl hover:bg-white/15 flex items-center justify-center cursor-pointer"
                  aria-label="Tutup detail ayat"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tab Switcher: Terjemah vs Tafsir */}
            <div className="px-4 pt-3 pb-2 bg-[#FBF7EA] dark:bg-slate-800/70 border-b border-[#C89B3C]/35 flex items-center justify-between gap-2 shrink-0">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-[#C89B3C]/40 flex-1">
                <button
                  type="button"
                  onClick={() =>
                    setFocusedDetailModal({
                      verseKey: focusedDetailVerse.verseKey,
                      tab: 'terjemah',
                    })
                  }
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    focusedDetailModal.tab === 'terjemah'
                      ? 'bg-[#0B4F3B] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Terjemah
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFocusedDetailModal({
                      verseKey: focusedDetailVerse.verseKey,
                      tab: 'tafsir',
                    })
                  }
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    focusedDetailModal.tab === 'tafsir'
                      ? 'bg-[#0B4F3B] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Tafsir Kemenag RI
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (focusedDetailVerseIndex >= 0) {
                      playPageFromIndex(focusedDetailVerseIndex);
                    }
                  }}
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#C89B3C]/50 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  aria-label="Putar audio ayat ini"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#0B4F3B] dark:text-amber-300" />
                  <span>Putar</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyVerse(focusedDetailVerse)}
                  className="h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#C89B3C]/50 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  aria-label="Salin ayat ini"
                >
                  {copiedKey === focusedDetailVerse.verseKey ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === focusedDetailVerse.verseKey ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="rounded-xl bg-[#FBF7EA] dark:bg-slate-800/80 border border-[#C89B3C]/45 px-4 py-3">
                <p dir="rtl" className="font-arabic text-2xl leading-[2.2] text-right">
                  {focusedDetailVerse.textUthmani}
                </p>
              </div>

              {focusedDetailModal.tab === 'terjemah' ? (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-[#0B4F3B] dark:text-amber-300">
                    Terjemahan Kemenag RI
                  </div>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                    {focusedDetailVerse.translation || 'Terjemahan tidak tersedia.'}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedDetailModal(null);
                        setTranslationSheetOpen(true);
                      }}
                      className="text-xs font-medium text-[#0B4F3B] dark:text-amber-300 hover:underline cursor-pointer"
                    >
                      Lihat semua terjemahan halaman {page} →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B4F3B] dark:text-amber-300">
                      Tafsir Kemenag RI (Tahlili)
                    </span>
                    {tafsirState.meta && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {tafsirState.meta}
                      </span>
                    )}
                  </div>

                  {tafsirState.loading ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="w-6 h-6 rounded-full border-2 border-[#0B4F3B] border-t-transparent animate-spin" />
                      <span>Memuat tafsir ayat {focusedDetailVerse.verseNumber}...</span>
                    </div>
                  ) : tafsirState.error ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 text-center space-y-2.5">
                      <p className="text-xs text-rose-700 dark:text-rose-300">{tafsirState.error}</p>
                      <button
                        type="button"
                        onClick={() =>
                          loadVerseTafsir(
                            focusedDetailVerse.surahId,
                            focusedDetailVerse.verseNumber
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-[#0B4F3B] text-white text-xs font-medium cursor-pointer"
                      >
                        Coba Lagi
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                      {(tafsirState.teks || 'Tafsir tidak tersedia.')
                        .split(/\n\s*\n/)
                        .filter(Boolean)
                        .map((para, pIdx) => (
                          <p key={pIdx}>{para.trim()}</p>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Optional Translation Sheet (Opened via HUD) */}
      {translationSheetOpen && pageData && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setTranslationSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-2xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm sm:text-base">
                  Terjemahan Kemenag RI · Halaman {page}
                </h2>
                <p className="text-xs text-slate-500">{headerSurahLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setTranslationSheetOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-100 dark:divide-slate-800">
              {pageData.verses.map((v, idx) => (
                <div key={v.verseKey} className="py-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-emerald-800 dark:text-amber-300">
                      QS. {v.surahName} : {v.verseNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => playPageFromIndex(idx)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Putar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyVerse(v)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === v.verseKey ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === v.verseKey ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                  <p dir="rtl" className="font-arabic text-xl leading-loose">
                    {v.textUthmani}
                  </p>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {v.translation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Menu Tambahan Mushaf Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
          onClick={() => setMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 h-full flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold">Menu Tambahan Mushaf</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Geser halaman untuk berpindah · Ketuk layar untuk menu cepat
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup Menu Mushaf"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-4 pt-3">
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    ['surah', 'Surah'],
                    ['juz', 'Juz'],
                    ['bookmark', 'Penanda'],
                    ['settings', 'Tampilan'],
                  ] as Array<[DrawerTab, string]>
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDrawerTab(tab)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      drawerTab === tab
                        ? 'bg-white dark:bg-slate-900 text-emerald-900 dark:text-amber-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {drawerTab === 'surah' && (
                <>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={surahSearch}
                      onChange={(e) => setSurahSearch(e.target.value)}
                      placeholder="Cari nama surah atau nomor (1–114)..."
                      className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredChapters.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => {
                          goToPage(ch.pages[0]);
                          setMenuOpen(false);
                        }}
                        className="w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-emerald-800/10 dark:bg-amber-400/15 text-emerald-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center tabular-nums shrink-0">
                            {ch.id}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">
                              {ch.name_simple}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {ch.translated_name?.name} · {ch.verses_count} ayat · Hal. {ch.pages[0]}
                            </div>
                          </div>
                        </div>
                        <span className="font-arabic-title text-lg font-bold shrink-0">
                          {ch.name_arabic}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {drawerTab === 'juz' && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {JUZ_LIST.map((j) => (
                    <button
                      key={j.juz}
                      type="button"
                      onClick={() => {
                        goToPage(j.page);
                        setMenuOpen(false);
                      }}
                      className="w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-lg bg-emerald-800/10 dark:bg-amber-400/15 text-emerald-900 dark:text-amber-300 text-xs font-semibold flex items-center justify-center tabular-nums">
                          {j.juz}
                        </span>
                        <div>
                          <div className="text-sm font-semibold">Juz {j.juz}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {j.startInfo}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-emerald-800 dark:text-amber-300 tabular-nums whitespace-nowrap">
                        Hal. {j.page}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {drawerTab === 'bookmark' && (
                <div className="space-y-5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const num = Number(jumpPageInput);
                      if (Number.isFinite(num) && num >= 1 && num <= 604) {
                        goToPage(Math.round(num));
                        setMenuOpen(false);
                      }
                    }}
                    className="space-y-2"
                  >
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Lompat Langsung ke Halaman (1 – 604)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={604}
                        value={jumpPageInput}
                        onChange={(e) => setJumpPageInput(e.target.value)}
                        className="flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums"
                      />
                      <button
                        type="submit"
                        className="px-4 h-11 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
                      >
                        Buka
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Penanda Halaman Tersimpan
                    </h3>
                    {bookmarks.length === 0 ? (
                      <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                        Belum ada penanda tersimpan.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {bookmarks.map((b) => (
                          <div
                            key={b.page}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                goToPage(b.page);
                                setMenuOpen(false);
                              }}
                              className="text-left flex-1 cursor-pointer"
                            >
                              <div className="text-sm font-medium">{b.label}</div>
                              <div className="text-xs text-slate-500">
                                Disimpan {b.savedAt}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = bookmarks.filter((item) => item.page !== b.page);
                                setBookmarks(next);
                                localStorage.setItem('mushaf_bookmarks', JSON.stringify(next));
                              }}
                              className="text-xs text-rose-600 hover:underline px-2 py-1 cursor-pointer"
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {drawerTab === 'settings' && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      Tema Kertas Mushaf
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['ivory', 'Klasik'],
                          ['light', 'Putih'],
                          ['night', 'Malam'],
                        ] as Array<[PaperTheme, string]>
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setPaperTheme(val)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                            paperTheme === val
                              ? 'border-emerald-700 bg-emerald-800 text-white'
                              : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      Arah Geser Halaman
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSwipeMode('rtl')}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          swipeMode === 'rtl'
                            ? 'border-emerald-700 bg-emerald-800 text-white'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        Geser Kanan (Mushaf)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSwipeMode('ltr')}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          swipeMode === 'ltr'
                            ? 'border-emerald-700 bg-emerald-800 text-white'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        Geser Kiri (Umum)
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onBack();
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Kembali ke Beranda</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
