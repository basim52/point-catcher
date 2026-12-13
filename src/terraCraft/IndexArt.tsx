import React from 'react';
import {
  TERRA_FOOD_MAP,
  TERRA_ITEM_MAP,
  TERRA_MONSTER_MAP,
  TERRA_WEAPON_MAP,
  type PlaceableKind,
  type TerraFoodId,
  type TerraItemId,
  type TerraMonsterId,
  type TerraWeaponId,
} from './types';

/** Crisp custom SVG illustration for every one of the 24 TerraCraft Index items */
export const TerraItemIconSvg: React.FC<{
  itemId: TerraItemId;
  size?: number;
  locked?: boolean;
}> = ({ itemId, size = 40, locked = false }) => {
  const item = TERRA_ITEM_MAP[itemId];
  const primary = locked ? '#334155' : item.color;
  const accent = locked ? '#475569' : item.accent;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`tg-${itemId}-${locked ? 'l' : 'u'}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={accent} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
      </defs>

      {item.category === 'flora' && (
        <>
          {itemId === 'oak_wood' ? (
            <>
              <rect x="12" y="20" width="40" height="24" rx="7" fill={primary} stroke={accent} strokeWidth="2.5" />
              <ellipse cx="18" cy="32" rx="6" ry="12" fill={accent} />
              <circle cx="18" cy="32" r="3" fill={primary} />
              <line x1="28" y1="26" x2="46" y2="26" stroke={accent} strokeWidth="2" strokeLinecap="round" />
              <line x1="30" y1="36" x2="44" y2="36" stroke={accent} strokeWidth="2" strokeLinecap="round" />
            </>
          ) : itemId === 'forest_berry' ? (
            <>
              <path d="M22 18 Q32 8 42 18" fill="none" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
              <circle cx="24" cy="34" r="10" fill={primary} stroke={accent} strokeWidth="2" />
              <circle cx="40" cy="34" r="10" fill={primary} stroke={accent} strokeWidth="2" />
              <circle cx="32" cy="44" r="10" fill={primary} stroke={accent} strokeWidth="2" />
              <circle cx="29" cy="41" r="2.5" fill="#ffffff" opacity="0.7" />
            </>
          ) : itemId === 'glow_shroom' ? (
            <>
              <rect x="26" y="34" width="12" height="18" rx="4" fill="#cbd5e1" />
              <path d="M12 36 C12 16 52 16 52 36 Z" fill={`url(#tg-${itemId}-${locked ? 'l' : 'u'})`} />
              <circle cx="24" cy="27" r="3.5" fill="#ffffff" opacity="0.8" />
              <circle cx="39" cy="25" r="4" fill="#ffffff" opacity="0.8" />
            </>
          ) : itemId === 'cactus_fiber' ? (
            <>
              <rect x="26" y="14" width="12" height="38" rx="6" fill={primary} stroke={accent} strokeWidth="2" />
              <path d="M26 30 H18 V20" fill="none" stroke={primary} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M38 34 H46 V24" fill="none" stroke={primary} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : itemId === 'golden_lotus' ? (
            <>
              <polygon points="32,10 42,32 32,50 22,32" fill={accent} stroke={primary} strokeWidth="2" />
              <polygon points="14,24 32,36 24,50 12,38" fill={primary} />
              <polygon points="50,24 32,36 40,50 52,38" fill={primary} />
              <circle cx="32" cy="34" r="5" fill="#ffffff" opacity="0.8" />
            </>
          ) : (
            /* pine_resin */
            <>
              <path d="M32 10 C44 26 48 38 48 44 A16 16 0 0 1 16 44 C16 38 20 26 32 10 Z" fill={`url(#tg-${itemId}-${locked ? 'l' : 'u'})`} />
              <circle cx="27" cy="39" r="4" fill="#ffffff" opacity="0.55" />
            </>
          )}
        </>
      )}

      {item.category === 'ore' && (
        <>
          <polygon
            points="16,46 10,28 24,14 44,16 54,32 46,48 26,52"
            fill={primary}
            stroke={accent}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="24,14 36,28 44,16" fill={accent} opacity="0.55" />
          <polygon points="22,34 30,28 36,38 26,42" fill={accent} />
          <polygon points="38,32 45,30 46,38 40,40" fill={accent} opacity="0.85" />
        </>
      )}

      {item.category === 'gem' && (
        <>
          <polygon
            points="32,8 50,26 42,54 22,54 14,26"
            fill={`url(#tg-${itemId}-${locked ? 'l' : 'u'})`}
            stroke="#ffffff"
            strokeOpacity={locked ? 0.15 : 0.65}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="32,8 42,26 32,54 22,26" fill="#ffffff" opacity={locked ? 0.08 : 0.28} />
          <line x1="14" y1="26" x2="50" y2="26" stroke="#ffffff" strokeOpacity={locked ? 0.12 : 0.45} strokeWidth="1.8" />
        </>
      )}

      {item.category === 'craft' &&
        (itemId === 'sky_beacon' ? (
          <>
            <polygon points="28,4 36,4 42,38 22,38" fill={accent} opacity={locked ? 0.2 : 0.65} />
            <polygon points="14,54 22,36 42,36 50,54" fill={primary} stroke={accent} strokeWidth="2.5" />
            <polygon points="32,22 40,34 32,44 24,34" fill={accent} />
          </>
        ) : (
          /* Pickaxe / Multi-tool */
          <>
            <line x1="18" y1="48" x2="42" y2="24" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
            <path
              d="M22 16 Q38 14 48 28 L42 34 Q35 24 20 24 Z"
              fill={`url(#tg-${itemId}-${locked ? 'l' : 'u'})`}
              stroke="#ffffff"
              strokeOpacity={locked ? 0.15 : 0.6}
              strokeWidth="1.8"
            />
          </>
        ))}

      {locked && (
        <text
          x="32"
          y="40"
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="24"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          ?
        </text>
      )}
    </svg>
  );
};

