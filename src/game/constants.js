export const MATCH_DURATION_SEC = 900; // 15 minutes official
export const MATCH_SPEED_SCALE = 3;

export const DURATION_PRESETS = {
  standard: {
    id: 'standard',
    label: '15 Min (Full)',
    shortLabel: '15 Min',
    description: 'Full-length match',
    seconds: 900,
    speedScale: MATCH_SPEED_SCALE,
  },
  quick: {
    id: 'quick',
    label: '5 Min (Quick)',
    shortLabel: '5 Min',
    description: 'Quick match',
    seconds: 300,
    speedScale: MATCH_SPEED_SCALE,
  },
};

export const STARTING_CREDITS = 50;
export const STARTING_POTS = 3;
export const MAX_POTS = 5;
export const MAX_POTS_PER_WINDOW = 2;

export const SHOP_REFRESH_INTERVAL_SEC = 60;
export const POLLINATION_MULTIPLIER = 1.5;
export const GOLDEN_HOUR_MULTIPLIER = 2.0;
export const FERTILIZER_MULTIPLIER = 1.5;
export const FERTILIZER_DURATION_SEC = 90;
export const OVERWATER_DURATION_SEC = 20;
export const OVERWATER_GROWTH_PENALTY = 0.25;
export const LADYBUG_IMMUNITY_SEC = 90;
export const CLOUDY_DAY_DURATION_SEC = 30;
export const APHID_OUTBREAK_COUNT = 3;
export const APHID_GROWTH_PENALTY = 0.2;
export const MIN_TRADE_PRICE = 5;
export const MAX_TRADE_PRICE = 100;

export const WINDOWS = ['east', 'south', 'west', 'north'];

export const WINDOW_META = {
  east: {
    id: 'east',
    label: 'East Window',
    short: 'E',
    compass: 'Morning Sun',
    gridArea: 'east',
  },
  south: {
    id: 'south',
    label: 'South Window',
    short: 'S',
    compass: 'Midday Sun',
    gridArea: 'south',
  },
  west: {
    id: 'west',
    label: 'West Window',
    short: 'W',
    compass: 'Afternoon Sun',
    gridArea: 'west',
  },
  north: {
    id: 'north',
    label: 'North Window',
    short: 'N',
    compass: 'Evening Glow',
    gridArea: 'north',
  },
};

export const PHASES = [
  {
    id: 'sprout',
    label: 'The Sprout',
    timeRange: '0:00–2:00',
    startRatio: 0,
    endRatio: 2 / 15,
    description: 'Fast-paced buying and planting of starter seeds.',
  },
  {
    id: 'growth',
    label: 'The Growth',
    timeRange: '2:00–12:00',
    startRatio: 2 / 15,
    endRatio: 12 / 15,
    description: 'Shift pots with the sun, water carefully, and fend off aphids.',
  },
  {
    id: 'bloom',
    label: 'The Bloom',
    timeRange: '12:00–14:00',
    startRatio: 12 / 15,
    endRatio: 14 / 15,
    description: 'High-tier plants finish. Harvest or risk one last quick crop!',
  },
  {
    id: 'harvest',
    label: 'The Harvest',
    timeRange: '14:00–15:00',
    startRatio: 14 / 15,
    endRatio: 1,
    description: 'Golden Hour! All windows get direct sun and 2× growth speed.',
  },
];

export const PLANT_ORDER = ['succulent', 'sunflower', 'zanzibar_gem', 'ghost_orchid'];

