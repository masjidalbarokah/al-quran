import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  HeartHandshake,
  Landmark,
  MapPin,
  Phone,
  QrCode,
  Wallet,
  X,
} from 'lucide-react';
import type { InfaqRecord } from '../types';
import {
  DEFAULT_SPREADSHEET_CSV,
  parseCsvToGrid,
  parseSpreadsheetGrid,
  type ParsedSpreadsheetData,
  type SheetNeedOption,
} from '../utils/spreadsheetSync';
import { assetUrl } from '../utils/assetUrl';
import imgSemen from '../assets/images/infaq_semen_1796477955506.jpg';
import imgPasir from '../assets/images/infaq_pasir_1796477955179.jpg';
import imgBatuSplit from '../assets/images/infaq_batu_split_1796477955366.jpg';
import imgBondek from '../assets/images/infaq_bondek_1796477957735.jpg';
import imgLainLain from '../assets/images/infaq_lain_lain_1796477956235.jpg';
import imgSedekahSubuh from '../assets/images/infaq_sedekah_subuh_1796510263869.jpg';
import imgJumatBerkah from '../assets/images/infaq_jumat_berkah_1796510264724.jpg';

const NEED_IMAGES_BY_ORDER = [imgSemen, imgPasir, imgBatuSplit, imgBondek, imgLainLain];

interface InfaqSelectableItem {
  id: string;
  title: string;
  subtitle?: string;
  image: string;
}

const SPECIAL_INFAQ_PROGRAMS: InfaqSelectableItem[] = [
  {
    id: 'sedekah-subuh',
    title: 'Sedekah Subuh',
    subtitle: 'Keberkahan setiap pagi',
    image: imgSedekahSubuh,
  },
  {
    id: 'jumat-berkah',
    title: "Jum'at Berkah",
    subtitle: 'Berbagi di hari mulia',
    image: imgJumatBerkah,
  },
];

function resolveNeedImage(item: SheetNeedOption): string {
  const name = item.title.toLowerCase();
  if (name.includes('semen')) return imgSemen;
  if (name.includes('pasir')) return imgPasir;
  if (name.includes('batu') || name.includes('split')) return imgBatuSplit;
  if (name.includes('bondek')) return imgBondek;
  if (name.includes('lain')) return imgLainLain;
  return NEED_IMAGES_BY_ORDER[(item.order - 1) % NEED_IMAGES_BY_ORDER.length] || imgLainLain;
}

interface InfaqViewProps {
  onBack: () => void;
}

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];

const OFFICIAL_BANK = {
  bank: 'Bank Mandiri',
  number: '1340031912743',
  holder: 'DUL KARIM',
  role: 'Bendahara Pembangunan Masjid Al-Barokah',
};

const QRIS_IMAGE_PATH = assetUrl('/assets/aistudio/qris-al-barokah_43ff7142.jpg');
const MOSQUE_LOGO_PATH = assetUrl('/assets/aistudio/logo_masjid_al-barokah_83054184.PNG');

const EWALLETS = [
  { id: 'gopay', label: 'GoPay' },
  { id: 'ovo', label: 'OVO' },
  { id: 'linkaja', label: 'LinkAja' },
  { id: 'dana', label: 'DANA' },
  { id: 'shopeepay', label: 'ShopeePay' },
] as const;

type EwalletId = (typeof EWALLETS)[number]['id'];

