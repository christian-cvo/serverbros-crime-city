// Serverbro's: Crime City — shared atmospheric shell for all menu/auth screens.
// Everything here is CSS + inline SVG, so the screen needs no external assets.

import { ReactNode, useEffect, useState } from 'react';

// ---------------------------------------------------------------- utilities

/** Deterministic LCG so the skyline looks identical on every load. */
function seeded(seed: number): () => number {
  let state = Math.floor(seed) % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

interface Building {
  x: number;
  w: number;
  h: number;
}

function buildSkyline(seed: number, count: number, minH: number, maxH: number): Building[] {
  const rand = seeded(seed);
  const buildings: Building[] = [];
  let x = -50;
  for (let i = 0; i < count; i++) {
    const w = 36 + rand() * 82;
    const h = minH + rand() * (maxH - minH);
    buildings.push({ x, w, h });
    x += w + rand() * 14;
  }
  return buildings;
}

const FAR_SKYLINE = buildSkyline(9137, 26, 110, 290);
const NEAR_SKYLINE = buildSkyline(4207, 20, 150, 380);

function windowsFor(building: Building, index: number, baseline: number): { x: number; y: number; o: number }[] {
  const rand = seeded(index * 977 + 41);
  const rows = Math.floor(building.h / 30);
  const cols = Math.max(1, Math.floor(building.w / 20));
  const out: { x: number; y: number; o: number }[] = [];
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rand() > 0.82) {
        out.push({
          x: building.x + 7 + c * 20,
          y: baseline - building.h + 10 + r * 30,
          o: 0.25 + rand() * 0.5,
        });
      }
    }
  }
  return out;
}

