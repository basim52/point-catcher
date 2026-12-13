export type TerraBiomeId = 'forest' | 'highlands' | 'dunes' | 'sanctuary';

export type TerraCategory = 'flora' | 'ore' | 'gem' | 'craft';

export type TerraRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type TerraItemId =
  // 6 Flora
  | 'oak_wood'
  | 'pine_resin'
  | 'forest_berry'
  | 'cactus_fiber'
  | 'glow_shroom'
  | 'golden_lotus'
  // 6 Ores
  | 'river_stone'
  | 'coal_chunk'
  | 'raw_copper'
  | 'iron_ore'
  | 'pure_gold'
  | 'obsidian_core'
  // 6 Gems & Relics
  | 'amber_shard'
  | 'sky_quartz'
  | 'amethyst_crystal'
  | 'emerald_gem'
  | 'magma_ruby'
  | 'starlight_prism'
  // 6 Crafted & Tools
  | 'stone_pick'
  | 'copper_tool'
  | 'iron_tool'
  | 'gold_tool'
  | 'crystal_tool'
  | 'sky_beacon';

export interface TerraItemSpec {
  id: TerraItemId;
  category: TerraCategory;
  rarity: TerraRarity;
  biome: TerraBiomeId | 'workshop';
  minToolTier: number; // 0 = wooden starter, 1 = stone, 2 = copper, 3 = iron, 4 = gold, 5 = crystal
  color: string;
  accent: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  xpValue: number;
}

export interface TerraToolTierSpec {
  tier: number;
  itemId?: TerraItemId;
  nameAr: string;
  nameEn: string;
  power: number; // damage per hit
  headColor: string;
  glowColor?: string;
}

export type TimePhase = 'morning' | 'sunset' | 'night';

export type PlaceableKind = 'campfire' | 'lantern' | 'totem' | 'beacon' | 'house' | 'bed';

export type TerraWeaponId =
  | 'wood_sword'
  | 'stone_axe'
  | 'copper_spear'
  | 'iron_blade'
  | 'gold_halberd'
  | 'crystal_greatsword';

export interface TerraWeaponSpec {
  id: TerraWeaponId;
  tier: number;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  damage: number;
  range: number;
  cooldown: number;
  bladeColor: string;
  accentColor: string;
  glowColor?: string;
  cost: Partial<Record<TerraItemId, number>>;
}

export type TerraMonsterId =
  | 'thorn_stalker'
  | 'dusk_wolf'
  | 'granite_golem'
  | 'quartz_wyvern'
  | 'amber_scorpion'
  | 'sunfire_scarab'
  | 'amethyst_wraith'
  | 'obsidian_drake';

export interface TerraMonsterSpec {
  id: TerraMonsterId;
  biome: TerraBiomeId;
  rarity: TerraRarity;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  maxHp: number;
  damage: number;
  speed: number;
  xpValue: number;
  drops: TerraItemId[];
  primaryColor: string;
  accentColor: string;
  eyeColor: string;
}

export interface TerraRecipe {
  id: string;
  resultId: TerraItemId;
  unlocksToolTier?: number;
  placeableKind?: PlaceableKind;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  cost: Partial<Record<TerraItemId, number>>;
}

export interface PlacedStructure {
  id: string;
  kind: PlaceableKind;
  x: number;
  z: number;
  rotY: number;
}

export type TerraWorldId = 'wild' | 'merchant';

export type TerraFoodId =
  | 'flatbread'
  | 'berry_juice'
  | 'grilled_fish'
  | 'honey_pie'
  | 'royal_feast'
  | 'star_elixir';

export interface TerraFoodSpec {
  id: TerraFoodId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  hungerRestore: number;
  energyRestore: number;
  hpRestore: number;
  color: string;
  accent: string;
  cost: Partial<Record<TerraItemId, number>>;
}

export interface TerraCraftSave {
  version: 1;
  inventory: Partial<Record<TerraItemId, number>>;
  foodInventory: Partial<Record<TerraFoodId, number>>;
  totalCollected: Partial<Record<TerraItemId, number>>;
  discovered: TerraItemId[];
  toolTier: number;
  weaponId: TerraWeaponId | null;
  unlockedWeapons: TerraWeaponId[];
  discoveredMonsters: TerraMonsterId[];
  monstersDefeated: Partial<Record<TerraMonsterId, number>>;
  dayCount: number;
  timeOfDay: number; // 0..24 hours (06:00-17:59 morning/day, 18:00-20:59 sunset/maghrib, 21:00-05:59 night)
  hunger: number; // 0..100
  energy: number; // 0..100
  xp: number;
  harvestCount: number;
  structures: PlacedStructure[];
}

export interface TerraCraftHubStats {
  discoveredCount: number;
  totalIndexCount: number;
  discoveredMonstersCount: number;
  totalMonstersCount: number;
  toolTier: number;
  harvestCount: number;
}

export function getTimePhase(hour: number): TimePhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 18) return 'morning';
  if (h >= 18 && h < 21) return 'sunset';
  return 'night';
}

