import type { DishVisualTheme } from '../../types/reserve';

export function ReServeLogo({ size = 'md', showTagline = false }: { size?: 'sm' | 'md' | 'lg'; showTagline?: boolean }) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="22" cy="22" r="20" fill="#E8F5EE" />
        <path
          d="M34.5 16.2C32.2 11.2 27.2 8 21.5 8C13.8 8 7.5 14.3 7.5 22C7.5 29.7 13.8 36 21.5 36C27.9 36 33.3 31.6 34.9 25.7"
          stroke="#1D7A4D"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M31.5 12.2L35.4 16.8L30.2 18.2"
          stroke="#1D7A4D"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 24.5C15 19.6 18.9 15.8 24.2 15.8C26.4 15.8 28.4 16.5 29.8 17.5C28.8 22.8 24.6 26.8 18.8 26.8C17.3 26.8 16 26.2 15 24.5Z"
          fill="#22A064"
        />
        <path
          d="M16.2 25.5C19.2 23.4 22.4 21.2 26.6 18.4"
          stroke="#E8F5EE"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-none">
        <span className={`font-display font-bold tracking-tight text-slate-900 dark:text-white ${textSize} whitespace-nowrap`}>
          ReServe
        </span>
        {showTagline && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
            Serving What&apos;s Needed. Saving What&apos;s Wasted.
          </p>
        )}
      </div>
    </div>
  );
}

export function HeroRescueArtwork() {
  return (
    <div className="relative w-full h-full min-h-[210px] rounded-2xl overflow-hidden select-none">
      <svg
        viewBox="0 0 420 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full object-cover"
        role="img"
        aria-label="ReServe surplus food rescue botanical illustration"
      >
        <defs>
          <linearGradient id="skyMint" x1="0" y1="0" x2="420" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#EFF9F4" />
            <stop offset="55%" stopColor="#D8F0E3" />
            <stop offset="100%" stopColor="#BFE5D2" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="62%" cy="32%" r="45%">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#D1FAE5" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#D1FAE5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="clocheMetal" x1="160" y1="125" x2="295" y2="195" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF7DB" />
            <stop offset="38%" stopColor="#D9B15F" />
            <stop offset="72%" stopColor="#8A6C33" />
            <stop offset="100%" stopColor="#4F3D1B" />
          </linearGradient>
          <linearGradient id="infinityLoop" x1="135" y1="55" x2="315" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C563" />
            <stop offset="50%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#14533C" />
          </linearGradient>
          <linearGradient id="hills" x1="0" y1="210" x2="420" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A7DFC0" />
            <stop offset="100%" stopColor="#6DC496" />
          </linearGradient>
        </defs>

        <rect width="420" height="280" fill="url(#skyMint)" />
        <rect width="420" height="280" fill="url(#sunGlow)" />

        {/* Soft city skyline */}
        <g opacity="0.28" fill="#1D7A4D">
          <rect x="28" y="138" width="22" height="84" rx="2" />
          <rect x="56" y="114" width="26" height="108" rx="2" />
          <rect x="88" y="148" width="20" height="74" rx="2" />
          <rect x="114" y="124" width="28" height="98" rx="2" />
          <rect x="306" y="130" width="24" height="92" rx="2" />
          <rect x="336" y="106" width="28" height="116" rx="2" />
          <rect x="370" y="142" width="22" height="80" rx="2" />
        </g>

        {/* Rolling green meadow */}
        <path d="M0 220C82 194 176 205 268 224C334 238 380 226 420 212V280H0V220Z" fill="url(#hills)" opacity="0.72" />
        <path d="M0 245C110 220 230 236 420 256V280H0V245Z" fill="#2E8B57" opacity="0.22" />

        {/* Infinity sustainability loop */}
        <path
          d="M174 88C154 70 132 76 132 95C132 114 155 122 178 106L238 66C262 50 296 58 296 84C296 110 264 118 240 100L174 88Z"
          stroke="url(#infinityLoop)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity="0.92"
        />

        {/* Sprouting botanical leaves */}
        <path d="M276 62C282 36 306 24 324 28C320 48 302 64 276 62Z" fill="#1D7A4D" />
        <path d="M279 60C293 48 305 39 318 33" stroke="#D1FAE5" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M126 116C112 104 94 104 82 112C94 126 112 128 126 116Z" fill="#22A064" opacity="0.85" />

        {/* Serving Cloche */}
        <ellipse cx="228" cy="196" rx="88" ry="15" fill="#14533C" opacity="0.22" />
        <circle cx="228" cy="122" r="7" fill="#D9B15F" stroke="#FFF7DB" strokeWidth="2" />
        <path
          d="M158 186C158 148 189 124 228 124C267 124 298 148 298 186H158Z"
          fill="url(#clocheMetal)"
        />
        {/* Highlight curve on cloche */}
        <path
          d="M179 175C184 150 202 135 224 133"
          stroke="#FFFBEB"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.72"
        />
        {/* Platter rim */}
        <ellipse cx="228" cy="188" rx="84" ry="12" fill="#3B2E16" />
        <ellipse cx="228" cy="186" rx="80" ry="9" fill="#E8C677" />
        <ellipse cx="228" cy="186" rx="69" ry="5.5" fill="#B58E43" />

        {/* Stylized caring hand silhouette supporting platter */}
        <path
          d="M214 202C228 197 248 197 272 204L365 244L345 276L242 222C225 215 206 213 196 207C192 204 201 200 214 202Z"
          fill="#E2B48D"
        />
        <path d="M332 226L420 258V280H328L312 246L332 226Z" fill="#163029" />
        <path d="M312 246L334 222L344 227L323 252L312 246Z" fill="#F8FAFC" />

        {/* Subtle foreground sprout */}
        <path d="M362 246C364 234 374 226 385 226C382 238 374 246 362 246Z" fill="#15803D" />
        <path d="M361 246C355 236 346 232 338 234C342 244 350 248 361 246Z" fill="#22A064" />
      </svg>
    </div>
  );
}

