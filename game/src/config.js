// Emberfall Vale — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day, in seconds of play. Day 0-60, dusk 60-75, night 75-100. */
export const DAY_LENGTH = 100;
export const DUSK_START = 60;
export const NIGHT_START = 75;
/** Survive the nights of days 1-5; dawn of day 6 is the win. */
export const WIN_DAY = 6;

export const PLAYER = {
  radius: 14,
  speed: 178,
  gatherRange: 58,
  gatherTime: 0.55,
  invulnerable: 1.0,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainDay: 0.34,
  hungerDrainNight: 0.55,
  starveDamage: 2.2,
  berryHunger: 30,
  berryHeal: 6,
};

export const WOLF = {
  radius: 15,
  speed: 126,
  damage: 12,
  attackRange: 32,
  attackCooldown: 1.0,
  /** Wolves will not cross this distance from a lit campfire. */
  fireKeepOut: 168,
  /** ...nor this distance from a lit torch. */
  torchKeepOut: 72,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire' },
  shelter: { wood: 8, stone: 0, label: 'Shelter' },
  torch: { wood: 2, stone: 0, label: 'Torch' },
};

export const FIRE = {
  radius: 168,
  fuelMax: 100,
  /** Fuel drains over two minutes of burn. */
  fuelDrain: 100 / 120,
  /** One wood tossed on the fire restores this much fuel. */
  refuelWood: 45,
};

export const TORCH = { radius: 112, duration: 45 };

/** How many of each resource the vale holds, and what one node yields per gather. */
export const NODES = { trees: 13, rocks: 9, bushes: 9, nodeYield: 3 };

export const PALETTE = {
  grass: '#5f8a48',
  grassDark: '#547c3f',
  grassLight: '#6d9a54',
  dirt: '#8a6b46',
  pond: '#4d7ea8',
  pondDeep: '#3c6a92',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a34',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2c5c2a',
  berry: '#d8443c',
  playerCloak: '#c98f2e',
  playerHood: '#8a5a1d',
  playerSkin: '#e8b98a',
  wolf: '#4a4a55',
  wolfDark: '#33333c',
  wolfEye: '#ff5340',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e84a1f',
  shelter: '#a8763e',
  shelterDark: '#7d5527',
  night: '#0a0e28',
  dusk: '#3a2a4a',
  panel: 'rgba(16, 20, 14, 0.82)',
  panelBorder: '#c9a86a',
  text: '#f4ecd8',
  muted: '#b8ac90',
  health: '#e84a3f',
  hunger: '#f2a13c',
  stamina: '#7ec8e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-vale.best';
