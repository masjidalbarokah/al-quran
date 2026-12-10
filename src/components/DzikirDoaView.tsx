import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, RotateCcw } from 'lucide-react';
import {
  DZIKIR_DOA_ITEMS,
  TASBIH_PRESETS,
  type DzikirCategory,
} from '../data/dzikirDoaData';

interface DzikirDoaViewProps {
  onBack: () => void;
}

type DzikirTab = DzikirCategory | 'tasbih';

const TAB_LABELS: Array<{ id: DzikirTab; label: string }> = [
  { id: 'pagi', label: 'Dzikir Pagi' },
  { id: 'petang', label: 'Dzikir Petang' },
  { id: 'sholat', label: "Ba'da Sholat" },
  { id: 'harian', label: 'Doa Harian' },
  { id: 'tasbih', label: 'Tasbih Digital' },
];

export const DzikirDoaView: React.FC<DzikirDoaViewProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<DzikirTab>(() => {
    const hour = new Date().getHours();
    return hour >= 15 || hour < 4 ? 'petang' : 'pagi';
  });

  // Track repeat progress per item ID
  const [itemCounts, setItemCounts] = useState<Record<string, number>>({});

  // Tasbih digital state persisted to localStorage
  const [tasbihPresetIdx, setTasbihPresetIdx] = useState<number>(0);
  const [tasbihTarget, setTasbihTarget] = useState<number>(33);
  const [tasbihCount, setTasbihCount] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tasbih_digital_count'));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [tasbihRounds, setTasbihRounds] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tasbih_digital_rounds'));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const filteredItems = useMemo(
    () =>
      activeTab === 'tasbih'
        ? []
        : DZIKIR_DOA_ITEMS.filter((item) => item.category === activeTab),
    [activeTab]
  );

  const completedInTab = useMemo(
    () =>
      filteredItems.filter((item) => (itemCounts[item.id] ?? 0) >= item.targetCount).length,
    [filteredItems, itemCounts]
  );

  const incrementItemCount = (id: string, target: number) => {
    setItemCounts((prev) => {
      const current = prev[id] ?? 0;
      const next = current >= target ? 0 : current + 1;
      return { ...prev, [id]: next };
    });
  };

  const resetTabCounts = () => {
    setItemCounts((prev) => {
      const next = { ...prev };
      for (const item of filteredItems) {
        delete next[item.id];
      }
      return next;
    });
  };

  const handleTasbihTap = () => {
    let nextCount = tasbihCount + 1;
    let nextRounds = tasbihRounds;
    if (tasbihTarget > 0 && nextCount >= tasbihTarget) {
      nextCount = 0;
      nextRounds += 1;
    }
    setTasbihCount(nextCount);
    setTasbihRounds(nextRounds);
    try {
      localStorage.setItem('tasbih_digital_count', String(nextCount));
      localStorage.setItem('tasbih_digital_rounds', String(nextRounds));
    } catch {
      // ignore storage failure
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(nextCount === 0 ? [28, 40, 28] : 16);
    }
  };

  const handleTasbihReset = () => {
    setTasbihCount(0);
    setTasbihRounds(0);
    try {
      localStorage.setItem('tasbih_digital_count', '0');
      localStorage.setItem('tasbih_digital_rounds', '0');
    } catch {
      // ignore
    }
  };

  const activePreset = TASBIH_PRESETS[tasbihPresetIdx] ?? TASBIH_PRESETS[0];
  const tasbihProgress =
    tasbihTarget > 0 ? Math.min(1, tasbihCount / tasbihTarget) : 0;
  const ringRadius = 78;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - tasbihProgress);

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
          <h1 className="text-sm sm:text-base font-semibold truncate">Dzikir &amp; Doa Harian</h1>
          <div className="w-16" aria-hidden="true" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold drop-shadow-sm">
            Dzikir Pagi, Petang, Doa &amp; Tasbih
          </h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Dilengkapi teks Arab berharakat jelas, bacaan Latin, arti, dan penghitung amalan.
          </p>
        </div>

        {/* Scrollable horizontal tab bar */}
        <div
          className="flex items-center gap-1 overflow-x-auto border-b border-white/15 pb-px"
          role="tablist"
          aria-label="Kategori Dzikir dan Doa"
        >
          {TAB_LABELS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                  isActive
                    ? 'border-amber-300 text-amber-200'
                    : 'border-transparent text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'tasbih' ? (
          <section
            aria-label="Tasbih Digital"
            className="rounded-3xl bg-white/8 backdrop-blur-md border border-amber-200/20 p-5 sm:p-8 flex flex-col items-center gap-6"
          >
            {/* Dzikir phrase selector */}
            <div className="w-full flex flex-wrap items-center justify-center gap-2">
              {TASBIH_PRESETS.map((preset, idx) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTasbihPresetIdx(idx);
                    setTasbihTarget(preset.target);
                    setTasbihCount(0);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    tasbihPresetIdx === idx
                      ? 'bg-emerald-600/90 text-white border border-emerald-300/40'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15 border border-white/10'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Selected Arabic phrase */}
            <div className="text-center space-y-1">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-3xl sm:text-4xl text-amber-100 leading-relaxed"
              >
                {activePreset.arabic}
              </p>
              <p className="text-xs text-slate-300">
                {activePreset.label}
                <span aria-hidden="true"> · </span>
                Target {tasbihTarget === 0 ? 'Bebas' : `${tasbihTarget}x`}
                <span aria-hidden="true"> · </span>
                Putaran selesai: <span className="tabular-nums font-semibold text-amber-200">{tasbihRounds}</span>
              </p>
            </div>

            {/* Large Ergonomic Thumb-Zone Tap Counter */}
            <button
              type="button"
              onClick={handleTasbihTap}
              aria-label="Ketuk untuk menghitung dzikir"
              className="relative w-48 h-48 rounded-full flex flex-col items-center justify-center cursor-pointer select-none active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="rgba(4, 13, 23, 0.45)"
                  stroke="rgba(255, 255, 255, 0.14)"
                  strokeWidth="8"
                />
                {tasbihTarget > 0 && (
                  <circle
                    cx="90"
                    cy="90"
                    r={ringRadius}
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    className="transition-[stroke-dashoffset] duration-150"
                  />
                )}
              </svg>
              <span className="relative text-5xl font-bold tabular-nums text-white drop-shadow">
                {tasbihCount}
              </span>
              <span className="relative mt-1 text-xs text-amber-200/90 font-medium">
                Ketuk di sini
              </span>
            </button>

            {/* Target options & reset */}
            <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-300 mr-1">Target:</span>
                {[33, 99, 100, 0].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setTasbihTarget(val);
                      setTasbihCount(0);
                    }}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                      tasbihTarget === val
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {val === 0 ? 'Bebas' : val}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleTasbihReset}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Hitungan</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="space-y-4">
            {/* Summary metadata & Reset */}
            <div className="flex items-center justify-between gap-3 text-xs text-slate-200">
              <span>
                {filteredItems.length} bacaan
                <span aria-hidden="true"> · </span>
                Selesai:{' '}
                <strong className="tabular-nums text-amber-200">
                  {completedInTab}/{filteredItems.length}
                </strong>
              </span>
              {completedInTab > 0 && (
                <button
                  type="button"
                  onClick={resetTabCounts}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-amber-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi Semua</span>
                </button>
              )}
            </div>

            {/* Clean divided Dzikir & Doa list */}
            <div className="divide-y divide-white/12">
              {filteredItems.map((item, idx) => {
                const count = itemCounts[item.id] ?? 0;
                const isDone = count >= item.targetCount;

                return (
                  <article key={item.id} className="py-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="text-base sm:text-lg font-semibold text-white">
                          {idx + 1}. {item.title}
                        </h3>
                        <p className="text-xs text-slate-300">
                          {item.source}
                          <span aria-hidden="true"> · </span>
                          Dibaca {item.targetCount}x
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => incrementItemCount(item.id, item.targetCount)}
                        className={`min-h-[44px] min-w-[78px] px-3 rounded-xl text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                          isDone
                            ? 'bg-emerald-600/90 text-white border border-emerald-300/40'
                            : 'bg-white/10 hover:bg-white/15 text-amber-200 border border-amber-200/20'
                        }`}
                        title="Ketuk untuk menghitung bacaan"
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                        <span>
                          {count}/{item.targetCount}
                        </span>
                      </button>
                    </div>

                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-2xl sm:text-3xl leading-[2.2] text-right text-amber-50"
                    >
                      {item.arabic}
                    </p>

                    <div className="space-y-1.5">
                      <p className="text-xs sm:text-sm text-amber-200/90 italic leading-relaxed">
                        {item.latin}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-100/95 leading-relaxed">
                        {item.translation}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