export const PLANTS = {
  succulent: {
    id: 'succulent',
    name: 'Succulent',
    emoji: '🌵',
    growTimeSec: 120,
    points: 10,
    seedCost: 10,
    harvestCredits: 18,
    difficulty: 'Low',
    difficultyNote: 'Needs little water & tolerates shade',
    hydrationDrainPerSec: 0.75,
    optimalHydrationMin: 0,
    sunFactor: {
      direct: 1.0,
      partial: 0.8,
      shade: 0.5,
      cloudy: 0.15,
    },
    aphidChanceWeight: 0.6,
    accent: '#4F8A6B',
  },
  sunflower: {
    id: 'sunflower',
    name: 'Sunflower',
    emoji: '🌻',
    growTimeSec: 240,
    points: 32,
    seedCost: 25,
    harvestCredits: 40,
    difficulty: 'Medium',
    difficultyNote: 'Needs constant direct sunlight',
    hydrationDrainPerSec: 1.65,
    optimalHydrationMin: 0,
    sunFactor: {
      direct: 1.0,
      partial: 0.45,
      shade: 0.1,
      cloudy: 0.0,
    },
    aphidChanceWeight: 1.0,
    accent: '#D99B26',
  },
  zanzibar_gem: {
    id: 'zanzibar_gem',
    name: 'Zanzibar Gem',
    emoji: '🌿',
    growTimeSec: 360,
    points: 80,
    seedCost: 35,
    harvestCredits: 60,
    difficulty: 'Medium-High',
    difficultyNote: 'Grows fastest in partial light; water only when fully dry (0%)',
    hydrationDrainPerSec: 1.1,
    optimalHydrationMin: 0,
    waterOnlyWhenDry: true,
    preferredLight: 'partial',
    sunFactor: {
      direct: 0.4,
      partial: 1.0,
      shade: 0.65,
      cloudy: 0.1,
    },
    aphidChanceWeight: 0.85,
    accent: '#2D6A4F',
  },
  ghost_orchid: {
    id: 'ghost_orchid',
    name: 'Ghost Orchid',
    emoji: '🪷',
    growTimeSec: 480,
    points: 120,
    seedCost: 50,
    harvestCredits: 80,
    difficulty: 'High',
    difficultyNote: 'Needs precise care: direct sun, hydration >35% & pest control',
    hydrationDrainPerSec: 2.1,
    optimalHydrationMin: 35,
    sunFactor: {
      direct: 1.0,
      partial: 0.2,
      shade: 0.0,
      cloudy: 0.0,
    },
    aphidChanceWeight: 1.45,
    accent: '#7D6FA3',
  },
};

export const SHOP_ITEMS = {
  succulent: {
    id: 'succulent',
    kind: 'seed',
    plantType: 'succulent',
    name: 'Succulent Seed',
    emoji: '🌵',
    cost: 10,
    description: '40s · 10 pts · Easy care',
  },
  sunflower: {
    id: 'sunflower',
    kind: 'seed',
    plantType: 'sunflower',
    name: 'Sunflower Seed',
    emoji: '🌻',
    cost: 25,
    description: '1m 20s · 32 pts · Sun lover',
  },
  zanzibar_gem: {
    id: 'zanzibar_gem',
    kind: 'seed',
    plantType: 'zanzibar_gem',
    name: 'Zanzibar Gem Seed',
    emoji: '🌿',
    cost: 35,
    description: '2m · 80 pts · Half light · Dry soil',
  },
  ghost_orchid: {
    id: 'ghost_orchid',
    kind: 'seed',
    plantType: 'ghost_orchid',
    name: 'Ghost Orchid Seed',
    emoji: '🪷',
    cost: 50,
    description: '2m 40s · 120 pts · High precision',
  },
  fertilizer: {
    id: 'fertilizer',
    kind: 'item',
    inventoryKey: 'fertilizer',
    name: 'Bio-Fertilizer',
    emoji: '🧪',
    cost: 20,
    description: '1.5× growth speed on one pot for 90s',
  },
  ladybug: {
    id: 'ladybug',
    kind: 'item',
    inventoryKey: 'ladybug',
    name: 'Ladybug Power-up',
    emoji: '🐞',
    cost: 15,
    description: 'Clears aphids & grants 90s immunity',
  },
  cloudy_day: {
    id: 'cloudy_day',
    kind: 'item',
    inventoryKey: 'cloudy_day',
    name: 'Cloudy Day Card',
    emoji: '☁️',
    cost: 30,
    description: 'Blocks an opponent’s sun for 30s',
    sabotageOnly: true,
  },
  extra_pot: {
    id: 'extra_pot',
    kind: 'upgrade',
    name: 'Terracotta Pot',
    emoji: '🪴',
    cost: 45,
    description: `Add 1 extra pot (max ${MAX_POTS})`,
  },
};

export const AVATAR_COLORS = [
  { id: 'terracotta', hex: '#C86D51', label: 'Terracotta' },
  { id: 'forest', hex: '#2F5D46', label: 'Forest' },
  { id: 'marigold', hex: '#D99B26', label: 'Marigold' },
  { id: 'plum', hex: '#7D6FA3', label: 'Orchid' },
  { id: 'sky', hex: '#4B83A6', label: 'Raincloud' },
  { id: 'berry', hex: '#B34F6C', label: 'Rosehip' },
];

export const BOT_PROFILES = [
  { name: 'Fern', color: '#2F5D46' },
  { name: 'Sunny', color: '#D99B26' },
  { name: 'Moss', color: '#4B83A6' },
];

export function formatClock(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatGrowDuration(growTimeSec, speedScale = MATCH_SPEED_SCALE) {
  const effectiveSec = Math.round(growTimeSec / speedScale);
  if (effectiveSec < 60) return `${effectiveSec}s`;
  const mins = Math.floor(effectiveSec / 60);
  const secs = effectiveSec % 60;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}