function Skyline({
  buildings,
  fill,
  baseline,
  windows,
  windowColor,
}: {
  buildings: Building[];
  fill: string;
  baseline: number;
  windows?: boolean;
  windowColor?: string;
}) {
  return (
    <g>
      {buildings.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={baseline - b.h} width={b.w} height={b.h} fill={fill} />
          {/* subtle roof lip */}
          <rect x={b.x} y={baseline - b.h} width={b.w} height={2} fill="#2b3a4a" opacity={0.8} />
          {windows &&
            windowsFor(b, i, baseline).map((w, j) => (
              <rect key={j} x={w.x} y={w.y} width={4} height={7} fill={windowColor ?? '#c9a15a'} opacity={w.o * 0.95} />
            ))}
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------- backdrop

function Backdrop() {
  return (
    <div className="cc-backdrop" aria-hidden="true">
      <div className="cc-sky" />
      <div className="cc-clouds" />
      <div className="cc-moonhalo" />
      <div className="cc-moon" />
      <div className="cc-redglow" />
      <div className="cc-bluered" />


      <svg className="cc-skyline-layer" viewBox="0 0 1920 560" preserveAspectRatio="xMidYMax slice">
        <Skyline buildings={FAR_SKYLINE} fill="#0e151d" baseline={560} windows windowColor="#9fb0c4" />
        <Skyline buildings={NEAR_SKYLINE} fill="#070b10" baseline={560} windows windowColor="#d8b070" />
      </svg>

      <div className="cc-copcar-wrap">
        <div className="cc-coplight red" />
        <div className="cc-coplight blue" />
        <svg className="cc-copcar" viewBox="0 0 420 170" aria-hidden="true">
          <g fill="#090c11">
            <path d="M18 132 L30 106 L94 97 L126 74 L252 74 L288 97 L370 103 L392 132 Z" />
          </g>
          <g fill="#121a22" opacity="0.9">
            <path d="M138 92 L160 80 L216 80 L216 92 Z" />
            <path d="M226 80 L248 80 L268 92 L226 92 Z" />
          </g>
          <rect x="184" y="66" width="42" height="7" fill="#b3151b" />
          <rect x="228" y="66" width="26" height="7" fill="#2a4fb8" />
          <g fill="#05070a">
            <circle cx="112" cy="132" r="17" />
            <circle cx="300" cy="132" r="17" />
          </g>
          <g fill="none" stroke="#1a2028" strokeWidth="2">
            <circle cx="112" cy="132" r="17" />
            <circle cx="300" cy="132" r="17" />
          </g>
          <path d="M18 132 L392 132" stroke="#1a2028" strokeWidth="2" />
        </svg>
      </div>

      <div className="cc-fog cc-fog-a" />
      <div className="cc-fog cc-fog-b" />
      <div className="cc-fog cc-fog-c" />

      <div className="cc-street">
        <div className="cc-street-glow" />
        <div className="cc-reflection" />
      </div>

      <svg className="cc-fence" viewBox="0 0 700 900" preserveAspectRatio="xMaxYMid slice">
        <defs>
          <pattern id="chainlink" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#8e979f" strokeWidth="1.9" fill="none" opacity="0.5" />
          </pattern>
        </defs>
        <rect x="150" y="-40" width="560" height="1000" fill="url(#chainlink)" />
        <rect x="146" y="-40" width="7" height="1000" fill="#2a3138" opacity="0.8" />
        <rect x="700" y="-40" width="7" height="1000" fill="#2a3138" opacity="0.8" />
        <g transform="translate(470 320) rotate(-6)">
          <rect x="-72" y="-72" width="144" height="144" rx="5" fill="#6b6136" opacity="0.8" />
          <rect x="-72" y="-72" width="144" height="144" rx="5" fill="none" stroke="#2b2716" strokeWidth="3.5" />
          <g fill="#171510" opacity="0.85">
            <circle cx="0" cy="0" r="12" />
            <circle cx="0" cy="-28" r="16" />
            <circle cx="-24" cy="14" r="16" />
            <circle cx="24" cy="14" r="16" />
            <circle cx="0" cy="0" r="38" fill="none" stroke="#171510" strokeWidth="6" />
          </g>
        </g>
      </svg>

      <svg className="cc-barrier" viewBox="0 0 420 220" preserveAspectRatio="xMaxYMax meet">
        <defs>
          <pattern id="hazard" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="56" height="56" fill="#3f3f3d" />
            <rect width="28" height="56" fill="#8a7a2e" />
          </pattern>
        </defs>
        <path d="M40 220 L74 118 L352 118 L386 220 Z" fill="url(#hazard)" opacity="0.7" />
        <path d="M74 118 L352 118 L352 130 L74 130 Z" fill="#222220" opacity="0.75" />
      </svg>

      <div className="cc-vignette" />
      <div className="cc-grain" />
    </div>
  );
}

// ---------------------------------------------------------------- logo

function Splatter() {
  return (
    <svg className="cc-splatter" viewBox="0 0 900 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id="splatblur" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g fill="#8d0f14" filter="url(#splatblur)">
        <ellipse cx="300" cy="150" rx="122" ry="44" opacity="0.42" transform="rotate(-8 300 150)" />
        <ellipse cx="628" cy="174" rx="136" ry="34" opacity="0.36" transform="rotate(6 628 174)" />
        <circle cx="176" cy="118" r="24" opacity="0.34" />
        <circle cx="748" cy="132" r="18" opacity="0.3" />
        <circle cx="120" cy="198" r="10" opacity="0.32" />
        <circle cx="812" cy="208" r="12" opacity="0.28" />
      </g>
      <g fill="#8d0f14" opacity="0.45">
        <path d="M452 214 q10 54 4 78 q-3 12 -12 10 q-9 -2 -6 -14 q6 -28 -2 -72 Z" />
        <path d="M340 206 q-6 34 -2 50 q2 10 -6 10 q-8 0 -7 -10 q3 -18 3 -50 Z" />
        <path d="M560 208 q8 40 3 58 q-2 10 -10 9 q-9 -1 -6 -12 q5 -20 -1 -55 Z" />
      </g>
    </svg>
  );
}

function LogoSkyline() {
  return (
    <svg className="cc-logo-skyline" viewBox="0 0 900 120" preserveAspectRatio="none" aria-hidden="true">
      <g fill="#080b0f">
        <rect x="60" y="52" width="34" height="68" />
        <rect x="100" y="34" width="22" height="86" />
        <rect x="128" y="60" width="40" height="60" />
        <rect x="176" y="20" width="26" height="100" />
        <rect x="208" y="46" width="30" height="74" />
        <rect x="246" y="8" width="20" height="112" />
        <rect x="272" y="40" width="44" height="80" />
        <rect x="324" y="26" width="24" height="94" />
        <rect x="354" y="54" width="34" height="66" />
        <rect x="396" y="14" width="26" height="106" />
        <rect x="428" y="36" width="30" height="84" />
        <rect x="466" y="2" width="22" height="118" />
        <rect x="494" y="44" width="40" height="76" />
        <rect x="540" y="24" width="24" height="96" />
        <rect x="570" y="52" width="34" height="68" />
        <rect x="610" y="16" width="26" height="104" />
        <rect x="642" y="42" width="30" height="78" />
        <rect x="678" y="30" width="22" height="90" />
        <rect x="706" y="58" width="42" height="62" />
        <rect x="754" y="22" width="24" height="98" />
        <rect x="784" y="48" width="34" height="72" />
        <rect x="824" y="34" width="20" height="86" />
      </g>
      <g fill="#080b0f" opacity="0.6">
        <rect x="0" y="76" width="58" height="44" />
        <rect x="850" y="70" width="50" height="50" />
      </g>
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`cc-logo ${compact ? 'compact' : ''}`}>
      <LogoSkyline />
      <Splatter />
      <div className="cc-logo-text">
        <span className="cc-logo-line1">Serverbro&apos;s</span>
        <span className="cc-logo-line2">Crime City</span>
      </div>
      <div className="cc-logo-tag">An Open World Crime Survival Experience</div>
    </div>
  );
}

// ---------------------------------------------------------------- portrait

export interface CharacterAppearance {
  skinId?: string;
  hairId?: string;
  clothingId?: string;
}

export const SKIN_TONES: { id: string; label: string; color: string }[] = [
  { id: 'skin_light', label: 'Hell', color: '#e7c8a6' },
  { id: 'skin_tan', label: 'Gebräunt', color: '#d5a877' },
  { id: 'skin_brown', label: 'Braun', color: '#a9754c' },
  { id: 'skin_dark', label: 'Dunkel', color: '#7a4f33' },
];

export const HAIR_STYLES: { id: string; label: string }[] = [
  { id: 'hair_short', label: 'Kurz' },
  { id: 'hair_buzz', label: 'Buzz' },
  { id: 'hair_long', label: 'Lang' },
  { id: 'hair_cap', label: 'Cap' },
  { id: 'hair_bald', label: 'Glatze' },
];

export const CLOTHING_SETS: { id: string; label: string; color: string; collar: string }[] = [
  { id: 'cloth_jacket', label: 'Lederjacke', color: '#39414e', collar: '#232a33' },
  { id: 'cloth_hoodie', label: 'Hoodie', color: '#3d2f45', collar: '#2a2030' },
  { id: 'cloth_suit', label: 'Anzug', color: '#20252c', collar: '#0f1318' },
  { id: 'cloth_tank', label: 'Tank Top', color: '#4b463a', collar: '#2a2620' },
];

function skinColor(id?: string): string {
  return SKIN_TONES.find(s => s.id === id)?.color ?? SKIN_TONES[1].color;
}

function clothingSet(id?: string) {
  return CLOTHING_SETS.find(c => c.id === id) ?? CLOTHING_SETS[0];
}

/** Mugshot-style portrait driven by the character appearance. */
export function CharacterPortrait({ seed, appearance }: { seed: number; appearance?: CharacterAppearance }) {
  const gradId = `cp-grad-${seed}`;
  const skin = skinColor(appearance?.skinId);
  const cloth = clothingSet(appearance?.clothingId);
  const hairId = appearance?.hairId ?? HAIR_STYLES[0].id;

  const hair = (() => {
    switch (hairId) {
      case 'hair_buzz':
        return <path d="M52 74 a28 28 0 0 1 56 0 q-28 -12 -56 0 Z" fill="#1a1410" opacity="0.95" />;
      case 'hair_long':
        return (
          <g fill="#2b1f17">
            <path d="M50 78 a30 30 0 0 1 60 0 q-30 -16 -60 0 Z" />
            <path d="M50 74 q-4 44 2 58 q2 8 9 6 q7 -2 4 -10 q-5 -24 -3 -54 Z" />
            <path d="M110 74 q4 44 -2 58 q-2 8 -9 6 q-7 -2 -4 -10 q5 -24 3 -54 Z" />
          </g>
        );
      case 'hair_cap':
        return (
          <g>
            <path d="M51 78 a29 29 0 0 1 58 0 q-29 -14 -58 0 Z" fill="#7d2b2f" />
            <path d="M96 74 q22 -4 26 4 q-18 4 -26 0 Z" fill="#5f1f23" />
          </g>
        );
      case 'hair_bald':
        return null;
      default:
        return <path d="M51 78 a29 29 0 0 1 58 0 q-29 -18 -58 0 Z" fill="#241a14" />;
    }
  })();

  return (
    <svg className="cc-portrait-svg" viewBox="0 0 160 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0%" stopColor="#1b2532" />
          <stop offset="65%" stopColor="#0c1218" />
          <stop offset="100%" stopColor="#06090d" />
        </linearGradient>
      </defs>
      <rect width="160" height="210" fill={`url(#${gradId})`} />
      <circle cx="80" cy="46" r="64" fill="#ffffff" opacity="0.045" />

      <g stroke="#ffffff" strokeOpacity="0.055" strokeWidth="1">
        <line x1="0" y1="34" x2="160" y2="34" />
        <line x1="0" y1="94" x2="160" y2="94" />
        <line x1="0" y1="154" x2="160" y2="154" />
      </g>

      {/* shoulders / torso */}
      <path d="M18 210 q10 -84 62 -84 q52 0 62 84 Z" fill={cloth.color} />
      <path d="M62 130 L80 158 L98 130 L98 146 L80 174 L62 146 Z" fill={cloth.collar} />

      {/* neck */}
      <rect x="70" y="104" width="20" height="20" fill={skin} opacity="0.85" />

      {/* head */}
      <circle cx="80" cy="86" r="29" fill={skin} />
      {hair}

      {/* rim light on the head */}
      <path d="M54 84 a28 28 0 0 1 20 -24" fill="none" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="2" />
    </svg>
  );
}

// ---------------------------------------------------------------- status bar

interface ServerStats {
  online: number;
  maxPlayers: number;
  mode: string;
}

export function StatusBar() {
  const [stats, setStats] = useState<ServerStats | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch('/api/v1/stats');
        if (!res.ok) return;
        const data = (await res.json()) as ServerStats;
        if (alive) setStats(data);
      } catch {
        /* ignore — bar simply shows a dash */
      }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="cc-status">
      <span className="cc-status-item">
        <span className="cc-dot" /> Server online
      </span>
      <span className="cc-status-sep" />
      <span className="cc-status-item">{stats ? `${stats.online} Spieler online` : '– Spieler online'}</span>
      <span className="cc-status-sep" />
      <span className="cc-status-item cc-status-mode">{stats?.mode ?? 'Survival RP'}</span>
    </div>
  );
}

