import React, { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

interface CloudWisp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export const NightPanoramaBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const tints = ['#FFFFFF', '#FEF3C7', '#E0F2FE', '#FDE68A'];
    const stars: Star[] = Array.from({ length: 120 }, () => ({
      x: Math.random() * width,
      y: Math.random() * (height * 0.72),
      r: 0.55 + Math.random() * 1.45,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.025,
      tint: tints[Math.floor(Math.random() * tints.length)],
    }));

    const clouds: CloudWisp[] = Array.from({ length: 6 }, (_, i) => ({
      x: (i / 6) * width,
      y: height * (0.16 + (i % 3) * 0.14),
      rx: 120 + Math.random() * 140,
      ry: 26 + Math.random() * 20,
      speed: 0.12 + Math.random() * 0.14,
      alpha: 0.045 + Math.random() * 0.04,
    }));

    const fireflies: Firefly[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: height * (0.68 + Math.random() * 0.3),
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.15 - Math.random() * 0.25,
      r: 1 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    const meteor: ShootingStar = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 45,
    };
    let meteorCooldown = 95;
    let frameId = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Twinkling Night Starfield
      for (const s of stars) {
        if (!prefersReducedMotion) s.phase += s.speed;
        const alpha = 0.25 + ((Math.sin(s.phase) + 1) / 2) * 0.75;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x % Math.max(width, 1), s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Drifting Night Mist / Clouds
      for (const c of clouds) {
        if (!prefersReducedMotion) {
          c.x += c.speed;
          if (c.x - c.rx > width) c.x = -c.rx;
        }
        const grad = ctx.createRadialGradient(c.x, c.y, 12, c.x, c.y, c.rx);
        grad.addColorStop(0, `rgba(186, 230, 253, ${c.alpha})`);
        grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Occasional Shooting Stars
      if (!prefersReducedMotion) {
        if (!meteor.active) {
          meteorCooldown -= 1;
          if (meteorCooldown <= 0) {
            meteor.active = true;
            meteor.x = width * (0.2 + Math.random() * 0.6);
            meteor.y = height * (0.06 + Math.random() * 0.22);
            const dir = Math.random() > 0.45 ? -1 : 1;
            meteor.vx = dir * (6 + Math.random() * 3.5);
            meteor.vy = 2.4 + Math.random() * 1.8;
            meteor.life = 0;
            meteor.maxLife = 36 + Math.floor(Math.random() * 18);
            meteorCooldown = 190 + Math.floor(Math.random() * 220);
          }
        } else {
          meteor.life += 1;
          meteor.x += meteor.vx;
          meteor.y += meteor.vy;
          const fade = Math.sin((meteor.life / meteor.maxLife) * Math.PI);
          const tailX = meteor.x - meteor.vx * 8.5;
          const tailY = meteor.y - meteor.vy * 8.5;

          const mGrad = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
          mGrad.addColorStop(0, `rgba(255, 251, 235, ${(0.95 * fade).toFixed(2)})`);
          mGrad.addColorStop(0.4, `rgba(186, 230, 253, ${(0.5 * fade).toFixed(2)})`);
          mGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

          ctx.strokeStyle = mGrad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(meteor.x, meteor.y, 1.7, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(2)})`;
          ctx.fill();

          if (meteor.life >= meteor.maxLife) meteor.active = false;
        }
      }

      // 4. Gentle Golden Horizon Light Motes
      for (const f of fireflies) {
        if (!prefersReducedMotion) {
          f.phase += 0.04;
          f.x += f.vx + Math.sin(f.phase * 0.6) * 0.18;
          f.y += f.vy;
          if (f.y < height * 0.56) {
            f.y = height * 0.98;
            f.x = Math.random() * width;
          }
          if (f.x < 0) f.x = width;
          if (f.x > width) f.x = 0;
        }
        const glow = 0.25 + ((Math.sin(f.phase) + 1) / 2) * 0.55;
        ctx.fillStyle = `rgba(253, 224, 71, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        frameId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
    >
      {/* Deep Living Night Sky Gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 45% at 78% 14%, rgba(56, 189, 248, 0.14) 0%, transparent 60%), radial-gradient(ellipse 90% 50% at 50% 82%, rgba(20, 83, 74, 0.42) 0%, rgba(15, 42, 66, 0.28) 45%, transparent 75%), linear-gradient(180deg, #020710 0%, #061322 36%, #0B2136 68%, #0E2B3D 86%, #06131D 100%)',
        }}
      />

      {/* Luminous Crescent Moon + Soft Halo */}
      <div className="absolute top-[9%] right-[11%] sm:right-[14%] w-16 h-16 sm:w-20 sm:h-20">
        <div className="absolute -inset-6 rounded-full bg-amber-200/10 blur-2xl animate-pulse" />
        <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-[0_0_16px_rgba(253,230,138,0.45)]">
          <path
            d="M49 14c-14.4 1.6-25.6 13.8-25.6 28.6 0 15.9 12.9 28.8 28.8 28.8 7.5 0 14.3-2.9 19.4-7.6-3.7 1.3-7.7 1.8-11.8 1.2-13.5-1.9-23-14.3-21.1-27.8 1.2-8.7 6.8-15.9 14.3-19.5-1.3-1.4-2.6-2.6-4-3.7Z"
            fill="#FEF3C7"
            fillOpacity="0.92"
          />
        </svg>
      </div>

      {/* Animated Canvas: Twinkling Stars, Shooting Stars, Drifting Clouds, Fireflies */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Panoramic Night Horizon: Distant Hills + Mosque Dome & Twin Minarets Silhouette */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 w-full h-[42vh] min-h-[240px] opacity-90"
      >
        <defs>
          <linearGradient id="night-hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D2C3D" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#05131E" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="night-mosque-silhouette" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#081C2A" />
            <stop offset="100%" stopColor="#030B12" />
          </linearGradient>
        </defs>

        {/* Distant Misty Mountain Ridge */}
        <path
          d="M0 290 Q180 220 360 270 T760 250 T1120 265 T1440 230 L1440 420 L0 420 Z"
          fill="url(#night-hill-far)"
        />

        {/* Mosque & Minarets Silhouette on Right-Center Horizon */}
        <g fill="url(#night-mosque-silhouette)">
          {/* Main Foreground Landmass */}
          <path d="M0 325 Q260 300 540 328 T1080 315 T1440 325 L1440 420 L0 420 Z" />

          {/* Left Minaret */}
          <rect x="868" y="198" width="12" height="132" />
          <polygon points="866,198 874,174 882,198" />
          <rect x="864" y="228" width="20" height="4" rx="1" />

          {/* Right Minaret */}
          <rect x="1044" y="198" width="12" height="132" />
          <polygon points="1042,198 1050,174 1058,198" />
          <rect x="1040" y="228" width="20" height="4" rx="1" />

          {/* Side Domes */}
          <path d="M895 275 Q915 242 935 275 Z" />
          <path d="M989 275 Q1009 242 1029 275 Z" />

          {/* Grand Central Dome & Finial */}
          <path d="M926 268 Q962 195 998 268 Z" />
          <rect x="961" y="198" width="2" height="16" />
          <circle cx="962" cy="196" r="2.2" fill="#FDE68A" />

          {/* Mosque Body */}
          <rect x="890" y="268" width="144" height="62" />
        </g>

        {/* Warm Lit Arch Windows */}
        <g fill="#FDE68A" fillOpacity="0.45">
          <path d="M912 308 v-10 a4 4 0 0 1 8 0 v10 Z" />
          <path d="M934 308 v-12 a5 5 0 0 1 10 0 v12 Z" />
          <path d="M957 308 v-14 a5 5 0 0 1 10 0 v14 Z" />
          <path d="M980 308 v-12 a5 5 0 0 1 10 0 v12 Z" />
          <path d="M1004 308 v-10 a4 4 0 0 1 8 0 v10 Z" />
        </g>

        {/* Shimmering Lake Reflection Lines */}
        <g stroke="#BAE6FD" strokeOpacity="0.16" strokeWidth="1.5" strokeLinecap="round">
          <line x1="910" y1="364" x2="1015" y2="364" />
          <line x1="932" y1="376" x2="995" y2="376" stroke="#FDE68A" strokeOpacity="0.18" />
          <line x1="895" y1="388" x2="1030" y2="388" />
          <line x1="942" y1="400" x2="985" y2="400" stroke="#FDE68A" strokeOpacity="0.14" />
        </g>
      </svg>

      {/* Gentle Readability Wash Keeping Panorama Alive & Text Crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,8,16,0.42) 0%, rgba(5,16,28,0.28) 45%, rgba(3,10,18,0.58) 100%)',
        }}
      />
    </div>
  );
};