export function formatGameClock(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const TERRA_STORAGE_KEY = 'point_catcher_terracraft_3d_v1';

export const TERRA_BIOMES: Record<
  TerraBiomeId,
  { nameAr: string; nameEn: string; accent: string; groundHex: string }
> = {
  forest: {
    nameAr: 'الغابة الخضراء',
    nameEn: 'Emerald Forest',
    accent: '#22c55e',
    groundHex: '#2f7a44',
  },
  highlands: {
    nameAr: 'جبال المعادن',
    nameEn: 'Ore Highlands',
    accent: '#94a3b8',
    groundHex: '#596574',
  },
  dunes: {
    nameAr: 'صحراء الكهرمان',
    nameEn: 'Amber Dunes',
    accent: '#f59e0b',
    groundHex: '#c89b52',
  },
  sanctuary: {
    nameAr: 'كهف البلورات',
    nameEn: 'Crystal Sanctuary',
    accent: '#c084fc',
    groundHex: '#35264c',
  },
};

export const TERRA_TOOL_TIERS: TerraToolTierSpec[] = [
  {
    tier: 0,
    nameAr: 'فأس خشبي',
    nameEn: 'Wood Hatchet',
    power: 1,
    headColor: '#a16207',
  },
  {
    tier: 1,
    itemId: 'stone_pick',
    nameAr: 'معول حجري',
    nameEn: 'Stone Pick',
    power: 2,
    headColor: '#94a3b8',
  },
  {
    tier: 2,
    itemId: 'copper_tool',
    nameAr: 'أداة نحاسية',
    nameEn: 'Copper Multi-Tool',
    power: 3,
    headColor: '#ea580c',
  },
  {
    tier: 3,
    itemId: 'iron_tool',
    nameAr: 'معول حديدي',
    nameEn: 'Forged Iron Pick',
    power: 4,
    headColor: '#e2e8f0',
  },
  {
    tier: 4,
    itemId: 'gold_tool',
    nameAr: 'حاصد ذهبي',
    nameEn: 'Golden Harvester',
    power: 6,
    headColor: '#facc15',
    glowColor: '#fef08a',
  },
  {
    tier: 5,
    itemId: 'crystal_tool',
    nameAr: 'أداة البلورات الخارقة',
    nameEn: 'Crystal Omni-Tool',
    power: 10,
    headColor: '#38bdf8',
    glowColor: '#c084fc',
  },
];

export const TERRA_ITEMS: TerraItemSpec[] = [
  // ---- FLORA (6) ----
  {
    id: 'oak_wood',
    category: 'flora',
    rarity: 'common',
    biome: 'forest',
    minToolTier: 0,
    color: '#92400e',
    accent: '#d97706',
    nameAr: 'خشب البلوط',
    nameEn: 'Oak Timber',
    descAr: 'خشب متين من أشجار الغابة الخضراء، أساسي لكل الأدوات والمنشآت.',
    descEn: 'Sturdy timber harvested from Emerald Forest trees for tools and structures.',
    xpValue: 10,
  },
  {
    id: 'pine_resin',
    category: 'flora',
    rarity: 'uncommon',
    biome: 'forest',
    minToolTier: 0,
    color: '#d97706',
    accent: '#fde047',
    nameAr: 'راتنج الصنوبر',
    nameEn: 'Pine Resin',
    descAr: 'عصارة ذهبية عطرة تتجمع على جذوع الصنوبر العالية.',
    descEn: 'Golden sap gathered from tall evergreen pines in the forest.',
    xpValue: 16,
  },
  {
    id: 'forest_berry',
    category: 'flora',
    rarity: 'common',
    biome: 'forest',
    minToolTier: 0,
    color: '#e11d48',
    accent: '#fda4af',
    nameAr: 'توت الغابة',
    nameEn: 'Forest Berries',
    descAr: 'ثمار برية حلوة تنمو على شجيرات الغابة وتمنح طاقة للحرفيين.',
    descEn: 'Bright wild berries growing on mossy bushes across the forest.',
    xpValue: 12,
  },
  {
    id: 'cactus_fiber',
    category: 'flora',
    rarity: 'uncommon',
    biome: 'dunes',
    minToolTier: 1,
    color: '#16a34a',
    accent: '#86efac',
    nameAr: 'ألياف الصبار',
    nameEn: 'Cactus Fiber',
    descAr: 'ألياف صحراوية قوية تُستخدم لربط مقابض الأدوات المتطورة.',
    descEn: 'Tough desert fibers prized for binding upgraded tool hafts.',
    xpValue: 18,
  },
  {
    id: 'glow_shroom',
    category: 'flora',
    rarity: 'rare',
    biome: 'sanctuary',
    minToolTier: 2,
    color: '#06b6d4',
    accent: '#a5f3fc',
    nameAr: 'فطر مضيء',
    nameEn: 'Glow Mushroom',
    descAr: 'فطر متوهج ينمو قرب بلورات الكهف ويُضيء الفوانيس الليلية.',
    descEn: 'Bioluminescent fungi thriving near crystal caves.',
    xpValue: 26,
  },
  {
    id: 'golden_lotus',
    category: 'flora',
    rarity: 'epic',
    biome: 'forest',
    minToolTier: 3,
    color: '#eab308',
    accent: '#fef08a',
    nameAr: 'لوتس ذهبي',
    nameEn: 'Golden Lotus',
    descAr: 'زهرة نادرة تتفتح في قلب الغابة وتلمع كأشعة الشمس.',
    descEn: 'A rare sun-kissed blossom hidden in the lush heart of the forest.',
    xpValue: 40,
  },

  // ---- ORES (6) ----
  {
    id: 'river_stone',
    category: 'ore',
    rarity: 'common',
    biome: 'forest',
    minToolTier: 0,
    color: '#64748b',
    accent: '#cbd5e1',
    nameAr: 'حجر النهر',
    nameEn: 'River Stone',
    descAr: 'صخور صلبة متوفرة على أطراف الغابة والجبال لصنع المعول الحجري.',
    descEn: 'Dense rounded stone found along clearings and rocky ridges.',
    xpValue: 12,
  },
  {
    id: 'coal_chunk',
    category: 'ore',
    rarity: 'common',
    biome: 'highlands',
    minToolTier: 1,
    color: '#1e293b',
    accent: '#475569',
    nameAr: 'فحم خام',
    nameEn: 'Coal Chunk',
    descAr: 'وقود أساسي لصهر النحاس والحديد وإشعال مخيمات الجزيرة.',
    descEn: 'Rich mineral fuel used to smelt metals and light campfires.',
    xpValue: 16,
  },
  {
    id: 'raw_copper',
    category: 'ore',
    rarity: 'uncommon',
    biome: 'highlands',
    minToolTier: 1,
    color: '#ea580c',
    accent: '#fdba74',
    nameAr: 'نحاس خام',
    nameEn: 'Raw Copper',
    descAr: 'عروق نحاسية دافئة اللمعان تفتح لك الجيل الثاني من الأدوات.',
    descEn: 'Warm metallic ore veins unlocking copper-grade tools.',
    xpValue: 22,
  },
  {
    id: 'iron_ore',
    category: 'ore',
    rarity: 'rare',
    biome: 'highlands',
    minToolTier: 2,
    color: '#94a3b8',
    accent: '#f1f5f9',
    nameAr: 'خام الحديد',
    nameEn: 'Iron Ore',
    descAr: 'معدن قوي من أعالي جبال المعادن يتيح كسر الأحجار الكريمة.',
    descEn: 'Tough mountain ore required to forge iron harvesting gear.',
    xpValue: 30,
  },
  {
    id: 'pure_gold',
    category: 'ore',
    rarity: 'epic',
    biome: 'dunes',
    minToolTier: 3,
    color: '#facc15',
    accent: '#fef9c3',
    nameAr: 'ذهب نقي',
    nameEn: 'Pure Gold',
    descAr: 'شذرات ذهب صافية مدفونة بين صخور صحراء الكهرمان.',
    descEn: 'Pure gleaming gold nuggets embedded in sandstone ridges.',
    xpValue: 45,
  },
  {
    id: 'obsidian_core',
    category: 'ore',
    rarity: 'legendary',
    biome: 'sanctuary',
    minToolTier: 4,
    color: '#312e81',
    accent: '#a855f7',
    nameAr: 'قلب الأوبسيديان',
    nameEn: 'Obsidian Core',
    descAr: 'حجر بركاني أسود فائق الصلابة لا ينكسر إلا بالحاصد الذهبي أو أعلى.',
    descEn: 'Volcanic glass of extreme density; requires Golden Harvester or higher.',
    xpValue: 65,
  },

  // ---- GEMS & RELICS (6) ----
  {
    id: 'amber_shard',
    category: 'gem',
    rarity: 'uncommon',
    biome: 'dunes',
    minToolTier: 1,
    color: '#f59e0b',
    accent: '#fde68a',
    nameAr: 'كهرمان الصحراء',
    nameEn: 'Desert Amber',
    descAr: 'قطعة كهرمان شفافة تحفظ وهج الشمس داخل رمال الصحراء.',
    descEn: 'Translucent fossilized resin glowing like trapped sunlight.',
    xpValue: 24,
  },
  {
    id: 'sky_quartz',
    category: 'gem',
    rarity: 'rare',
    biome: 'highlands',
    minToolTier: 2,
    color: '#38bdf8',
    accent: '#e0f2fe',
    nameAr: 'كوارتز السماء',
    nameEn: 'Sky Quartz',
    descAr: 'بلورات زرقاء نقية تتلألأ على قمم جبال المعادن.',
    descEn: 'Pure sky-blue quartz spires glistening atop rocky peaks.',
    xpValue: 32,
  },
  {
    id: 'amethyst_crystal',
    category: 'gem',
    rarity: 'rare',
    biome: 'sanctuary',
    minToolTier: 2,
    color: '#a855f7',
    accent: '#e9d5ff',
    nameAr: 'بلورة الجمشت',
    nameEn: 'Amethyst Crystal',
    descAr: 'بلورة بنفسجية تصدر رنيناً موسيقياً ناعماً عند طرقها.',
    descEn: 'Violet crystal clusters that chime softly when struck.',
    xpValue: 38,
  },
  {
    id: 'emerald_gem',
    category: 'gem',
    rarity: 'epic',
    biome: 'forest',
    minToolTier: 3,
    color: '#10b981',
    accent: '#a7f3d0',
    nameAr: 'زمرد نادر',
    nameEn: 'Rare Emerald',
    descAr: 'جوهرة خضراء نادرة مختبئة وسط صخور الغابة القديمة.',
    descEn: 'A vivid emerald gem tucked inside ancient woodland stones.',
    xpValue: 52,
  },
  {
    id: 'magma_ruby',
    category: 'gem',
    rarity: 'epic',
    biome: 'sanctuary',
    minToolTier: 4,
    color: '#f43f5e',
    accent: '#fecdd3',
    nameAr: 'ياقوت الحمم',
    nameEn: 'Magma Ruby',
    descAr: 'ياقوت متقد بحرارة باطن الأرض في أعمق ركن من كهف البلورات.',
    descEn: 'Fiery crimson ruby forged deep within the sanctuary fissure.',
    xpValue: 62,
  },
  {
    id: 'starlight_prism',
    category: 'gem',
    rarity: 'legendary',
    biome: 'sanctuary',
    minToolTier: 5,
    color: '#22d3ee',
    accent: '#fdf4ff',
    nameAr: 'منشور النجوم',
    nameEn: 'Starlight Prism',
    descAr: 'أندر مورد في الجزيرة كلها! يتطلب أداة البلورات الخارقة لتجميعه.',
    descEn: 'The rarest cosmic crystal on the island — requires Crystal Omni-Tool.',
    xpValue: 100,
  },

  // ---- CRAFTED & TOOLS (6) ----
  {
    id: 'stone_pick',
    category: 'craft',
    rarity: 'common',
    biome: 'workshop',
    minToolTier: 0,
    color: '#94a3b8',
    accent: '#e2e8f0',
    nameAr: 'معول حجري',
    nameEn: 'Stone Pick',
    descAr: 'يضاعف سرعة التجميع ويفتح تعدين الفحم والنحاس والكهرمان.',
    descEn: 'Doubles harvest power and unlocks Coal, Copper, and Amber.',
    xpValue: 35,
  },
  {
    id: 'copper_tool',
    category: 'craft',
    rarity: 'uncommon',
    biome: 'workshop',
    minToolTier: 1,
    color: '#ea580c',
    accent: '#fed7aa',
    nameAr: 'أداة نحاسية',
    nameEn: 'Copper Multi-Tool',
    descAr: 'أداة متعددة الاستخدامات تفتح تعدين الحديد والكوارتز والجمشت.',
    descEn: 'Versatile copper gear unlocking Iron, Sky Quartz, and Amethyst.',
    xpValue: 55,
  },
  {
    id: 'iron_tool',
    category: 'craft',
    rarity: 'rare',
    biome: 'workshop',
    minToolTier: 2,
    color: '#cbd5e1',
    accent: '#ffffff',
    nameAr: 'معول حديدي',
    nameEn: 'Forged Iron Pick',
    descAr: 'رأس حديدي مطروق يفتح تعدين الذهب والزمرد واللوتس الذهبي.',
    descEn: 'Tempered iron pick unlocking Gold, Emeralds, and Golden Lotus.',
    xpValue: 80,
  },
  {
    id: 'gold_tool',
    category: 'craft',
    rarity: 'epic',
    biome: 'workshop',
    minToolTier: 3,
    color: '#facc15',
    accent: '#fef08a',
    nameAr: 'حاصد ذهبي',
    nameEn: 'Golden Harvester',
    descAr: 'أداة ملكية فائقة السرعة تكسر الأوبسيديان وياقوت الحمم.',
    descEn: 'High-speed golden tool able to mine Obsidian and Magma Rubies.',
    xpValue: 115,
  },
  {
    id: 'crystal_tool',
    category: 'craft',
    rarity: 'legendary',
    biome: 'workshop',
    minToolTier: 4,
    color: '#38bdf8',
    accent: '#e879f9',
    nameAr: 'أداة البلورات الخارقة',
    nameEn: 'Crystal Omni-Tool',
    descAr: 'أقوى أداة في العالم! تجمع أي مورد بلمح البصر وتكسر منشور النجوم.',
    descEn: 'Ultimate crystalline tool capable of harvesting Starlight Prisms.',
    xpValue: 160,
  },
  {
    id: 'sky_beacon',
    category: 'craft',
    rarity: 'legendary',
    biome: 'workshop',
    minToolTier: 5,
    color: '#fbbf24',
    accent: '#38bdf8',
    nameAr: 'منارة السماء',
    nameEn: 'Sky Beacon',
    descAr: 'صرح ثلاثي الأبعاد أسطوري يطلق شعاعاً نحو السماء ليخلّد إنجازك في الجزيرة!',
    descEn: 'A legendary 3D monument firing a skyward light pillar over your island.',
    xpValue: 250,
  },
];

export const TERRA_ITEM_MAP: Record<TerraItemId, TerraItemSpec> = Object.fromEntries(
  TERRA_ITEMS.map((item) => [item.id, item])
) as Record<TerraItemId, TerraItemSpec>;

export const TERRA_RECIPES: TerraRecipe[] = [
  {
    id: 'craft_stone_pick',
    resultId: 'stone_pick',
    unlocksToolTier: 1,
    nameAr: 'ترقية: معول حجري (المستوى 1)',
    nameEn: 'Upgrade: Stone Pick (Tier 1)',
    descAr: 'يفتح تعدين الفحم والنحاس والصبار والكهرمان.',
    descEn: 'Unlocks Coal, Copper, Cactus Fiber & Desert Amber.',
    cost: { oak_wood: 4, river_stone: 4 },
  },
  {
    id: 'craft_copper_tool',
    resultId: 'copper_tool',
    unlocksToolTier: 2,
    nameAr: 'ترقية: أداة نحاسية (المستوى 2)',
    nameEn: 'Upgrade: Copper Tool (Tier 2)',
    descAr: 'تفتح تعدين الحديد والكوارتز والجمشت والفطر المضيء.',
    descEn: 'Unlocks Iron, Sky Quartz, Amethyst & Glow Mushroom.',
    cost: { raw_copper: 4, coal_chunk: 3, cactus_fiber: 2 },
  },
  {
    id: 'craft_iron_tool',
    resultId: 'iron_tool',
    unlocksToolTier: 3,
    nameAr: 'ترقية: معول حديدي (المستوى 3)',
    nameEn: 'Upgrade: Iron Pick (Tier 3)',
    descAr: 'يفتح تعدين الذهب والزمرد واللوتس الذهبي.',
    descEn: 'Unlocks Pure Gold, Rare Emerald & Golden Lotus.',
    cost: { iron_ore: 5, sky_quartz: 3, pine_resin: 3 },
  },
  {
    id: 'craft_gold_tool',
    resultId: 'gold_tool',
    unlocksToolTier: 4,
    nameAr: 'ترقية: حاصد ذهبي (المستوى 4)',
    nameEn: 'Upgrade: Golden Harvester (Tier 4)',
    descAr: 'يفتح تعدين الأوبسيديان وياقوت الحمم بقوة تجميع ×6.',
    descEn: 'Unlocks Obsidian Core & Magma Ruby with 6x harvest speed.',
    cost: { pure_gold: 4, emerald_gem: 3, amber_shard: 3 },
  },
  {
    id: 'craft_crystal_tool',
    resultId: 'crystal_tool',
    unlocksToolTier: 5,
    nameAr: 'ترقية: أداة البلورات الخارقة (المستوى 5)',
    nameEn: 'Upgrade: Crystal Omni-Tool (Tier 5)',
    descAr: 'تفتح تعدين منشور النجوم الأسطوري بأقصى سرعة!',
    descEn: 'Unlocks legendary Starlight Prism at maximum harvest speed!',
    cost: { obsidian_core: 3, magma_ruby: 3, amethyst_crystal: 4, golden_lotus: 2 },
  },
  {
    id: 'build_house',
    resultId: 'oak_wood',
    placeableKind: 'house',
    nameAr: 'بناء: بيت خشبي 3D',
    nameEn: 'Build: 3D Craftsman House',
    descAr: 'يبني بيتاً خشبياً دافئاً بمأوى آمن يحميك من الوحوش قرب بابه!',
    descEn: 'Builds a cozy 3D timber house that keeps dusk & night monsters away from its doorway!',
    cost: { oak_wood: 8, river_stone: 6 },
  },
  {
    id: 'build_bed',
    resultId: 'oak_wood',
    placeableKind: 'bed',
    nameAr: 'بناء: سرير نوم 3D',
    nameEn: 'Build: 3D Sleeping Bed',
    descAr: 'يتيح لك النوم في الليل فقط (بعد 21:00) لتخطي الليل حتى الصباح واستعادة صحتك!',
    descEn: 'Lets you sleep ONLY at Night (after 21:00) to skip to Morning and restore full HP!',
    cost: { oak_wood: 4, forest_berry: 2, pine_resin: 1 },
  },
  {
    id: 'build_campfire',
    resultId: 'oak_wood',
    placeableKind: 'campfire',
    nameAr: 'بناء: موقد نار 3D',
    nameEn: 'Build: 3D Campfire',
    descAr: 'يضع موقد نار دافئاً متوهجاً في موقعك الحالي على الجزيرة.',
    descEn: 'Places a glowing 3D stone campfire right where you stand.',
    cost: { oak_wood: 3, river_stone: 3, coal_chunk: 1 },
  },
  {
    id: 'build_lantern',
    resultId: 'glow_shroom',
    placeableKind: 'lantern',
    nameAr: 'بناء: فانوس بلوري 3D',
    nameEn: 'Build: 3D Crystal Lantern',
    descAr: 'عمود إضاءة بلوري جميل ينير طريقك في الجزيرة ليلاً.',
    descEn: 'Places a luminous crystal lantern post along your path at night.',
    cost: { oak_wood: 2, glow_shroom: 2, amber_shard: 1 },
  },
  {
    id: 'build_totem',
    resultId: 'emerald_gem',
    placeableKind: 'totem',
    nameAr: 'بناء: تمثال الزمرد 3D',
    nameEn: 'Build: 3D Emerald Totem',
    descAr: 'نصب تذكاري مزخرف بالذهب والزمرد يزين جزيرتك.',
    descEn: 'Places a sculpted gold-and-emerald totem monument.',
    cost: { river_stone: 5, pure_gold: 2, emerald_gem: 1 },
  },
  {
    id: 'craft_sky_beacon',
    resultId: 'sky_beacon',
    placeableKind: 'beacon',
    nameAr: 'بناء أسطوري: منارة السماء 3D',
    nameEn: 'Legendary Build: 3D Sky Beacon',
    descAr: 'يبني منارة السماء الأسطورية ويكمل آخر عنصر في الاندكس!',
    descEn: 'Builds the Sky Beacon landmark and completes the Index!',
    cost: { starlight_prism: 2, obsidian_core: 3, pure_gold: 4, sky_quartz: 3 },
  },
];

export const TERRA_WEAPONS: TerraWeaponSpec[] = [
  {
    id: 'wood_sword',
    tier: 1,
    nameAr: 'سيف البلوط',
    nameEn: 'Oak Blade',
    descAr: 'سيف خشبي خفيف للدفاع عن نفسك مع دخول المغرب.',
    descEn: 'Light carved oak sword to fend off early dusk monsters.',
    damage: 9,
    range: 3.4,
    cooldown: 0.34,
    bladeColor: '#b45309',
    accentColor: '#fde68a',
    cost: { oak_wood: 4 },
  },
  {
    id: 'stone_axe',
    tier: 2,
    nameAr: 'فأس المعركة الحجري',
    nameEn: 'Stone Battleaxe',
    descAr: 'ضربة قوية تكسر دفاع ذئاب الغسق ووحوش الصخر.',
    descEn: 'Heavy sculpted stone axe that smashes wolves and golems.',
    damage: 14,
    range: 3.6,
    cooldown: 0.4,
    bladeColor: '#94a3b8',
    accentColor: '#f1f5f9',
    cost: { oak_wood: 3, river_stone: 5 },
  },
  {
    id: 'copper_spear',
    tier: 3,
    nameAr: 'رمح النحاس الطويل',
    nameEn: 'Copper Pike',
    descAr: 'مدى هجوم بعيد يتيح لك ضرب العقارب والوحوش بأمان.',
    descEn: 'Extended reach spear to strike scorpions safely at distance.',
    damage: 20,
    range: 4.3,
    cooldown: 0.35,
    bladeColor: '#ea580c',
    accentColor: '#fdba74',
    cost: { raw_copper: 4, oak_wood: 3, coal_chunk: 2 },
  },
  {
    id: 'iron_blade',
    tier: 4,
    nameAr: 'سيف الحديد المطروق',
    nameEn: 'Forged Iron Sabre',
    descAr: 'نصل حديدي حاد وسريع لهزيمة وحوش الجبال والصحراء.',
    descEn: 'Razor-sharp iron sabre built for highlands and dunes battles.',
    damage: 29,
    range: 3.9,
    cooldown: 0.3,
    bladeColor: '#e2e8f0',
    accentColor: '#38bdf8',
    cost: { iron_ore: 5, coal_chunk: 3, cactus_fiber: 2 },
  },
  {
    id: 'gold_halberd',
    tier: 5,
    nameAr: 'رمح الشمس الذهبي',
    nameEn: 'Sunfire Halberd',
    descAr: 'سلاح ملكي متوهج يضرب الأطياف وعمالقة الرمال بضرر هائل.',
    descEn: 'Radiant golden halberd dealing massive damage to elite beasts.',
    damage: 42,
    range: 4.5,
    cooldown: 0.32,
    bladeColor: '#facc15',
    accentColor: '#fef08a',
    glowColor: '#f59e0b',
    cost: { pure_gold: 4, amber_shard: 3, iron_ore: 3 },
  },
  {
    id: 'crystal_greatsword',
    tier: 6,
    nameAr: 'سيف البلورات الأسطوري',
    nameEn: 'Starlight Greatsword',
    descAr: 'أقوى سلاح في الجزيرة! يسحق تنين الأوبسيديان بضربات متوهجة.',
    descEn: 'Ultimate crystal blade forged to slay the Obsidian Drake.',
    damage: 62,
    range: 4.9,
    cooldown: 0.3,
    bladeColor: '#38bdf8',
    accentColor: '#f0abfc',
    glowColor: '#c084fc',
    cost: { obsidian_core: 3, magma_ruby: 3, amethyst_crystal: 4, sky_quartz: 3 },
  },
];

export const TERRA_WEAPON_MAP: Record<TerraWeaponId, TerraWeaponSpec> = Object.fromEntries(
  TERRA_WEAPONS.map((w) => [w.id, w])
) as Record<TerraWeaponId, TerraWeaponSpec>;

export const TERRA_MONSTERS: TerraMonsterSpec[] = [
  {
    id: 'thorn_stalker',
    biome: 'forest',
    rarity: 'common',
    nameAr: 'شبح الشوك',
    nameEn: 'Thorn Stalker',
    descAr: 'كائن خشبي شائك يخرج من ظلال الغابة فور دخول وقت المغرب.',
    descEn: 'A thorny woodland prowler that emerges from the forest at sunset.',
    maxHp: 24,
    damage: 7,
    speed: 4.6,
    xpValue: 25,
    drops: ['oak_wood', 'forest_berry'],
    primaryColor: '#166534',
    accentColor: '#84cc16',
    eyeColor: '#fde047',
  },
  {
    id: 'dusk_wolf',
    biome: 'forest',
    rarity: 'common',
    nameAr: 'ذئب الغسق',
    nameEn: 'Dusk Wolf',
    descAr: 'ذئب سريع بعيون متوهجة يطارد المستكشفين في الغابة وأطراف الساحة.',
    descEn: 'A swift twilight hound hunting explorers along the forest edge.',
    maxHp: 32,
    damage: 9,
    speed: 6.0,
    xpValue: 32,
    drops: ['pine_resin', 'oak_wood'],
    primaryColor: '#475569',
    accentColor: '#cbd5e1',
    eyeColor: '#fb923c',
  },
  {
    id: 'granite_golem',
    biome: 'highlands',
    rarity: 'uncommon',
    nameAr: 'غول الصخر',
    nameEn: 'Granite Golem',
    descAr: 'عملاق حجري ثقيل ينهض من صخور جبال المعادن عند الغروب.',
    descEn: 'A heavy stone brute awakening among the Ore Highlands at dusk.',
    maxHp: 56,
    damage: 13,
    speed: 3.6,
    xpValue: 48,
    drops: ['coal_chunk', 'raw_copper'],
    primaryColor: '#52525b',
    accentColor: '#ea580c',
    eyeColor: '#f97316',
  },
  {
    id: 'quartz_wyvern',
    biome: 'highlands',
    rarity: 'rare',
    nameAr: 'خفاش الكوارتز',
    nameEn: 'Quartz Wyvern',
    descAr: 'مخلوق مجنّح ببلورات زرقاء يحلّق فوق قمم الجبال ليلاً.',
    descEn: 'A winged crystal fiend swooping across the highlands at night.',
    maxHp: 46,
    damage: 12,
    speed: 5.8,
    xpValue: 55,
    drops: ['iron_ore', 'sky_quartz'],
    primaryColor: '#0284c7',
    accentColor: '#7dd3fc',
    eyeColor: '#f8fafc',
  },
  {
    id: 'amber_scorpion',
    biome: 'dunes',
    rarity: 'uncommon',
    nameAr: 'عقرب الكهرمان',
    nameEn: 'Amber Scorpion',
    descAr: 'عقرب صحراوي مدرّع بذيل كهرماني لاذع يظهر بين الكثبان في المغرب.',
    descEn: 'An armored desert scorpion with a glowing amber stinger.',
    maxHp: 48,
    damage: 14,
    speed: 5.2,
    xpValue: 52,
    drops: ['amber_shard', 'cactus_fiber'],
    primaryColor: '#b45309',
    accentColor: '#fbbf24',
    eyeColor: '#ef4444',
  },
  {
    id: 'sunfire_scarab',
    biome: 'dunes',
    rarity: 'epic',
    nameAr: 'عملاق الرمال الذهبي',
    nameEn: 'Sunfire Scarab',
    descAr: 'حارس ذهبي مدرّع يحمي كنوز صحراء الكهرمان طوال الليل.',
    descEn: 'A gilded horned beetle guarding the desert gold veins after dark.',
    maxHp: 82,
    damage: 18,
    speed: 4.5,
    xpValue: 85,
    drops: ['pure_gold', 'amber_shard'],
    primaryColor: '#ca8a04',
    accentColor: '#fef08a',
    eyeColor: '#f43f5e',
  },
  {
    id: 'amethyst_wraith',
    biome: 'sanctuary',
    rarity: 'epic',
    nameAr: 'طيف الجمشت',
    nameEn: 'Amethyst Wraith',
    descAr: 'شبح بلوري يطفو في كهف البلورات ويطلق هالة بنفسجية غامضة.',
    descEn: 'A floating violet crystal phantom haunting the Sanctuary at night.',
    maxHp: 90,
    damage: 20,
    speed: 5.4,
    xpValue: 95,
    drops: ['amethyst_crystal', 'glow_shroom'],
    primaryColor: '#6b21a8',
    accentColor: '#d8b4fe',
    eyeColor: '#38bdf8',
  },
  {
    id: 'obsidian_drake',
    biome: 'sanctuary',
    rarity: 'legendary',
    nameAr: 'تنين الأوبسيديان',
    nameEn: 'Obsidian Drake',
    descAr: 'أقوى وحش ليلي في الجزيرة! تنين بركاني أسطوري بأجنحة حمم وبلورات.',
    descEn: 'Apex night boss of the island — a volcanic drake with magma wings!',
    maxHp: 155,
    damage: 26,
    speed: 5.0,
    xpValue: 180,
    drops: ['obsidian_core', 'magma_ruby', 'starlight_prism'],
    primaryColor: '#1e1b4b',
    accentColor: '#f43f5e',
    eyeColor: '#fde047',
  },
];

export const TERRA_MONSTER_MAP: Record<TerraMonsterId, TerraMonsterSpec> = Object.fromEntries(
  TERRA_MONSTERS.map((m) => [m.id, m])
) as Record<TerraMonsterId, TerraMonsterSpec>;

export const TERRA_FOODS: TerraFoodSpec[] = [
  {
    id: 'flatbread',
    nameAr: 'خبز التنور الدافئ',
    nameEn: 'Warm Hearth Flatbread',
    descAr: 'خبز طازج يشبع الجوع سريعاً مقابل خشب البلوط.',
    descEn: 'Fresh toasted flatbread traded for Oak Timber.',
    hungerRestore: 28,
    energyRestore: 18,
    hpRestore: 5,
    color: '#d97706',
    accent: '#fde68a',
    cost: { oak_wood: 2 },
  },
  {
    id: 'berry_juice',
    nameAr: 'عصير التوت المنعش',
    nameEn: 'Fresh Berry Juice',
    descAr: 'مشروب منعش يرفع الطاقة بقوة مقابل حجر النهر.',
    descEn: 'Refreshing juice that restores Energy fast for River Stone.',
    hungerRestore: 18,
    energyRestore: 42,
    hpRestore: 12,
    color: '#e11d48',
    accent: '#fda4af',
    cost: { river_stone: 2 },
  },
  {
    id: 'grilled_fish',
    nameAr: 'سمك الجزيرة المشوي',
    nameEn: 'Grilled Island Fish',
    descAr: 'وجبة بحرية مشوية على الفحم تملأ الجوع والطاقة.',
    descEn: 'Charcoal-grilled island catch filling Hunger and Energy.',
    hungerRestore: 48,
    energyRestore: 30,
    hpRestore: 18,
    color: '#0284c7',
    accent: '#bae6fd',
    cost: { coal_chunk: 1, oak_wood: 2 },
  },
  {
    id: 'honey_pie',
    nameAr: 'فطيرة العسل والكهرمان',
    nameEn: 'Amber Honey Pie',
    descAr: 'فطيرة ذهبية لذيذة تمنحك شبعاً وطاقة عالية للاستكشاف.',
    descEn: 'Rich golden pastry giving lasting Hunger & Energy recovery.',
    hungerRestore: 60,
    energyRestore: 55,
    hpRestore: 24,
    color: '#f59e0b',
    accent: '#fef08a',
    cost: { amber_shard: 1, pine_resin: 1 },
  },
  {
    id: 'royal_feast',
    nameAr: 'وليمة الحرفي الملكية',
    nameEn: 'Royal Craftsman Feast',
    descAr: 'طبق فاخر يرفع الجوع والطاقة والصحة معاً.',
    descEn: 'Hearty bazaar platter boosting Hunger, Energy & HP.',
    hungerRestore: 80,
    energyRestore: 70,
    hpRestore: 38,
    color: '#ea580c',
    accent: '#fed7aa',
    cost: { raw_copper: 2, cactus_fiber: 1 },
  },
  {
    id: 'star_elixir',
    nameAr: 'إكسير النجوم الذهبي',
    nameEn: 'Golden Starlight Elixir',
    descAr: 'وصفة التاجر السرية: يملأ الجوع والطاقة 100% ويعالج 55 صحة!',
    descEn: "Merchant's secret brew: 100% Hunger & Energy plus +55 HP!",
    hungerRestore: 100,
    energyRestore: 100,
    hpRestore: 55,
    color: '#06b6d4',
    accent: '#fef08a',
    cost: { pure_gold: 1, glow_shroom: 1 },
  },
];

export const TERRA_FOOD_MAP: Record<TerraFoodId, TerraFoodSpec> = Object.fromEntries(
  TERRA_FOODS.map((f) => [f.id, f])
) as Record<TerraFoodId, TerraFoodSpec>;

export function createDefaultTerraSave(): TerraCraftSave {
  return {
    version: 1,
    inventory: {},
    foodInventory: {},
    totalCollected: {},
    discovered: [],
    toolTier: 0,
    weaponId: null,
    unlockedWeapons: [],
    discoveredMonsters: [],
    monstersDefeated: {},
    dayCount: 1,
    timeOfDay: 14.0,
    hunger: 100,
    energy: 100,
    xp: 0,
    harvestCount: 0,
    structures: [],
  };
}

export function loadTerraCraftSave(): TerraCraftSave {
  if (typeof window === 'undefined') return createDefaultTerraSave();
  try {
    const raw = window.localStorage.getItem(TERRA_STORAGE_KEY);
    if (!raw) return createDefaultTerraSave();
    const parsed = JSON.parse(raw) as Partial<TerraCraftSave>;
    const unlockedWeapons = Array.isArray(parsed.unlockedWeapons)
      ? parsed.unlockedWeapons.filter((id): id is TerraWeaponId => id in TERRA_WEAPON_MAP)
      : [];
    const weaponId =
      parsed.weaponId && parsed.weaponId in TERRA_WEAPON_MAP
        ? parsed.weaponId
        : unlockedWeapons[unlockedWeapons.length - 1] ?? null;
    return {
      version: 1,
      inventory: parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : {},
      foodInventory:
        parsed.foodInventory && typeof parsed.foodInventory === 'object'
          ? parsed.foodInventory
          : {},
      totalCollected:
        parsed.totalCollected && typeof parsed.totalCollected === 'object'
          ? parsed.totalCollected
          : {},
      discovered: Array.isArray(parsed.discovered)
        ? parsed.discovered.filter((id): id is TerraItemId => id in TERRA_ITEM_MAP)
        : [],
      toolTier: typeof parsed.toolTier === 'number' ? Math.max(0, Math.min(5, parsed.toolTier)) : 0,
      weaponId,
      unlockedWeapons,
      discoveredMonsters: Array.isArray(parsed.discoveredMonsters)
        ? parsed.discoveredMonsters.filter((id): id is TerraMonsterId => id in TERRA_MONSTER_MAP)
        : [],
      monstersDefeated:
        parsed.monstersDefeated && typeof parsed.monstersDefeated === 'object'
          ? parsed.monstersDefeated
          : {},
      dayCount:
        typeof parsed.dayCount === 'number' && parsed.dayCount >= 1
          ? Math.floor(parsed.dayCount)
          : 1,
      timeOfDay:
        typeof parsed.timeOfDay === 'number' && Number.isFinite(parsed.timeOfDay)
          ? ((parsed.timeOfDay % 24) + 24) % 24
          : 14.0,
      hunger:
        typeof parsed.hunger === 'number' && Number.isFinite(parsed.hunger)
          ? Math.max(0, Math.min(100, parsed.hunger))
          : 100,
      energy:
        typeof parsed.energy === 'number' && Number.isFinite(parsed.energy)
          ? Math.max(0, Math.min(100, parsed.energy))
          : 100,
      xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0,
      harvestCount: typeof parsed.harvestCount === 'number' ? Math.max(0, parsed.harvestCount) : 0,
      structures: Array.isArray(parsed.structures) ? parsed.structures.slice(0, 60) : [],
    };
  } catch {
    return createDefaultTerraSave();
  }
}

export function saveTerraCraftSave(save: TerraCraftSave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TERRA_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function readTerraCraftStats(): TerraCraftHubStats {
  const s = loadTerraCraftSave();
  return {
    discoveredCount: s.discovered.length,
    totalIndexCount: TERRA_ITEMS.length,
    discoveredMonstersCount: s.discoveredMonsters.length,
    totalMonstersCount: TERRA_MONSTERS.length,
    toolTier: s.toolTier,
    harvestCount: s.harvestCount,
  };
}
