import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { assetUrl } from '../utils/assetUrl';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700/85 hover:bg-emerald-600/90 backdrop-blur-md border border-emerald-400/35 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Pasang Al-Quran ke layar utama perangkat"
      >
        <Download className="w-4 h-4 text-amber-200 shrink-0" />
        <span className="hidden sm:inline">Instal Aplikasi</span>
        <span className="sm:hidden">Instal</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700/85 hover:bg-emerald-600/90 backdrop-blur-md border border-emerald-400/35 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Cara pasang aplikasi di iPhone / iPad"
        >
          <Download className="w-4 h-4 text-amber-200 shrink-0" />
          <span className="hidden sm:inline">Instal Aplikasi</span>
          <span className="sm:hidden">Instal</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Panduan Instalasi di iPhone dan iPad"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#091A28] border border-amber-200/30 p-5 text-white shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={assetUrl('/pwa-192x192.png')}
                    alt="Logo Al-Quran"
                    className="w-9 h-9 rounded-lg object-contain"
                  />
                  <h3 className="text-base font-semibold">Pasang Aplikasi Al-Quran</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan instalasi"
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2 text-xs sm:text-sm text-slate-200 leading-relaxed list-decimal list-inside">
                <li>
                  Ketuk tombol <strong className="text-amber-200 inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)</strong> pada bilah Safari.
                </li>
                <li>
                  Gulir ke bawah dan pilih <strong className="text-amber-200">Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong className="text-amber-200">Tambah (Add)</strong> di pojok kanan atas.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-medium cursor-pointer transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