/** Custom SVG illustration for all 6 craftable TerraCraft Weapons */
export const TerraWeaponIconSvg: React.FC<{
  weaponId: TerraWeaponId;
  size?: number;
}> = ({ weaponId, size = 38 }) => {
  const w = TERRA_WEAPON_MAP[weaponId];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={`tw-${weaponId}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={w.accentColor} />
          <stop offset="100%" stopColor={w.bladeColor} />
        </linearGradient>
      </defs>
      {weaponId === 'stone_axe' ? (
        <>
          <line x1="16" y1="50" x2="44" y2="20" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          <path d="M26 14 C40 10 52 22 48 36 L34 26 Z" fill={`url(#tw-${weaponId})`} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.6" />
          <path d="M24 26 C18 32 18 40 24 44 L34 32 Z" fill={w.bladeColor} opacity="0.85" />
        </>
      ) : weaponId === 'copper_spear' || weaponId === 'gold_halberd' ? (
        <>
          <line x1="12" y1="52" x2="44" y2="20" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <polygon points="54,10 46,30 34,18" fill={`url(#tw-${weaponId})`} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.6" />
          {weaponId === 'gold_halberd' && (
            <path d="M36 22 Q24 14 26 30 L38 28 Z" fill={w.accentColor} />
          )}
        </>
      ) : (
        /* Swords: wood_sword, iron_blade, crystal_greatsword */
        <>
          <polygon
            points="52,12 46,28 28,46 18,36 36,18"
            fill={`url(#tw-${weaponId})`}
            stroke="#ffffff"
            strokeOpacity="0.55"
            strokeWidth="1.8"
          />
          <line x1="22" y1="30" x2="34" y2="42" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
          <line x1="12" y1="52" x2="24" y2="40" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          <circle cx="12" cy="52" r="4" fill={w.accentColor} />
        </>
      )}
    </svg>
  );
};

