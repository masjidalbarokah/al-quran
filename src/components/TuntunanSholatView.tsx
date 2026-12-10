import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  DZIKIR_SESUDAH_SHOLAT,
  RAKAAT_TABLE,
  SHOLAT_STEPS,
  WUDHU_STEPS,
  type PrayerGuideStep,
} from '../data/tuntunanData';

interface TuntunanSholatViewProps {
  onBack: () => void;
}

type GuideTab = 'sholat' | 'wudhu' | 'rakaat' | 'dzikir';

const PostureIllustration: React.FC<{ posture: PrayerGuideStep['posture'] }> = ({ posture }) => {
  const strokeColor = 'currentColor';
  return (
    <svg
      viewBox="0 0 80 80"
      className="w-16 h-16 text-amber-300 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect x="6" y="68" width="68" height="3" rx="1.5" fill="currentColor" opacity="0.25" />
      {posture === 'stand' && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="40" cy="18" r="5.5" />
          <path d="M40 24v21M40 45l-4 21M40 45l4 21M40 28l-6 8h6" />
        </g>
      )}
      {posture === 'takbir' && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="40" cy="18" r="5.5" />
          <path d="M40 24v21M40 45l-4 21M40 45l4 21M40 28l-11-6v-5M40 28l11-6v-5" />
        </g>
      )}
      {posture === 'itidal' && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="40" cy="18" r="5.5" />
          <path d="M40 24v21M40 45l-4 21M40 45l4 21M40 28l-8-8M40 28l8-8" />
        </g>
      )}
      {posture === 'ruku' && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="34" r="5.5" />
          <path d="M30 35h19v31M49 35l-4 14h-4" />
        </g>
      )}
      {posture === 'sujud' && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="22" cy="61" r="5" />
          <path d="M27 60c7-11 18-13 24-4l4 10H38M25 65h-7" />
        </g>
      )}
      {(posture === 'sit' || posture === 'salam') && (
        <g stroke={strokeColor} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="42" cy="30" r="5.5" />
          <path d="M42 36v18l-14 11h24M42 41l-9 9h5" />
        </g>
      )}
      {posture === 'wudhu' && (
        <g stroke={strokeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 16c-9 12-14 19-14 27a14 14 0 0 0 28 0c0-8-5-15-14-27Z" />
          <path d="M34 45c1 4 4 7 8 8" />
        </g>
      )}
    </svg>
  );
};

export const TuntunanSholatView: React.FC<TuntunanSholatViewProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('sholat');

  const stepsToShow = activeTab === 'wudhu' ? WUDHU_STEPS : SHOLAT_STEPS;

  return (
    <div className="min-h-screen relative text-white pb-12">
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
          <h1 className="text-sm sm:text-base font-semibold">Tuntunan Sholat</h1>
          <div className="w-16" aria-hidden="true" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-3xl font-semibold drop-shadow-sm">
            Panduan Wudhu, Bacaan & Gerakan Sholat
          </h2>
          <p className="text-sm text-amber-100/90">
            Disusun ringkas dan tertib lengkap dengan bacaan Arab, transliterasi Latin, dan artinya.
          </p>
        </div>

        {/* Cardless Underlined Tab Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 border-b border-white/15">
          {(
            [
              ['sholat', 'Gerakan Sholat'],
              ['wudhu', 'Tata Cara Wudhu'],
              ['rakaat', 'Jumlah Rakaat'],
              ['dzikir', 'Dzikir & Doa'],
            ] as Array<[GuideTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer border-b-2 ${
                activeTab === tab
                  ? 'border-amber-300 text-amber-300'
                  : 'border-transparent text-slate-200/80 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(activeTab === 'sholat' || activeTab === 'wudhu') && (
          <div className="divide-y divide-amber-200/15">
            {stepsToShow.map((step) => (
              <article key={step.id} className="py-6 space-y-4">
                <div className="flex items-start gap-4">
                  <div className="pt-1 shrink-0">
                    <PostureIllustration posture={step.posture} />
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="text-xs font-semibold text-amber-300">
                      Langkah {String(step.order).padStart(2, '0')}
                    </div>
                    <h3 className="text-base sm:text-lg font-semibold text-white">{step.title}</h3>
                    <p className="text-sm text-slate-200/90 leading-relaxed">{step.summary}</p>
                  </div>
                </div>

                <div className="pt-3 space-y-2.5">
                  <p
                    dir="rtl"
                    className="font-arabic text-2xl sm:text-3xl leading-[2.1] text-right text-amber-100 drop-shadow-sm"
                  >
                    {step.arabic}
                  </p>
                  <p className="text-sm italic text-amber-300">{step.latin}</p>
                  <p className="text-sm text-slate-100/90 leading-relaxed">
                    Artinya: “{step.translation}”
                  </p>
                  {step.note && (
                    <p className="text-xs text-slate-300/85 pt-1">Catatan: {step.note}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {activeTab === 'rakaat' && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold">Ringkasan Sholat Fardhu Lima Waktu</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-amber-200/25 text-amber-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Sholat</th>
                    <th className="py-3 px-4 font-semibold">Rakaat</th>
                    <th className="py-3 px-4 font-semibold">Keterangan</th>
                    <th className="py-3 px-4 font-semibold">Rentang Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-100">
                  {RAKAAT_TABLE.map((row) => (
                    <tr key={row.name}>
                      <td className="py-3.5 px-4 font-semibold">{row.name}</td>
                      <td className="py-3.5 px-4 tabular-nums">{row.rakaat} rakaat</td>
                      <td className="py-3.5 px-4 text-slate-200/90">{row.qunut}</td>
                      <td className="py-3.5 px-4 text-slate-200/90">{row.waktu}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'dzikir' && (
          <div className="divide-y divide-amber-200/15">
            {DZIKIR_SESUDAH_SHOLAT.map((item, idx) => (
              <article key={idx} className="py-6 space-y-3">
                <h3 className="text-base font-semibold text-amber-300">{item.title}</h3>
                <p
                  dir="rtl"
                  className="font-arabic text-2xl sm:text-3xl leading-[2.1] text-right text-amber-100 drop-shadow-sm"
                >
                  {item.arabic}
                </p>
                <p className="text-sm italic text-amber-200/90">{item.latin}</p>
                <p className="text-sm text-slate-100/90">Artinya: “{item.translation}”</p>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
