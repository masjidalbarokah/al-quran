import React, { useEffect, useState } from 'react';
import { LocateFixed, Search, X } from 'lucide-react';
import type { CityItem } from '../types';

interface CityPickerModalProps {
  open: boolean;
  cities: CityItem[];
  selectedCityId: string;
  onSelect: (city: CityItem) => void;
  onDetectGps: () => void;
  detectingGps: boolean;
  onClose: () => void;
}

export const CityPickerModal: React.FC<CityPickerModalProps> = ({
  open,
  cities,
  selectedCityId,
  onSelect,
  onDetectGps,
  detectingGps,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? cities.filter((c) => c.lokasi.toLowerCase().includes(trimmed))
    : cities.slice(0, 80);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pilih Lokasi Kota Jadwal Sholat"
    >
      <div className="w-full sm:max-w-lg islamic-glass-card text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-900/10 dark:border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Pilih Kota / Kabupaten</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Sumber data resmi Bimas Islam Kemenag RI
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup pilihan kota"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-slate-900/10 dark:border-white/10">
          <button
            type="button"
            onClick={onDetectGps}
            disabled={detectingGps}
            className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 shrink-0" />
            <span>{detectingGps ? 'Mendeteksi Lokasi GPS...' : 'Gunakan Lokasi GPS Saat Ini'}</span>
          </button>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kota atau kabupaten (misal: Bandung, Surabaya)..."
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-white/60 dark:border-white/15 bg-white/65 dark:bg-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 divide-y divide-slate-900/10 dark:divide-white/10">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Kota tidak ditemukan. Coba kata kunci lain.
            </div>
          ) : (
            filtered.map((city) => {
              const active = city.id === selectedCityId;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => {
                    onSelect(city);
                    onClose();
                  }}
                  className={`w-full min-h-[46px] px-4 py-2.5 text-left text-sm rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-800/10 dark:bg-amber-400/15 text-emerald-900 dark:text-amber-300 font-semibold'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span>{city.lokasi}</span>
                  {active && <span className="text-xs">Terpilih</span>}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