/** Custom SVG portraits for all 8 Dusk & Night Monsters in the Monster Index */
export const TerraMonsterIconSvg: React.FC<{
  monsterId: TerraMonsterId;
  size?: number;
  locked?: boolean;
}> = ({ monsterId, size = 44, locked = false }) => {
  const m = TERRA_MONSTER_MAP[monsterId];
  const body = locked ? '#1e293b' : m.primaryColor;
  const accent = locked ? '#334155' : m.accentColor;
  const eye = locked ? '#475569' : m.eyeColor;

  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
      {monsterId === 'thorn_stalker' && (
        <>
          <polygon points="32,8 22,22 42,22" fill={accent} />
          <polygon points="16,22 48,22 52,52 12,52" fill={body} stroke={accent} strokeWidth="2" />
          <polygon points="10,32 18,28 16,38" fill={accent} />
          <polygon points="54,32 46,28 48,38" fill={accent} />
          <circle cx="25" cy="34" r="3.5" fill={eye} />
          <circle cx="39" cy="34" r="3.5" fill={eye} />
        </>
      )}
      {monsterId === 'dusk_wolf' && (
        <>
          <polygon points="16,12 24,26 12,26" fill={body} stroke={accent} strokeWidth="2" />
          <polygon points="48,12 52,26 40,26" fill={body} stroke={accent} strokeWidth="2" />
          <polygon points="14,24 50,24 44,50 32,56 20,50" fill={body} stroke={accent} strokeWidth="2" />
          <polygon points="24,42 40,42 32,52" fill={accent} opacity="0.8" />
          <polygon points="22,32 28,34 23,37" fill={eye} />
          <polygon points="42,32 36,34 41,37" fill={eye} />
        </>
      )}
      {monsterId === 'granite_golem' && (
        <>
          <polygon points="14,16 50,16 56,34 48,54 16,54 8,34" fill={body} stroke={accent} strokeWidth="2.5" />
          <polygon points="20,20 34,26 26,34" fill={accent} opacity="0.65" />
          <rect x="20" y="30" width="8" height="5" rx="1.5" fill={eye} />
          <rect x="36" y="30" width="8" height="5" rx="1.5" fill={eye} />
        </>
      )}
      {monsterId === 'quartz_wyvern' && (
        <>
          <polygon points="4,22 24,28 18,44" fill={accent} />
          <polygon points="60,22 40,28 46,44" fill={accent} />
          <polygon points="32,12 44,32 32,52 20,32" fill={body} stroke={accent} strokeWidth="2" />
          <circle cx="27" cy="28" r="3" fill={eye} />
          <circle cx="37" cy="28" r="3" fill={eye} />
        </>
      )}
      {monsterId === 'amber_scorpion' && (
        <>
          <path d="M32 14 C48 12 52 24 44 32" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <polygon points="32,8 37,16 27,16" fill={eye} />
          <ellipse cx="32" cy="40" rx="16" ry="12" fill={body} stroke={accent} strokeWidth="2.5" />
          <circle cx="26" cy="38" r="2.8" fill={eye} />
          <circle cx="38" cy="38" r="2.8" fill={eye} />
        </>
      )}
      {monsterId === 'sunfire_scarab' && (
        <>
          <polygon points="32,6 38,20 26,20" fill={accent} />
          <polygon points="16,22 48,22 52,44 32,56 12,44" fill={body} stroke={accent} strokeWidth="2.5" />
          <line x1="32" y1="22" x2="32" y2="54" stroke={accent} strokeWidth="2.5" />
          <circle cx="24" cy="32" r="3.5" fill={eye} />
          <circle cx="40" cy="32" r="3.5" fill={eye} />
        </>
      )}
      {monsterId === 'amethyst_wraith' && (
        <>
          <path d="M16 54 L20 20 C22 10 42 10 44 20 L48 54 L40 46 L32 54 L24 46 Z" fill={body} stroke={accent} strokeWidth="2.5" />
          <polygon points="32,6 38,16 26,16" fill={accent} />
          <circle cx="26" cy="28" r="3.5" fill={eye} />
          <circle cx="38" cy="28" r="3.5" fill={eye} />
        </>
      )}
      {monsterId === 'obsidian_drake' && (
        <>
          <polygon points="4,16 22,26 14,44" fill={accent} />
          <polygon points="60,16 42,26 50,44" fill={accent} />
          <polygon points="20,10 26,24 14,22" fill={accent} />
          <polygon points="44,10 50,22 38,24" fill={accent} />
          <polygon points="18,22 46,22 50,42 32,56 14,42" fill={body} stroke={accent} strokeWidth="2.5" />
          <polygon points="22,32 29,35 23,38" fill={eye} />
          <polygon points="42,32 35,35 41,38" fill={eye} />
        </>
      )}
      {locked && (
        <text
          x="32"
          y="41"
          textAnchor="middle"
          fill="#94a3b8"
          fontSize="24"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          ?
        </text>
      )}
    </svg>
  );
};

