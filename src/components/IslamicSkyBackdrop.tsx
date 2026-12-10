import React from 'react';

export const IslamicSkyBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
    >
      {/* Twilight & Night Sky Gradient (Light Mode: Luminous Dusk & Sunset Horizon; Dark Mode: Deep Midnight & Twilight Indigo) */}
      <div
        className="absolute inset-0 transition-opacity duration-500 dark:opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 75% 92%, rgba(217, 134, 72, 0.58) 0%, rgba(166, 88, 76, 0.34) 42%, transparent 74%), radial-gradient(ellipse 75% 50% at 15% 15%, rgba(20, 92, 82, 0.52) 0%, transparent 65%), linear-gradient(165deg, #0D2234 0%, #114348 36%, #2C3552 68%, #6D464B 90%, #9E6347 100%)',
        }}
      />

      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-500 dark:opacity-100"
        style={{
          background:
            'radial-gradient(ellipse 85% 50% at 75% 94%, rgba(145, 86, 48, 0.32) 0%, rgba(72, 42, 62, 0.24) 44%, transparent 72%), radial-gradient(ellipse 70% 45% at 18% 12%, rgba(14, 72, 66, 0.45) 0%, transparent 65%), linear-gradient(165deg, #050D17 0%, #091E2A 38%, #122138 70%, #261B2E 100%)',
        }}
      />

      {/* Subtle Starfield Points Across Upper Sky */}
      <svg
        className="absolute inset-0 w-full h-full opacity-55 dark:opacity-75"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id="twilight-stars" width="240" height="240" patternUnits="userSpaceOnUse">
            <circle cx="24" cy="36" r="1" fill="#FEF3C7" fillOpacity="0.65" />
            <circle cx="96" cy="22" r="0.8" fill="#FFFFFF" fillOpacity="0.55" />
            <circle cx="172" cy="54" r="1.2" fill="#FDE68A" fillOpacity="0.7" />
            <circle cx="215" cy="28" r="0.7" fill="#E0F2FE" fillOpacity="0.5" />
            <circle cx="62" cy="110" r="0.9" fill="#FFFFFF" fillOpacity="0.45" />
            <circle cx="145" cy="128" r="1.1" fill="#FDE68A" fillOpacity="0.5" />
            <circle cx="204" cy="166" r="0.8" fill="#FFFFFF" fillOpacity="0.4" />
            <circle cx="38" cy="196" r="1" fill="#FEF3C7" fillOpacity="0.45" />
          </pattern>
        </defs>
        <rect width="100%" height="72%" fill="url(#twilight-stars)" />
      </svg>

      {/* Subtle Islamic Arabesque & 8-Pointed Star (Rub el Hizb) Geometric Lattice */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.09] dark:opacity-[0.075]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="islamic-arabesque-grid"
            width="112"
            height="112"
            patternUnits="userSpaceOnUse"
          >
            <g fill="none" stroke="#FDE68A" strokeWidth="0.95">
              <rect x="28" y="28" width="56" height="56" />
              <rect x="28" y="28" width="56" height="56" transform="rotate(45 56 56)" />
              <circle cx="56" cy="56" r="15" />
              <circle cx="56" cy="56" r="4" />
              <path d="M0 56 Q28 40 56 56 Q84 72 112 56" strokeOpacity="0.55" />
              <path d="M56 0 Q72 28 56 56 Q40 84 56 112" strokeOpacity="0.55" />
              <circle cx="0" cy="0" r="12" strokeOpacity="0.6" />
              <circle cx="112" cy="0" r="12" strokeOpacity="0.6" />
              <circle cx="0" cy="112" r="12" strokeOpacity="0.6" />
              <circle cx="112" cy="112" r="12" strokeOpacity="0.6" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#islamic-arabesque-grid)" />
      </svg>
    </div>
  );
};
