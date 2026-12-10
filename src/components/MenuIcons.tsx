import React from 'react';

export const TuntunanSholatIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer circular emerald-teal medallion */}
    <circle cx="32" cy="32" r="30" fill="#0F766E" stroke="#FCD34D" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="26.5" stroke="#5EEAD4" strokeOpacity="0.35" strokeWidth="1" />

    {/* Sajadah (Prayer Mat) with Mihrab arch */}
    <rect x="17" y="12" width="30" height="39" rx="4" fill="#134E4A" stroke="#FBBF24" strokeWidth="1.6" />
    <path
      d="M21 47V25.5C21 20.5 25.8 16 32 14.5C38.2 16 43 20.5 43 25.5V47H21Z"
      fill="#0D9488"
      stroke="#FDE68A"
      strokeWidth="1.2"
    />

    {/* Sajadah bottom fringe tassels */}
    <path
      d="M20 51V54M24 51V54M28 51V54M32 51V54M36 51V54M40 51V54M44 51V54"
      stroke="#FCD34D"
      strokeWidth="1.4"
      strokeLinecap="round"
    />

    {/* Small mosque dome/crescent finial inside mihrab */}
    <path
      d="M33.2 18.2C31.7 18.5 30.8 19.7 31 21.1C31.2 22.3 32.3 23.2 33.5 23.1C32.5 22.7 32 21.8 32.1 20.8C32.2 19.8 32.6 18.9 33.2 18.2Z"
      fill="#FDE68A"
    />

    {/* Silhouette of Muslim in Sujud posture on the sajadah */}
    <circle cx="24.5" cy="38.5" r="3" fill="#FFFBEB" />
    <path
      d="M24.2 42.2C25.5 42.2 27.5 41.2 29.8 38.2C31.8 35.6 34.4 33.8 36.8 34.3C39.2 34.8 40.3 37.3 39.8 40.3L38.9 43.2H41.2C42.2 43.2 42.8 43.8 42.8 44.6C42.8 45.4 42.1 46 41 46H29.5C27.5 46 25.5 45.1 23.2 44.3C22.4 44 22.1 43.2 22.5 42.6C22.9 42.1 23.5 42.2 24.2 42.2Z"
      fill="#FFFBEB"
    />
  </svg>
);

export const ArahKiblatIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Compass outer bezel */}
    <circle cx="32" cy="32" r="30" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.4" />
    <circle cx="32" cy="32" r="24.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />

    {/* Cardinal & intercardinal degree ticks */}
    <path
      d="M32 9.5V13M32 51V54.5M9.5 32H13M51 32H54.5M16.1 16.1L18.6 18.6M45.4 45.4L47.9 47.9M47.9 16.1L45.4 18.6M18.6 45.4L16.1 47.9"
      stroke="#64748B"
      strokeWidth="1.6"
      strokeLinecap="round"
    />

    {/* Qibla direction highlight arc at top-left/NW */}
    <path
      d="M17 20C20.5 15.5 26 12.8 32 12.8"
      stroke="#059669"
      strokeWidth="2.4"
      strokeLinecap="round"
    />

    {/* Ka'bah emblem at target direction (top-right / Qibla bearing) */}
    <g transform="translate(36, 12)">
      <rect x="0" y="2" width="13" height="12" rx="1.6" fill="#111827" stroke="#F59E0B" strokeWidth="1.1" />
      <rect x="0.6" y="4.8" width="11.8" height="2.2" fill="#FBBF24" />
      <rect x="5" y="8.5" width="3" height="5" rx="0.5" fill="#D97706" />
    </g>

    {/* Compass needle pointing toward Ka'bah */}
    <path d="M40.5 23.5L29.5 29.5L34.5 34.5L40.5 23.5Z" fill="#059669" />
    <path d="M21.5 42.5L34.5 34.5L29.5 29.5L21.5 42.5Z" fill="#DC2626" />
    <circle cx="32" cy="32" r="3" fill="#F59E0B" stroke="#1E293B" strokeWidth="1.2" />

    {/* Cardinal labels */}
    <text x="32" y="18.2" textAnchor="middle" fill="#0F172A" fontSize="6" fontWeight="700">
      U
    </text>
    <text x="32" y="49.8" textAnchor="middle" fill="#64748B" fontSize="5.5" fontWeight="700">
      S
    </text>
    <text x="15.5" y="34" textAnchor="middle" fill="#64748B" fontSize="5.5" fontWeight="700">
      B
    </text>
    <text x="48.5" y="34" textAnchor="middle" fill="#64748B" fontSize="5.5" fontWeight="700">
      T
    </text>
  </svg>
);