/** Custom SVG icons for House and Bed builds in the Workshop */
export const TerraStructureIconSvg: React.FC<{
  kind: PlaceableKind;
  size?: number;
}> = ({ kind, size = 38 }) => {
  if (kind === 'house') {
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
        <polygon points="8,30 32,10 56,30" fill="#ea580c" stroke="#fed7aa" strokeWidth="2" />
        <rect x="14" y="30" width="36" height="24" rx="2" fill="#92400e" stroke="#fde68a" strokeWidth="2" />
        <rect x="26" y="38" width="12" height="16" rx="1.5" fill="#451a03" />
        <rect x="18" y="35" width="6" height="6" rx="1" fill="#fde047" />
        <rect x="40" y="35" width="6" height="6" rx="1" fill="#fde047" />
      </svg>
    );
  }
  if (kind === 'bed') {
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
        <rect x="10" y="20" width="6" height="30" rx="2" fill="#78350f" />
        <rect x="48" y="28" width="6" height="22" rx="2" fill="#78350f" />
        <rect x="14" y="32" width="36" height="12" rx="3" fill="#e11d48" stroke="#fda4af" strokeWidth="2" />
        <rect x="16" y="26" width="12" height="8" rx="3" fill="#f8fafc" />
        <rect x="10" y="42" width="44" height="5" rx="1.5" fill="#92400e" />
      </svg>
    );
  }
  if (kind === 'campfire') {
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
        <path d="M32 10 C42 22 46 32 42 42 C38 48 26 48 22 42 C18 32 22 22 32 10 Z" fill="#f97316" />
        <path d="M32 22 C37 30 38 36 35 42 C32 45 29 44 28 40 C26 35 28 29 32 22 Z" fill="#fef08a" />
        <line x1="14" y1="48" x2="50" y2="44" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
        <line x1="14" y1="44" x2="50" y2="48" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }
  return <TerraItemIconSvg itemId={kind === 'lantern' ? 'glow_shroom' : kind === 'totem' ? 'emerald_gem' : 'sky_beacon'} size={size} />;
};

/** Custom SVG illustrations for all 6 Merchant Trade Foods */
export const TerraFoodIconSvg: React.FC<{
  foodId: TerraFoodId;
  size?: number;
}> = ({ foodId, size = 38 }) => {
  const f = TERRA_FOOD_MAP[foodId];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0" aria-hidden="true">
      {foodId === 'flatbread' && (
        <>
          <ellipse cx="32" cy="34" rx="22" ry="15" fill={f.color} stroke={f.accent} strokeWidth="2.5" />
          <ellipse cx="32" cy="31" rx="16" ry="9" fill={f.accent} opacity="0.6" />
          <circle cx="24" cy="31" r="2.2" fill="#78350f" />
          <circle cx="35" cy="28" r="2.5" fill="#78350f" />
          <circle cx="40" cy="35" r="2" fill="#78350f" />
        </>
      )}
      {foodId === 'berry_juice' && (
        <>
          <polygon points="20,18 44,18 40,54 24,54" fill={f.color} stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2" />
          <ellipse cx="32" cy="18" rx="12" ry="3.5" fill={f.accent} />
          <line x1="36" y1="8" x2="32" y2="28" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="29" cy="36" r="3" fill="#ffffff" opacity="0.5" />
        </>
      )}
      {foodId === 'grilled_fish' && (
        <>
          <polygon points="48,32 58,20 58,44" fill={f.color} />
          <ellipse cx="30" cy="32" rx="20" ry="12" fill={f.color} stroke={f.accent} strokeWidth="2.5" />
          <line x1="22" y1="23" x2="26" y2="41" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="32" y1="22" x2="36" y2="42" stroke="#fde68a" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="17" cy="29" r="2.5" fill="#ffffff" />
        </>
      )}
      {foodId === 'honey_pie' && (
        <>
          <path d="M12 36 H52 L46 50 H18 Z" fill="#b45309" stroke="#fde68a" strokeWidth="2" />
          <path d="M10 36 C14 20 50 20 54 36 Z" fill={f.color} stroke={f.accent} strokeWidth="2.5" />
          <circle cx="32" cy="26" r="5" fill={f.accent} />
        </>
      )}
      {foodId === 'royal_feast' && (
        <>
          <ellipse cx="32" cy="44" rx="24" ry="9" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="2" />
          <ellipse cx="30" cy="34" rx="16" ry="11" fill={f.color} stroke={f.accent} strokeWidth="2" />
          <rect x="42" y="29" width="12" height="5" rx="2.5" fill="#f8fafc" />
          <circle cx="25" cy="30" r="3" fill="#fde047" />
        </>
      )}
      {foodId === 'star_elixir' && (
        <>
          <rect x="26" y="10" width="12" height="8" rx="2" fill="#f59e0b" />
          <circle cx="32" cy="37" r="17" fill={f.color} stroke={f.accent} strokeWidth="2.5" />
          <polygon points="32,24 35,34 44,37 35,40 32,50 29,40 20,37 29,34" fill={f.accent} />
        </>
      )}
    </svg>
  );
};