// ---------------------------------------------------------------- shell

export function AuthScreen({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="cc-screen">
      <Backdrop />
      <div className="cc-content" style={wide ? { width: 'min(96vw, 960px)' } : undefined}>
        <Logo compact={wide} />
        {children}
      </div>
      <div className="cc-status-dock">
        <StatusBar />
      </div>
    </div>
  );
}

export function FieldIcon({ name }: { name: 'user' | 'lock' | 'mail' }) {
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'user') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3.6" />
        <path d="M5 20c1.2-3.8 4-5.6 7-5.6s5.8 1.8 7 5.6" />
      </svg>
    );
  }
  if (name === 'mail') {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M4 8l8 5 8-5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="4.5" y="10" width="15" height="10" rx="2" />
      <path d="M8 10V7.8a4 4 0 0 1 8 0V10" />
      <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function EyeIcon({ open }: { open: boolean }) {
  const common = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (open) {
    return (
      <svg {...common}>
        <path d="M1.8 12S5.6 5.5 12 5.5 22.2 12 22.2 12 18.4 18.5 12 18.5 1.8 12 1.8 12Z" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M1.8 12S5.6 5.5 12 5.5c2.2 0 4.1.8 5.7 1.8M22.2 12S18.4 18.5 12 18.5c-2.4 0-4.4-.9-6-2.1" />
      <path d="M3 3l18 18" />
    </svg>
  );
}