export const InfaqIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Warm rose-gold circular backdrop */}
    <circle cx="32" cy="32" r="30" fill="#9F1239" stroke="#FDE68A" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="26.5" fill="#BE123C" />

    {/* Gold coin dropping into donation box */}
    <circle cx="32" cy="18" r="6.5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
    <circle cx="32" cy="18" r="4" stroke="#B45309" strokeWidth="1" strokeDasharray="1.5 1.5" />
    <path d="M32 15.2V20.8M30 16.8H33.5M30.5 19.2H33.8" stroke="#92400E" strokeWidth="1.2" strokeLinecap="round" />

    {/* Kotak Infaq / Kotak Amal body */}
    <rect x="15" y="28" width="34" height="22" rx="4" fill="#065F46" stroke="#FCD34D" strokeWidth="1.6" />
    {/* Box lid & coin slot */}
    <rect x="13.5" y="25.5" width="37" height="5" rx="2.5" fill="#047857" stroke="#FDE68A" strokeWidth="1.3" />
    <rect x="25" y="27.2" width="14" height="2" rx="1" fill="#022C22" />

    {/* Heart + Crescent charity emblem on front of box */}
    <path
      d="M32 45.2C32 45.2 25.5 41.2 25.5 36.8C25.5 34.8 27.1 33.4 29 33.4C30.3 33.4 31.4 34.1 32 35.1C32.6 34.1 33.7 33.4 35 33.4C36.9 33.4 38.5 34.8 38.5 36.8C38.5 41.2 32 45.2 32 45.2Z"
      fill="#FDE68A"
    />
  </svg>
);

export const DzikirDoaIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Deep indigo-emerald medallion */}
    <circle cx="32" cy="32" r="30" fill="#1E3A5F" stroke="#FCD34D" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="26.5" fill="#162D4C" stroke="#93C5FD" strokeOpacity="0.28" strokeWidth="1" />

    {/* Tasbih prayer beads loop */}
    <path
      d="M22 43C15.5 38.5 14 28.5 19.5 21.5C24.5 15 35.5 14.5 42 20.5C48.5 26.5 48.5 37.5 42 43"
      stroke="#F59E0B"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <circle cx="17.5" cy="31" r="2.7" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="19" cy="24" r="2.7" fill="#FCD34D" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="24.5" cy="18.5" r="2.7" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="32" cy="16.5" r="2.9" fill="#FBBF24" stroke="#92400E" strokeWidth="0.9" />
    <circle cx="39.5" cy="18.5" r="2.7" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="45" cy="24" r="2.7" fill="#FCD34D" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="46.5" cy="31" r="2.7" fill="#FDE68A" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="44" cy="38.5" r="2.7" fill="#FCD34D" stroke="#B45309" strokeWidth="0.9" />
    <circle cx="20" cy="38.5" r="2.7" fill="#FCD34D" stroke="#B45309" strokeWidth="0.9" />

    {/* Imam / head bead + gold tassel */}
    <ellipse cx="32" cy="43.5" rx="3.4" ry="4.4" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.2" />
    <path d="M30 48.5L28.5 54M32 48.5V55M34 48.5L35.5 54" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />

    {/* Subtle raised supplication crescent spark in center */}
    <path
      d="M34.2 26.5C31.3 26.8 29.2 29.4 29.6 32.3C30 35 32.4 36.9 35.1 36.7C33.1 35.8 32 33.9 32.2 31.8C32.4 29.7 33.1 27.8 34.2 26.5Z"
      fill="#FEF3C7"
    />
  </svg>
);

export const KalenderHijriyahIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Warm emerald-gold medallion */}
    <circle cx="32" cy="32" r="30" fill="#065F46" stroke="#FCD34D" strokeWidth="2.2" />
    <circle cx="32" cy="32" r="26.5" fill="#047857" stroke="#A7F3D0" strokeOpacity="0.28" strokeWidth="1" />

    {/* Calendar body */}
    <rect x="15" y="18" width="34" height="31" rx="5" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.8" />
    {/* Top calendar header band */}
    <path
      d="M15 23C15 20.2386 17.2386 18 20 18H44C46.7614 18 49 20.2386 49 23V27.5H15V23Z"
      fill="#B45309"
    />
    {/* Binding rings */}
    <rect x="22" y="13.5" width="3.5" height="7.5" rx="1.75" fill="#FDE68A" stroke="#78350F" strokeWidth="0.9" />
    <rect x="38.5" y="13.5" width="3.5" height="7.5" rx="1.75" fill="#FDE68A" stroke="#78350F" strokeWidth="0.9" />

    {/* Hilal crescent & star inside calendar page */}
    <path
      d="M34.5 31.2C30.4 31.2 27.2 34.4 27.2 38.4C27.2 42.4 30.4 45.6 34.5 45.6C36.6 45.6 38.4 44.7 39.7 43.3C37.9 43.9 35.8 43.4 34.3 41.9C32.4 40 32.4 36.8 34.3 34.9C35.8 33.4 37.9 32.9 39.7 33.5C38.4 32.1 36.6 31.2 34.5 31.2Z"
      fill="#065F46"
    />
    <path
      d="M39.5 36.5L40.4 38.3L42.4 38.6L40.9 40L41.3 42L39.5 41L37.7 42L38.1 40L36.6 38.6L38.6 38.3L39.5 36.5Z"
      fill="#D97706"
    />
  </svg>
);