/** 2:1 Showcase Preview Artwork for the Games Hub card */
export const TerraCraftPreviewArt: React.FC = () => (
  <svg viewBox="0 0 320 160" className="w-full h-full block" aria-hidden="true">
    <defs>
      <linearGradient id="tc-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0f2b52" />
        <stop offset="55%" stopColor="#1e6091" />
        <stop offset="100%" stopColor="#38bdf8" />
      </linearGradient>
      <linearGradient id="tc-beam" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.8" />
        <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
      </linearGradient>
    </defs>

    <rect width="320" height="160" fill="url(#tc-sky)" />

    {/* Distant sun & soft clouds */}
    <circle cx="258" cy="36" r="18" fill="#fef08a" opacity="0.92" />
    <ellipse cx="78" cy="34" rx="28" ry="9" fill="#ffffff" opacity="0.22" />
    <ellipse cx="185" cy="26" rx="22" ry="7" fill="#ffffff" opacity="0.18" />

    {/* Sky Beacon Light Pillar */}
    <polygon points="154,102 166,102 174,0 146,0" fill="url(#tc-beam)" />

    {/* Stylized Floating Faceted Island */}
    <polygon points="36,112 104,92 216,92 284,112 246,136 160,152 74,136" fill="#475569" />
    <polygon points="36,112 104,92 160,116 74,136" fill="#334155" />
    <polygon points="284,112 216,92 160,116 246,136" fill="#1e293b" />

    {/* 4 Biome Tops: Green Forest (left), Ore Ridge (center-back), Amber Dunes (right), Crystals (front-right) */}
    <polygon points="36,112 104,92 162,108 98,124" fill="#22c55e" />
    <polygon points="104,92 216,92 162,108" fill="#64748b" />
    <polygon points="216,92 284,112 222,124 162,108" fill="#f59e0b" />
    <polygon points="98,124 162,108 222,124 160,136" fill="#4c1d95" />

    {/* Low-Poly Pine Trees (Left) */}
    <rect x="66" y="88" width="6" height="14" fill="#78350f" />
    <polygon points="69,56 54,88 84,88" fill="#15803d" />
    <polygon points="69,44 58,70 80,70" fill="#22c55e" />

    <rect x="94" y="82" width="5" height="12" fill="#78350f" />
    <polygon points="96,56 84,82 108,82" fill="#16a34a" />

    {/* Glowing Crystals & Gold Ore (Center/Right) */}
    <polygon points="160,82 169,104 151,104" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
    <polygon points="186,116 196,92 204,116" fill="#c084fc" stroke="#f5d0fe" strokeWidth="1.2" />
    <polygon points="175,120 183,102 190,120" fill="#a855f7" />

    {/* Desert Cactus & Amber (Far Right) */}
    <rect x="242" y="84" width="7" height="20" rx="3" fill="#15803d" />
    <polygon points="228,108 236,96 244,108" fill="#facc15" />

    {/* Explorer Silhouette + Crystal Pickaxe */}
    <circle cx="132" cy="96" r="6" fill="#fde68a" />
    <rect x="125" y="87" width="14" height="5" rx="2" fill="#ea580c" />
    <rect x="127" y="102" width="10" height="12" rx="3" fill="#0ea5e9" />
    <line x1="137" y1="106" x2="149" y2="95" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M144 91 Q152 91 154 99" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