const EwalletLogo: React.FC<{ id: EwalletId }> = ({ id }) => {
  switch (id) {
    case 'gopay':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#00AED6" />
          <rect x="11" y="15" width="26" height="18" rx="5" fill="#FFFFFF" />
          <circle cx="29.5" cy="24" r="3.5" fill="#00AED6" />
          <path d="M16 21h7v6h-7a3 3 0 0 1 0-6Z" fill="#00AED6" />
        </svg>
      );
    case 'ovo':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#4C3494" />
          <circle cx="24" cy="24" r="10.5" fill="none" stroke="#FFFFFF" strokeWidth="4.5" />
        </svg>
      );
    case 'linkaja':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#E82529" />
          <path
            d="M18.5 14v13.5c0 3 2.3 5 5.5 5h6.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="29.5" cy="18.5" r="3" fill="#FFFFFF" />
        </svg>
      );
    case 'dana':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#118EEA" />
          <path
            d="M12 21c4.5-3.2 8.2-3.2 12 0 3.8 3.2 7.5 3.2 12 0v6.5c-4.5 3.2-8.2 3.2-12 0-3.8-3.2-7.5-3.2-12 0V21Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'shopeepay':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#EE4D2D" />
          <path
            d="M18.5 18.5a5.5 5.5 0 0 1 11 0"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <rect x="13.5" y="18.5" width="21" height="16.5" rx="3.5" fill="#FFFFFF" />
          <path
            d="M27.3 23.6c-.7-.7-1.9-1.1-3.3-1.1-1.9 0-3.1.9-3.1 2.2 0 1.4 1.2 1.9 3.2 2.3 1.7.4 2.4.7 2.4 1.5 0 .9-.9 1.4-2.3 1.4-1.3 0-2.4-.4-3.3-1.2"
            fill="none"
            stroke="#EE4D2D"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

const STORAGE_KEYS = {
  records: 'infaq_records',
};

function formatRupiah(value: number): string {
  return `Rp ${Math.max(0, Math.round(value)).toLocaleString('id-ID')}`;
}

function formatPercent(collected: number, target: number): string {
  if (target <= 0) return '0%';
  const pct = Math.min(100, (collected / target) * 100);
  if (pct === 0) return '0%';
  return `${pct.toFixed(1).replace('.', ',')}%`;
}