export function GreenerTomorrowCard({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl text-white select-none ${
        compact ? 'p-4 min-h-[146px]' : 'p-6 min-h-[210px]'
      } flex flex-col justify-between`}
      style={{
        background: compact
          ? 'linear-gradient(150deg, #165B3F 0%, #1F7A52 58%, #58A878 100%)'
          : 'linear-gradient(155deg, #0D2E28 0%, #13463A 55%, #1E6D4E 100%)',
      }}
    >
      {/* Subtle botanical & globe vector backdrop */}
      <svg
        viewBox="0 0 280 200"
        fill="none"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        aria-hidden="true"
      >
        {!compact && (
          <>
            {/* Glowing Infinity Mark */}
            <path
              d="M116 38C105 28 92 31 92 42C92 53 105 57 117 48L154 27C167 19 184 24 184 38C184 52 168 57 154 47L116 38Z"
              stroke="#A7F3D0"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.8"
            />
            {/* Horizon Earth Arc */}
            <ellipse cx="140" cy="204" rx="148" ry="62" fill="#1C7C54" opacity="0.55" />
            <ellipse cx="140" cy="206" rx="134" ry="50" fill="#34D399" opacity="0.22" />
            <circle cx="194" cy="144" r="34" fill="#FEF3C7" opacity="0.2" />
            {/* Sprout */}
            <path d="M188 158V130" stroke="#D1FAE5" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M188 136C192 122 206 116 216 119C212 132 200 139 188 136Z" fill="#6EE7B7" />
            <path d="M188 140C181 128 168 124 159 128C164 139 175 144 188 140Z" fill="#34D399" />
          </>
        )}
        {compact && (
          <>
            <circle cx="220" cy="170" r="70" fill="#A7F3D0" opacity="0.16" />
            <path d="M140 165V118" stroke="#D1FAE5" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M140 132C146 114 166 106 178 110C172 126 156 135 140 132Z" fill="#86EFAC" />
            <path d="M140 136C132 120 114 114 102 120C108 134 124 140 140 136Z" fill="#4ADE80" />
          </>
        )}
      </svg>

      <div className={`relative z-10 ${compact ? 'text-center pt-1' : 'text-center mt-10'}`}>
        <p className={`font-display font-semibold tracking-tight leading-snug ${compact ? 'text-sm' : 'text-lg'}`}>
          Together for
          <br />a Greener Tomorrow
        </p>
        {!compact && (
          <p className="text-xs text-emerald-100/85 mt-2">
            Serving What&apos;s Needed. Saving What&apos;s Wasted.
          </p>
        )}
      </div>
    </div>
  );
}

const DISH_PALETTES: Record<
  DishVisualTheme,
  { bg: string; accent: string; plate: string; garnish: string; label: string }
> = {
  biryani: { bg: '#FFF7ED', accent: '#D97706', plate: '#FEF3C7', garnish: '#15803D', label: 'Aromatic Dum' },
  thali: { bg: '#ECFDF5', accent: '#15803D', plate: '#D1FAE5', garnish: '#D97706', label: 'Balanced Thali' },
  bakery: { bg: '#FEF9EE', accent: '#B45309', plate: '#FDE68A', garnish: '#78350F', label: 'Artisan Bake' },
  bowl: { bg: '#F0FDF4', accent: '#047857', plate: '#DCFCE7', garnish: '#EA580C', label: 'Harvest Bowl' },
  curry: { bg: '#FFFBEB', accent: '#C2410C', plate: '#FED7AA', garnish: '#15803D', label: 'Coastal Spice' },
  wrap: { bg: '#F7FEE7', accent: '#4D7C0F', plate: '#ECFCCB', garnish: '#B45309', label: 'Fresh Wrap' },
  salad: { bg: '#ECFDF5', accent: '#059669', plate: '#D1FAE5', garnish: '#E11D48', label: 'Garden Fresh' },
  box: { bg: '#EEF8F2', accent: '#1D7A4D', plate: '#D1FAE5', garnish: '#D97706', label: 'Mystery Box' },
};

export function DishArtwork({
  theme,
  title,
  compact = false,
}: {
  theme: DishVisualTheme;
  title: string;
  compact?: boolean;
}) {
  const palette = DISH_PALETTES[theme] || DISH_PALETTES.box;

  return (
    <div
      className={`relative w-full ${compact ? 'h-16 w-16 rounded-xl' : 'h-36 rounded-xl'} overflow-hidden flex items-center justify-center shrink-0`}
      style={{ backgroundColor: palette.bg }}
      role="img"
      aria-label={title}
    >
      <svg viewBox="0 0 240 140" className="w-full h-full" fill="none">
        <circle cx="205" cy="24" r="46" fill={palette.plate} opacity="0.65" />
        <circle cx="32" cy="124" r="38" fill={palette.plate} opacity="0.5" />
        {theme === 'box' ? (
          <g>
            <rect x="78" y="42" width="84" height="62" rx="10" fill={palette.accent} />
            <path d="M72 48L120 26L168 48L120 68L72 48Z" fill="#22A064" />
            <rect x="114" y="46" width="12" height="58" fill="#FEF3C7" opacity="0.9" />
            <circle cx="120" cy="44" r="8" fill="#F59E0B" />
          </g>
        ) : (
          <g>
            <circle cx="120" cy="72" r="46" fill="#FFFFFF" stroke={palette.plate} strokeWidth="6" />
            <circle cx="120" cy="72" r="35" fill={palette.plate} />
            <circle cx="108" cy="64" r="11" fill={palette.accent} opacity="0.85" />
            <circle cx="133" cy="66" r="9" fill={palette.garnish} opacity="0.8" />
            <circle cx="118" cy="83" r="10" fill={palette.accent} opacity="0.68" />
            <circle cx="134" cy="82" r="6" fill="#FFFFFF" opacity="0.9" />
            <path d="M114 55C120 49 128 50 132 54" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
      </svg>
      {!compact && (
        <span className="absolute bottom-2.5 left-3 text-[11px] font-medium text-slate-700 bg-white/90 px-2 py-0.5 rounded-md">
          {palette.label}
        </span>
      )}
    </div>
  );
}
