import React, { useEffect, useState } from 'react';
import { ArrowLeft, Compass, LocateFixed } from 'lucide-react';
import { calculateQiblaBearing } from '../utils/prayerUtils';

interface QiblaCompassViewProps {
  lat: number;
  lon: number;
  locationLabel: string;
  onDetectGps: () => void;
  onBack: () => void;
}

export const QiblaCompassView: React.FC<QiblaCompassViewProps> = ({
  lat,
  lon,
  locationLabel,
  onDetectGps,
  onBack,
}) => {
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const [sensorNote, setSensorNote] = useState<string>(
    'Gunakan kompas perangkat atau geser penyesuaian arah Utara secara manual.'
  );

  const { bearing, distanceKm, cardinal } = calculateQiblaBearing(lat, lon);

  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        setDeviceHeading(webkitHeading);
        setSensorActive(true);
      } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
        setDeviceHeading((360 - event.alpha) % 360);
        setSensorActive(true);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      window.removeEventListener(
        'deviceorientationabsolute',
        handleOrientation as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const requestCompassPermission = async () => {
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE?.requestPermission === 'function') {
      try {
        const result = await DOE.requestPermission();
        if (result === 'granted') {
          setSensorActive(true);
          setSensorNote('Sensor kompas aktif. Putar perangkat hingga penunjuk Ka’bah mengarah ke atas.');
        } else {
          setSensorNote('Izin sensor kompas ditolak. Gunakan penggeser manual di bawah.');
        }
      } catch {
        setSensorNote('Sensor kompas tidak tersedia di browser ini.');
      }
    } else {
      setSensorNote('Jika perangkat mendukung magnetometer, putar ponsel secara mendatar.');
    }
  };

  // Relative angle of Qibla needle from the top of the phone/screen
  const qiblaDelta = ((bearing - deviceHeading + 540) % 360) - 180;
  const isAligned = Math.abs(qiblaDelta) <= 4;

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
          <h1 className="text-sm sm:text-base font-semibold">Arah Kiblat</h1>
          <button
            type="button"
            onClick={onDetectGps}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-amber-200/25 text-amber-200 text-xs font-medium cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>GPS</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="text-center space-y-1">
          <div className="text-xs text-amber-200/90">
            Lokasi: {locationLabel} ({lat.toFixed(3)}, {lon.toFixed(3)})
          </div>
          <h2 className="font-display text-3xl font-semibold drop-shadow-sm">
            {bearing.toFixed(1)}° {cardinal}
          </h2>
          <p className="text-sm text-slate-100/90 tabular-nums">
            Jarak ke Masjidil Haram, Makkah: {distanceKm.toLocaleString('id-ID')} km
          </p>
        </div>

        {/* Frameless Interactive Compass Dial Floating on Night Sky */}
        <div className="py-2 flex flex-col items-center space-y-6">
          <div
            className={`text-xs sm:text-sm font-semibold tracking-wide transition-colors ${
              isAligned ? 'text-emerald-300' : 'text-amber-200'
            }`}
          >
            {isAligned
              ? 'Tepat Menghadap Arah Kiblat'
              : `Putar ${qiblaDelta > 0 ? 'ke kanan' : 'ke kiri'} ${Math.abs(Math.round(qiblaDelta))}°`}
          </div>

          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center">
            {/* Fixed top alignment marker */}
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-3 h-5 bg-amber-300 rounded-b-full shadow-[0_0_10px_rgba(253,230,138,0.6)]" />

            {/* Rotating Compass Ring */}
            <svg
              viewBox="0 0 260 260"
              className="w-full h-full transition-transform duration-150 drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]"
              style={{ transform: `rotate(${-deviceHeading}deg)` }}
            >
              {/* Subtle Islamic 8-point star watermark inside compass dial */}
              <g opacity="0.18" stroke="#FDE68A" strokeWidth="1" fill="none">
                <rect x="85" y="85" width="90" height="90" />
                <rect x="85" y="85" width="90" height="90" transform="rotate(45 130 130)" />
              </g>

              <circle
                cx="130"
                cy="130"
                r="118"
                fill="none"
                stroke="#FDE68A"
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              <circle
                cx="130"
                cy="130"
                r="92"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.18"
                strokeWidth="1"
              />

              {/* Degree ticks */}
              {Array.from({ length: 36 }, (_, i) => i * 10).map((deg) => (
                <line
                  key={deg}
                  x1="130"
                  y1={deg % 90 === 0 ? '14' : '18'}
                  x2="130"
                  y2="24"
                  stroke="#FFFFFF"
                  strokeOpacity={deg % 90 === 0 ? '0.85' : '0.35'}
                  strokeWidth={deg % 90 === 0 ? '2' : '1'}
                  transform={`rotate(${deg} 130 130)`}
                />
              ))}

              {/* Cardinal Labels */}
              <text x="130" y="42" textAnchor="middle" className="fill-rose-400 text-sm font-bold">
                U
              </text>
              <text x="220" y="135" textAnchor="middle" className="fill-slate-100 text-xs font-semibold opacity-85">
                T
              </text>
              <text x="130" y="226" textAnchor="middle" className="fill-slate-100 text-xs font-semibold opacity-85">
                S
              </text>
              <text x="40" y="135" textAnchor="middle" className="fill-slate-100 text-xs font-semibold opacity-85">
                B
              </text>

              {/* Qibla Bearing Pointer + Ka'bah Marker */}
              <g transform={`rotate(${bearing} 130 130)`}>
                <line
                  x1="130"
                  y1="130"
                  x2="130"
                  y2="48"
                  stroke={isAligned ? '#34D399' : '#FBBF24'}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Ka'bah Icon at tip */}
                <rect
                  x="120"
                  y="32"
                  width="20"
                  height="20"
                  rx="3"
                  fill="#0F172A"
                  stroke="#FBBF24"
                  strokeWidth="2"
                />
                <line x1="120" y1="39" x2="140" y2="39" stroke="#FBBF24" strokeWidth="1.5" />
              </g>

              <circle cx="130" cy="130" r="7" fill="#34D399" />
            </svg>
          </div>

          {/* Controls for Sensor / Manual Calibration (Cardless) */}
          <div className="w-full max-w-md space-y-3 pt-5 border-t border-amber-200/20">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-200">
                {sensorActive ? 'Sensor Kompas Aktif' : 'Kalibrasi Arah Hadap (Utara = 0°)'}
              </span>
              <span className="text-xs font-semibold text-amber-300 tabular-nums">
                {Math.round(deviceHeading)}°
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={359}
              value={Math.round(deviceHeading)}
              onChange={(e) => {
                setSensorActive(false);
                setDeviceHeading(Number(e.target.value));
              }}
              className="w-full accent-amber-400 cursor-pointer"
              aria-label="Geser arah hadap kompas manual"
            />

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-200/85">{sensorNote}</p>
              <button
                type="button"
                onClick={requestCompassPermission}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-700/80 hover:bg-emerald-700 border border-emerald-400/35 text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-amber-300" />
                <span>Aktifkan Sensor</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