export const InfaqView: React.FC<InfaqViewProps> = ({ onBack }) => {
  const [sheetData] = useState<ParsedSpreadsheetData>(() =>
    parseSpreadsheetGrid(parseCsvToGrid(DEFAULT_SPREADSHEET_CSV))
  );

  // Active Option & Infaq Flow State
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [step, setStep] = useState<'list' | 'form' | 'confirmed'>('list');

  const [amountInput, setAmountInput] = useState<string>('');
  const [donorName, setDonorName] = useState<string>('');
  const [donorPhone, setDonorPhone] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [copiedBank, setCopiedBank] = useState<boolean>(false);
  const [copiedAmount, setCopiedAmount] = useState<boolean>(false);
  const [copiedCommittee, setCopiedCommittee] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'manual'>('qris');
  const [selectedWallet, setSelectedWallet] = useState<string>('GoPay');
  const [qrisImageError, setQrisImageError] = useState<boolean>(false);
  const [logoImageError, setLogoImageError] = useState<boolean>(false);
  const [showDonorPrayerPopup, setShowDonorPrayerPopup] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [records, setRecords] = useState<InfaqRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.records);
      return raw ? (JSON.parse(raw) as InfaqRecord[]) : [];
    } catch {
      return [];
    }
  });

  const detailRef = useRef<HTMLDivElement | null>(null);

  const [isFriday, setIsFriday] = useState<boolean>(() => new Date().getDay() === 5);

  useEffect(() => {
    const syncDay = () => {
      setIsFriday(new Date().getDay() === 5);
    };
    const timer = window.setInterval(syncDay, 60_000);
    window.addEventListener('focus', syncDay);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncDay);
    };
  }, []);

  const visibleSpecialPrograms = useMemo(
    () => SPECIAL_INFAQ_PROGRAMS.filter((item) => item.id !== 'jumat-berkah' || isFriday),
    [isFriday]
  );

  const options = sheetData.options;

  const totalTarget = useMemo(
    () => options.reduce((acc, item) => acc + item.targetAmount, 0),
    [options]
  );
  const totalCollected = useMemo(
    () => options.reduce((acc, item) => acc + item.collectedAmount, 0),
    [options]
  );
  const overallPct = totalTarget > 0 ? (totalCollected / totalTarget) * 100 : 0;

  const programCollectedTotals = useMemo(() => {
    const totals: Record<string, number> = {
      'sedekah-subuh': 0,
      'jumat-berkah': 0,
    };
    for (const rec of records) {
      const normalized = rec.program.toLowerCase().replace(/[^a-z]/g, '');
      if (normalized.includes('sedekahsubuh')) {
        totals['sedekah-subuh'] += rec.amount;
      } else if (normalized.includes('jumatberkah')) {
        totals['jumat-berkah'] += rec.amount;
      }
    }
    return totals;
  }, [records]);

  const selectedOption = useMemo<InfaqSelectableItem | null>(() => {
    const foundNeed = options.find((item) => item.id === selectedOptionId);
    if (foundNeed) {
      return {
        id: foundNeed.id,
        title: foundNeed.title,
        image: resolveNeedImage(foundNeed),
      };
    }
    return visibleSpecialPrograms.find((item) => item.id === selectedOptionId) || null;
  }, [options, visibleSpecialPrograms, selectedOptionId]);

  const parsedAmount = useMemo(() => {
    const clean = Number(amountInput.replace(/\D/g, ''));
    return Number.isFinite(clean) ? clean : 0;
  }, [amountInput]);

  const handleSelectOption = (id: string) => {
    setSelectedOptionId(id);
    setAmountInput('');
    setStep('list');
    setFormError('');
    window.setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleOpenInfaqForm = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedOption) return;
    if (parsedAmount < 1000) {
      setFormError('Masukkan nominal infaq minimal Rp 1.000.');
      return;
    }
    setFormError('');
    setStep('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const copyAccount = () => {
    navigator.clipboard?.writeText(OFFICIAL_BANK.number).catch(() => {});
    setCopiedBank(true);
    window.setTimeout(() => setCopiedBank(false), 2000);
  };

  const copyAmount = () => {
    navigator.clipboard?.writeText(String(parsedAmount)).catch(() => {});
    setCopiedAmount(true);
    window.setTimeout(() => setCopiedAmount(false), 2000);
  };

  const handleConfirmInfaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOption) return;

    if (parsedAmount < 1000) {
      setFormError('Masukkan nominal infaq minimal Rp 1.000.');
      return;
    }

    setFormError('');

    const cleanName = donorName.trim() || 'Hamba Allah';
    const noteParts = [
      cleanName,
      donorPhone.trim() ? `HP: ${donorPhone.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const newRecord: InfaqRecord = {
      id: String(Date.now()),
      program: selectedOption.title,
      amount: parsedAmount,
      date: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      note: noteParts,
    };

    const next = [newRecord, ...records].slice(0, 20);
    setRecords(next);
    try {
      localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }

    setStep('confirmed');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen relative text-white pb-12">
      {/* Sticky Transparent Header */}
      <header className="sticky top-0 z-30 bg-[#040D17]/55 backdrop-blur-md border-b border-amber-200/15">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={step === 'list' ? onBack : () => setStep('list')}
            className="min-h-[44px] inline-flex items-center gap-2 px-2 rounded-xl hover:bg-white/10 text-sm font-medium text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 'list' ? 'Beranda' : 'Kembali'}</span>
          </button>
          <h1 className="text-sm sm:text-base font-semibold truncate">Infaq Masjid Al-Barokah</h1>
          <div className="w-16 shrink-0" aria-hidden="true" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-7">
        {step === 'list' && (
          <>
            {/* Main Title, Logo & Address Summary (Cardless) */}
            <section className="pb-6 border-b border-amber-200/20">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 shadow-md ring-1 ring-amber-200/40 shrink-0 flex items-center justify-center overflow-hidden">
                    {logoImageError ? (
                      <Building2 className="w-7 h-7 text-emerald-700" />
                    ) : (
                      <img
                        src={MOSQUE_LOGO_PATH}
                        alt="Logo Masjid Al-Barokah"
                        referrerPolicy="no-referrer"
                        onError={() => setLogoImageError(true)}
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <h2 className="font-display text-xl sm:text-3xl font-semibold leading-tight drop-shadow-sm">
                      Kebutuhan Terkini Pembangunan Masjid Al-Barokah
                    </h2>
                    <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      <span>
                        Blok Kedungkacip, Desa Tanjungkerta, Kecamatan Kroya, Kabupaten Indramayu, 45265
                      </span>
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-xs text-amber-100/80">Total Terkumpul</div>
                  <div className="text-2xl font-bold text-amber-300 tabular-nums mt-0.5">
                    {formatRupiah(totalCollected)}
                  </div>
                  <div className="text-xs text-slate-200/90 tabular-nums">
                    {overallPct.toFixed(1).replace('.', ',')}% dari {formatRupiah(totalTarget)}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-1.5">
                <div
                  className="h-2 w-full rounded-full bg-white/15 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(overallPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progres keseluruhan kebutuhan terkini masjid"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D4A843] to-[#FDE68A]"
                    style={{ width: `${Math.min(100, overallPct)}%` }}
                  />
                </div>
              </div>
            </section>

            {/* 5 Opsi Kebutuhan Satu Baris Geser Kanan/Kiri (Cardless) */}
            <section aria-label="Pilihan Kebutuhan Pembangunan">
              <div className="flex flex-nowrap items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-amber-200/30 [&::-webkit-scrollbar-track]:bg-transparent">
                {options.map((item) => {
                  const pctValue =
                    item.targetAmount > 0
                      ? Math.min(100, (item.collectedAmount / item.targetAmount) * 100)
                      : 0;
                  const pctLabel = formatPercent(item.collectedAmount, item.targetAmount);
                  const isActive = selectedOptionId === item.id;
                  const imgSrc = resolveNeedImage(item);
                  const imgFailed = Boolean(failedImages[item.id]);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectOption(item.id)}
                      className={`shrink-0 w-[112px] sm:w-[132px] snap-start flex flex-col items-center text-center gap-1.5 py-2 px-1.5 rounded-2xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                        isActive ? 'bg-amber-300/15 ring-1 ring-amber-300/45' : 'hover:bg-white/8'
                      }`}
                    >
                      <div
                        className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden shrink-0 bg-white/5 flex items-center justify-center ${
                          isActive ? 'ring-2 ring-amber-300' : 'ring-1 ring-white/25'
                        }`}
                      >
                        {imgFailed ? (
                          <Building2 className="w-6 h-6 text-amber-200/80" />
                        ) : (
                          <img
                            src={imgSrc}
                            alt={`Ilustrasi ${item.title}`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>

                      <div className="w-full space-y-0.5 min-w-0">
                        <div className="text-[11px] sm:text-xs font-semibold text-white leading-tight truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] font-medium text-amber-300 tabular-nums leading-tight truncate">
                          {formatRupiah(item.targetAmount)}
                        </div>
                        <div className="text-[10px] text-slate-300/85 tabular-nums leading-tight">
                          {pctLabel}
                        </div>
                      </div>

                      <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden mt-auto">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#D4A843] to-[#FDE68A]"
                          style={{ width: `${pctValue}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Menu Sedekah Subuh & Jum'at Berkah (Jum'at Berkah khusus hari Jum'at) */}
            <section
              aria-label={isFriday ? "Menu Sedekah Subuh dan Jum'at Berkah" : 'Menu Sedekah Subuh'}
              className="pt-2"
            >
              <div
                className={
                  visibleSpecialPrograms.length > 1
                    ? 'grid grid-cols-2 gap-3 sm:gap-4'
                    : 'grid grid-cols-1 max-w-md'
                }
              >
                {visibleSpecialPrograms.map((program) => {
                  const isActive = selectedOptionId === program.id;
                  const imgFailed = Boolean(failedImages[program.id]);
                  const collectedNominal = programCollectedTotals[program.id] || 0;
                  const isSingle = visibleSpecialPrograms.length === 1;

                  return (
                    <button
                      key={program.id}
                      type="button"
                      onClick={() => handleSelectOption(program.id)}
                      aria-pressed={isActive}
                      className={`group text-left flex flex-col gap-2 p-2 rounded-2xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                        isActive ? 'bg-amber-300/15 ring-1 ring-amber-300/45' : 'hover:bg-white/8'
                      }`}
                    >
                      <div
                        className={`relative ${isSingle ? 'aspect-[16/9]' : 'aspect-[4/3]'} w-full rounded-xl overflow-hidden bg-gradient-to-br from-emerald-950/80 to-slate-900/90 flex items-center justify-center ${
                          isActive ? 'ring-2 ring-amber-300' : 'ring-1 ring-white/25'
                        }`}
                      >
                        {imgFailed ? (
                          <HeartHandshake className="w-8 h-8 text-amber-200/80" />
                        ) : (
                          <img
                            src={program.image}
                            alt={`Ilustrasi ${program.title}`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [program.id]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        )}

                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent pointer-events-none"
                        />

                        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3 space-y-0.5 min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-white leading-tight drop-shadow-sm truncate">
                            {program.title}
                          </div>
                          {program.subtitle && (
                            <div className="text-[10px] sm:text-[11px] text-amber-100/90 leading-snug drop-shadow-sm line-clamp-2">
                              {program.subtitle}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="px-1 pb-0.5 space-y-0.5 min-w-0">
                        <div className="text-[10px] sm:text-[11px] text-slate-300/85 leading-tight">
                          Nominal terkumpul
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-amber-300 tabular-nums leading-tight truncate">
                          {formatRupiah(collectedNominal)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Jika Kebutuhan Diklik: Kolom Manual Nominal, Aksi Cepat 4 Nominal, & Tombol Infaq Sekarang */}
            {selectedOption && (
              <section ref={detailRef} className="pt-5 border-t border-amber-200/20">
                <form onSubmit={handleOpenInfaqForm} className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 ring-1 ring-amber-200/35 bg-white/5 flex items-center justify-center">
                        {failedImages[selectedOption.id] ? (
                          <Building2 className="w-4 h-4 text-amber-200/80" />
                        ) : (
                          <img
                            src={selectedOption.image}
                            alt={`Ilustrasi ${selectedOption.title}`}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [selectedOption.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                        {selectedOption.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOptionId(null);
                        setFormError('');
                      }}
                      aria-label="Tutup pilihan nominal"
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Kolom Ketik Manual Nominal */}
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-amber-200">
                      Rp
                    </span>
                    <input
                      id="quick-infaq-amount"
                      type="number"
                      inputMode="numeric"
                      min={1000}
                      step={1000}
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="Ketik nominal infaq"
                      aria-label="Nominal infaq"
                      className="w-full h-12 pl-11 pr-4 rounded-xl border border-white/25 bg-white/10 text-white placeholder:text-slate-300/60 text-base font-semibold tabular-nums focus:outline-none focus:border-amber-300"
                    />
                  </div>

                  {/* Aksi Cepat 4 Nominal: 10.000 25.000 / 50.000 100.000 */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {QUICK_AMOUNTS.map((val) => {
                      const selected = parsedAmount === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setAmountInput(String(val));
                            if (formError) setFormError('');
                          }}
                          className={`min-h-[46px] px-3 rounded-xl border text-sm font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'bg-amber-400 border-amber-300 text-slate-950'
                              : 'bg-white/5 hover:bg-white/10 border-white/25 text-white'
                          }`}
                        >
                          {val.toLocaleString('id-ID')}
                        </button>
                      );
                    })}
                  </div>

                  {formError && (
                    <p className="text-xs sm:text-sm text-rose-300 font-medium">{formError}</p>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[48px] px-5 rounded-xl bg-emerald-700/85 hover:bg-emerald-700 border border-emerald-400/35 text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <HeartHandshake className="w-5 h-5 text-amber-300 shrink-0" />
                    <span>Infaq sekarang</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {step === 'form' && selectedOption && (
          <form onSubmit={handleConfirmInfaq} className="space-y-6">
            <div className="pb-4 border-b border-amber-200/20">
              <div className="text-xs font-medium text-amber-300">
                Salurkan Infaq · {selectedOption.title}
              </div>
              <h2 className="font-display text-2xl font-semibold text-amber-300 tabular-nums mt-0.5">
                {formatRupiah(parsedAmount)}
              </h2>
            </div>

            {/* Identitas Donatur */}
            <div className="space-y-3.5">
              <input
                id="donor-name"
                type="text"
                value={donorName}
                onChange={(e) => setDonorName(e.target.value)}
                placeholder="Nama donatur (kosongkan dicatat Hamba Allah)"
                aria-label="Nama donatur (kosongkan dicatat Hamba Allah)"
                className="w-full h-11 px-4 rounded-xl border border-white/25 bg-white/10 text-white placeholder:text-slate-300/70 text-sm focus:outline-none focus:border-amber-300"
              />

              <input
                id="donor-phone"
                type="tel"
                inputMode="tel"
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                placeholder="No. HP / WhatsApp"
                aria-label="No. HP / WhatsApp"
                className="w-full h-11 px-4 rounded-xl border border-white/25 bg-white/10 text-white placeholder:text-slate-300/70 text-sm tabular-nums focus:outline-none focus:border-amber-300"
              />
            </div>

            {formError && <p className="text-xs sm:text-sm text-rose-300 font-medium">{formError}</p>}

            <button
              type="submit"
              className="w-full min-h-[48px] px-5 rounded-xl bg-emerald-700/85 hover:bg-emerald-700 border border-emerald-400/35 text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
              <span>Konfirmasi Infaq {formatRupiah(parsedAmount)}</span>
            </button>

            {/* Dalil Sedekah */}
            <div className="pt-4 border-t border-amber-200/15 space-y-2.5">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-xl sm:text-2xl text-right leading-loose text-amber-100"
              >
                مَثَلُ الَّذِينَ يُنْفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ كَمَثَلِ حَبَّةٍ أَنْبَتَتْ سَبْعَ سَنَابِلَ فِي كُلِّ سُنْبُلَةٍ مِائَةُ حَبَّةٍ
              </p>
              <p className="text-xs sm:text-sm text-slate-100/90 leading-relaxed">
                “Perumpamaan orang yang menginfakkan hartanya di jalan Allah seperti sebutir biji yang menumbuhkan tujuh tangkai, pada setiap tangkai ada seratus biji. Allah melipatgandakan bagi siapa yang Dia kehendaki.”{' '}
                <span className="font-semibold text-amber-200">(QS. Al-Baqarah: 261)</span>
              </p>
              <p className="text-xs text-slate-300/85 pt-1 leading-relaxed">
                Rasulullah ﷺ juga bersabda:{' '}
                <span className="italic">“Sedekah tidaklah mengurangi harta.”</span> (HR. Muslim) dan{' '}
                <span className="italic">
                  “Barang siapa membangun masjid karena Allah, niscaya Allah membangunkan baginya semacamnya di surga.”
                </span>{' '}
                (HR. Bukhari &amp; Muslim).
              </p>
            </div>
          </form>
        )}

        {step === 'confirmed' && selectedOption && (
          <section className="space-y-6">
            <div className="flex items-start gap-3 pb-4 border-b border-amber-200/20">
              <CheckCircle2 className="w-6 h-6 text-emerald-300 mt-1 shrink-0" />
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
                  Pilih Pembayaran Infaq
                </h2>
                <p className="text-xs sm:text-sm text-slate-200/85 mt-1">
                  {selectedOption.title} ·{' '}
                  <span className="font-semibold text-amber-300 tabular-nums">
                    {formatRupiah(parsedAmount)}
                  </span>{' '}
                  · {donorName.trim() || 'Hamba Allah'}
                  {donorPhone.trim() ? ` · ${donorPhone.trim()}` : ''}
                </p>
              </div>
            </div>

            {/* E-Wallet: GoPay, OVO, LinkAja, DANA, ShopeePay (Cardless Logos) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-200">
                <Wallet className="w-3.5 h-3.5 shrink-0" />
                <span>Bayar via E-Wallet (scan QRIS)</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-6 gap-2 overflow-x-auto py-1">
                {EWALLETS.map((wallet) => {
                  const active = paymentMethod === 'qris' && selectedWallet === wallet.label;
                  return (
                    <button
                      key={wallet.id}
                      type="button"
                      onClick={() => {
                        setSelectedWallet(wallet.label);
                        setPaymentMethod('qris');
                      }}
                      aria-pressed={active}
                      className="min-w-[56px] min-h-[44px] flex flex-col items-center gap-1.5 py-1 px-1 bg-transparent border-0 cursor-pointer shrink-0 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-xl"
                    >
                      <span
                        className={`rounded-full transition-all ${
                          active
                            ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#040D17] scale-105'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        <EwalletLogo id={wallet.id} />
                      </span>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap ${
                          active ? 'text-amber-300' : 'text-slate-200/90'
                        }`}
                      >
                        {wallet.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pilihan Transfer Manual atau QRIS */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/8 border border-white/15">
              <button
                type="button"
                onClick={() => setPaymentMethod('qris')}
                className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  paymentMethod === 'qris'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <QrCode className="w-4 h-4 shrink-0" />
                <span>QRIS</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('manual')}
                className={`min-h-[42px] px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  paymentMethod === 'manual'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Landmark className="w-4 h-4 shrink-0" />
                <span>Transfer Manual</span>
              </button>
            </div>

            {/* Konten QRIS */}
            {paymentMethod === 'qris' && (
              <div className="space-y-4 text-center">
                <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
                  Buka aplikasi <span className="font-semibold text-amber-300">{selectedWallet}</span>,
                  pilih menu Bayar / Scan, lalu scan atau unggah gambar QRIS di bawah ini dengan
                  nominal{' '}
                  <span className="font-bold text-amber-300 tabular-nums">
                    {formatRupiah(parsedAmount)}
                  </span>
                  .
                </p>

                {qrisImageError ? (
                  <div className="max-w-[280px] mx-auto p-6 rounded-2xl bg-white/10 border border-amber-200/30 space-y-2">
                    <QrCode className="w-10 h-10 text-amber-300 mx-auto" />
                    <div className="text-sm font-semibold text-white">MASJID AL BAROKAH</div>
                    <div className="text-xs text-slate-300">NMID: ID1025453093722</div>
                  </div>
                ) : (
                  <div className="max-w-[280px] mx-auto rounded-2xl bg-white p-2.5 shadow-xl">
                    <img
                      src={QRIS_IMAGE_PATH}
                      alt="QRIS Masjid Al Barokah NMID ID1025453093722"
                      referrerPolicy="no-referrer"
                      onError={() => setQrisImageError(true)}
                      className="w-full h-auto rounded-xl object-contain"
                    />
                  </div>
                )}

                <div className="max-w-[280px] mx-auto">
                  <a
                    href={QRIS_IMAGE_PATH}
                    download="QRIS-Masjid-Al-Barokah.jpg"
                    className="w-full min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Unduh Gambar QRIS</span>
                  </a>
                </div>
              </div>
            )}

            {/* Konten Transfer Manual */}
            {paymentMethod === 'manual' && (
              <div className="space-y-4 pt-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-amber-100/80">{OFFICIAL_BANK.bank}</div>
                    <div className="text-xl sm:text-2xl font-bold tracking-wide text-amber-300 tabular-nums mt-0.5">
                      {OFFICIAL_BANK.number}
                    </div>
                    <div className="text-sm font-medium mt-1">a.n. {OFFICIAL_BANK.holder}</div>
                    <div className="text-xs text-slate-300/80">{OFFICIAL_BANK.role}</div>
                  </div>
                  <Landmark className="w-6 h-6 text-amber-300 shrink-0" />
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={copyAccount}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {copiedBank ? (
                      <Check className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedBank ? 'Nomor Rekening Tersalin' : 'Salin Nomor Rekening'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={copyAmount}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors tabular-nums"
                  >
                    {copiedAmount ? (
                      <Check className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>
                      {copiedAmount ? 'Nominal Tersalin' : `Salin ${formatRupiah(parsedAmount)}`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Pilihan Kembali ke Beranda (memunculkan pop-up doa untuk donatur) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowDonorPrayerPopup(true)}
                className="w-full min-h-[48px] px-5 rounded-xl bg-emerald-700/85 hover:bg-emerald-700 border border-emerald-400/35 text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Kembali ke Beranda</span>
              </button>
            </div>
          </section>
        )}

        {/* Kontak Panitia Pembangunan Masjid */}
        <section
          aria-label="Kontak Panitia Pembangunan Masjid"
          className="pt-5 border-t border-amber-200/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs text-amber-200/90 font-medium">
              Panitia Pembangunan Masjid Al-Barokah
            </div>
            <div className="text-sm sm:text-base font-semibold text-white">
              Masrucahan <span aria-hidden="true">·</span>{' '}
              <span className="text-amber-300 tabular-nums">083821110706</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="tel:083821110706"
              className="min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Hubungi</span>
            </a>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText('083821110706').catch(() => {});
                setCopiedCommittee(true);
                window.setTimeout(() => setCopiedCommittee(false), 2000);
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              {copiedCommittee ? (
                <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedCommittee ? 'Tersalin' : 'Salin No'}</span>
            </button>
          </div>
        </section>
      </main>
      {/* Pop-up Doa untuk Donatur */}
      {showDonorPrayerPopup && selectedOption && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Doa"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#091A28] border border-amber-200/35 p-5 sm:p-6 space-y-4 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <HeartHandshake className="w-5 h-5 text-amber-300 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  setShowDonorPrayerPopup(false);
                  onBack();
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Tutup dan kembali ke beranda"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-amber-100/90 leading-relaxed">
              Jazakumullahu khairan katsiran kepada{' '}
              <span className="font-semibold text-amber-300">
                {donorName.trim() || 'Hamba Allah'}
              </span>{' '}
              atas infaq untuk <span className="font-semibold text-white">{selectedOption.title}</span>{' '}
              Masjid Al-Barokah.
            </p>

            <div className="py-3 border-y border-amber-200/20 space-y-3">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-xl sm:text-2xl text-center leading-loose text-amber-200"
              >
                آجَرَكَ اللَّهُ فِيمَا أَعْطَيْتَ، وَبَارَكَ لَكَ فِيمَا أَبْقَيْتَ، وَجَعَلَهُ لَكَ طَهُورًا
              </p>
              <p className="text-xs sm:text-sm text-slate-100/95 leading-relaxed text-center">
                “Semoga Allah memberikan pahala atas apa yang telah engkau berikan, memberkahi harta
                yang engkau sisakan, menjadikannya penyuci diri dan keluarga, serta amal jariyah yang
                terus mengalir pahalanya. Aamiin ya Rabbal ‘Alamin.”
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowDonorPrayerPopup(false);
                onBack();
              }}
              className="w-full min-h-[46px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Aamiin, Kembali ke Beranda
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
