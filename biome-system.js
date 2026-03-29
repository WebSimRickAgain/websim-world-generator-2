// Material/Tile definitions with distinct properties
export const MATERIALS = {
  air: { 
    name: 'Air', 
    color: [135, 206, 235], 
    solid: false, 
    id: 'air',
    hardness: 0,
    destructible: false,
    falling: false
  },
  water: { 
    name: 'Water', 
    color: [65, 105, 225], 
    solid: false, 
    id: 'water',
    hardness: 0,
    destructible: false,
    falling: true,
    flowSpeed: 2
  },
  grass: { 
    name: 'Grass', 
    color: [34, 139, 34], 
    solid: true, 
    id: 'grass',
    hardness: 1,
    destructible: true,
    falling: false,
    turnsIntoDirt: true
  },
  dirt: { 
    name: 'Dirt', 
    color: [139, 90, 43], 
    solid: true, 
    id: 'dirt',
    hardness: 1,
    destructible: true,
    falling: true
  },
  scorchedDirt: {
    name: 'Scorched Dirt',
    color: [80, 50, 30],
    solid: true,
    id: 'scorchedDirt',
    hardness: 2,
    destructible: true,
    falling: true
  },
  stone: { 
    name: 'Stone', 
    color: [128, 128, 128], 
    solid: true, 
    id: 'stone',
    hardness: 3,
    destructible: true,
    falling: false
  },
  deepstone: { 
    name: 'Deep Stone', 
    color: [64, 64, 64], 
    solid: true, 
    id: 'deepstone',
    hardness: 5,
    destructible: true,
    falling: false
  },
  sand: { 
    name: 'Sand', 
    color: [244, 164, 96], 
    solid: true, 
    id: 'sand',
    hardness: 1,
    destructible: true,
    falling: true
  },
  snow: { 
    name: 'Snow', 
    color: [240, 248, 255], 
    solid: true, 
    id: 'snow',
    hardness: 0.5,
    destructible: true,
    falling: true
  },
  packedSnow: { 
    name: 'Packed Snow', 
    color: [220, 238, 255], 
    solid: true, 
    id: 'packedSnow',
    hardness: 1.5,
    destructible: true,
    falling: false
  },
  sandstone: { 
    name: 'Sandstone', 
    color: [210, 180, 140], 
    solid: true, 
    id: 'sandstone',
    hardness: 2,
    destructible: true,
    falling: false
  },
  packedDirt: { 
    name: 'Packed Dirt', 
    color: [110, 70, 30], 
    solid: true, 
    id: 'packedDirt',
    hardness: 1.5,
    destructible: true,
    falling: false
  },
  coal: { 
    name: 'Coal', 
    color: [40, 40, 40], 
    solid: true, 
    id: 'coal',
    hardness: 3,
    destructible: true,
    falling: false,
    isOre: true
  },
  iron: { 
    name: 'Iron', 
    color: [192, 192, 192], 
    solid: true, 
    id: 'iron',
    hardness: 4,
    destructible: true,
    falling: false,
    isOre: true
  },
  gold: { 
    name: 'Gold', 
    color: [255, 215, 0], 
    solid: true, 
    id: 'gold',
    hardness: 4,
    destructible: true,
    falling: false,
    isOre: true
  },
  diamond: { 
    name: 'Diamond', 
    color: [0, 191, 255], 
    solid: true, 
    id: 'diamond',
    hardness: 6,
    destructible: true,
    falling: false,
    isOre: true
  },
  obsidian: {
    name: 'Obsidian',
    color: [20, 10, 30],
    solid: true,
    id: 'obsidian',
    hardness: 8,
    destructible: true,
    falling: false
  },
  static: {
    name: 'Static',
    color: [128, 128, 128],
    solid: true,
    id: 'static',
    hardness: 1.5,
    destructible: true,
    falling: false
  },
  noise: {
    name: 'Noise',
    color: [100, 100, 100],
    solid: true,
    id: 'noise',
    hardness: 1.5,
    destructible: true,
    falling: false
  },
  steam: {
    name: 'Steam',
    color: [200, 200, 200],
    solid: false,
    id: 'steam',
    hardness: 0,
    destructible: false,
    falling: false,
    rises: true,
    lifetime: 100
  },
  rubyOre: { name: 'Ruby Ore', color: [180, 20, 40], solid: true, id: 'rubyOre', hardness: 5, destructible: true, falling: false, isOre: true },
  sapphireOre: { name: 'Sapphire Ore', color: [20, 60, 180], solid: true, id: 'sapphireOre', hardness: 5, destructible: true, falling: false, isOre: true },
  emeraldOre: { name: 'Emerald Ore', color: [20, 180, 60], solid: true, id: 'emeraldOre', hardness: 5, destructible: true, falling: false, isOre: true },
  amethystOre: { name: 'Amethyst Ore', color: [150, 40, 180], solid: true, id: 'amethystOre', hardness: 5, destructible: true, falling: false, isOre: true },
  topazOre: { name: 'Topaz Ore', color: [220, 150, 20], solid: true, id: 'topazOre', hardness: 5, destructible: true, falling: false, isOre: true },
  uncutRuby: { name: 'Uncut Ruby', color: [200, 50, 70], solid: true, id: 'uncutRuby', hardness: 1, destructible: true, falling: true },
  uncutSapphire: { name: 'Uncut Sapphire', color: [50, 100, 200], solid: true, id: 'uncutSapphire', hardness: 1, destructible: true, falling: true },
  uncutEmerald: { name: 'Uncut Emerald', color: [50, 200, 100], solid: true, id: 'uncutEmerald', hardness: 1, destructible: true, falling: true },
  uncutAmethyst: { name: 'Uncut Amethyst', color: [180, 70, 200], solid: true, id: 'uncutAmethyst', hardness: 1, destructible: true, falling: true },
  uncutTopaz: { name: 'Uncut Topaz', color: [240, 180, 50], solid: true, id: 'uncutTopaz', hardness: 1, destructible: true, falling: true },
  ruby: { name: 'Ruby', color: [255, 10, 30], solid: true, id: 'ruby', hardness: 2, destructible: true, falling: true },
  sapphire: { name: 'Sapphire', color: [10, 50, 255], solid: true, id: 'sapphire', hardness: 2, destructible: true, falling: true },
  emerald: { name: 'Emerald', color: [10, 255, 50], solid: true, id: 'emerald', hardness: 2, destructible: true, falling: true },
  amethyst: { name: 'Amethyst', color: [200, 30, 255], solid: true, id: 'amethyst', hardness: 2, destructible: true, falling: true },
  topaz: { name: 'Topaz', color: [255, 200, 10], solid: true, id: 'topaz', hardness: 2, destructible: true, falling: true },
  hellstone: {
    name: 'Hellstone',
    color: [100, 20, 20],
    solid: true,
    id: 'hellstone',
    hardness: 8,
    destructible: true,
    falling: false
  },
  fire: {
    name: 'Fire',
    color: [255, 100, 0],
    solid: false,
    id: 'fire',
    hardness: 0,
    destructible: false,
    falling: false,
    spreads: true,
    heatsNearby: true,
    temperature: 1000,
    burnTime: 100 // ticks before burning out
  },
  lava: {
    name: 'Lava',
    color: [255, 50, 0],
    solid: false,
    id: 'lava',
    hardness: 0,
    destructible: false,
    falling: true,
    flowSpeed: 1,
    temperature: 1200,
    heatsNearby: true
  },
  moltenIron: {
    name: 'Molten Iron',
    color: [255, 140, 60],
    solid: false,
    id: 'moltenIron',
    hardness: 0,
    destructible: false,
    falling: true,
    flowSpeed: 1,
    temperature: 1500,
    coolsTo: 'ironIngot'
  },
  moltenGold: {
    name: 'Molten Gold',
    color: [255, 200, 0],
    solid: false,
    id: 'moltenGold',
    hardness: 0,
    destructible: false,
    falling: true,
    flowSpeed: 1,
    temperature: 1000,
    coolsTo: 'goldIngot'
  },
  ironIngot: {
    name: 'Iron Ingot',
    color: [220, 220, 220],
    solid: true,
    id: 'ironIngot',
    hardness: 5,
    destructible: true,
    falling: true
  },
  goldIngot: {
    name: 'Gold Ingot',
    color: [255, 230, 50],
    solid: true,
    id: 'goldIngot',
    hardness: 3,
    destructible: true,
    falling: true
  },
  slag: {
    name: 'Slag',
    color: [80, 60, 50],
    solid: true,
    id: 'slag',
    hardness: 2,
    destructible: true,
    falling: true
  },
  gravel: {
    name: 'Gravel',
    color: [140, 140, 145],
    solid: true,
    id: 'gravel',
    hardness: 1.5,
    destructible: true,
    falling: true
  },
  mud: {
    name: 'Mud',
    color: [101, 67, 33],
    solid: true,
    id: 'mud',
    hardness: 0.8,
    destructible: true,
    falling: true,
    waterContent: 0
  },
  mudstone: {
    name: 'Mudstone',
    color: [120, 80, 50],
    solid: true,
    id: 'mudstone',
    hardness: 2.5,
    destructible: true,
    falling: false
  },
  ice: {
    name: 'Ice',
    color: [200, 230, 255],
    solid: true,
    id: 'ice',
    hardness: 1.5,
    destructible: true,
    falling: false
  },
  oil: {
    name: 'Oil',
    color: [20, 20, 20],
    solid: false,
    id: 'oil',
    hardness: 0,
    destructible: false,
    falling: true,
    flowSpeed: 1,
    flammable: true,
    burnTime: 300,
    temperature: 20
  },
  smoke: {
    name: 'Smoke',
    color: [100, 100, 100],
    solid: false,
    id: 'smoke',
    hardness: 0,
    destructible: false,
    falling: false,
    rises: true,
    lifetime: 40
  },
  ash: {
    name: 'Ash',
    color: [60, 60, 60],
    solid: true,
    id: 'ash',
    hardness: 0.1,
    destructible: true,
    falling: true
  },
  charcoal: {
    name: 'Charcoal',
    color: [30, 30, 30],
    solid: true,
    id: 'charcoal',
    hardness: 1,
    destructible: true,
    falling: true,
    flammable: true,
    burnTime: 200
  },
  wood: {
    name: 'Wood',
    color: [101, 67, 33],
    solid: true,
    id: 'wood',
    hardness: 2,
    destructible: true,
    falling: false,
    flammable: true
  },
  leaves: {
    name: 'Leaves',
    color: [50, 150, 50],
    solid: true,
    id: 'leaves',
    hardness: 0.2,
    destructible: true,
    falling: false,
    flammable: true
  },
  fern: {
    name: 'Fern',
    color: [60, 180, 60],
    solid: false,
    id: 'fern',
    hardness: 0.1,
    destructible: true,
    falling: false,
    flammable: true,
    blocksMovement: false
  },
  glass: {
    name: 'Glass',
    color: [200, 240, 255],
    solid: true,
    id: 'glass',
    hardness: 1,
    destructible: true,
    falling: false
  },
  bucket: {
    name: 'Bucket',
    color: [180, 180, 180],
    solid: true,
    id: 'bucket',
    hardness: 2,
    destructible: true,
    falling: true
  },
  grassSeed: {
    name: 'Grass Seed',
    color: [100, 200, 100],
    solid: true,
    id: 'grassSeed',
    hardness: 0.1,
    destructible: true,
    falling: true
  },
  plank: {
    name: 'Plank',
    color: [150, 120, 80],
    solid: true,
    id: 'plank',
    hardness: 1.5,
    destructible: true,
    falling: true,
    flammable: true
  }
};

// Material melting points and transformations
export const MATERIAL_TEMPERATURES = {
  iron: { meltPoint: 1400, meltsTo: 'moltenIron', byproduct: 'slag', byproductChance: 0.3 },
  gold: { meltPoint: 900, meltsTo: 'moltenGold', byproduct: 'slag', byproductChance: 0.2 },
  sand: { meltPoint: 950, meltsTo: 'glass', byproduct: null, byproductChance: 0 },
  stone: { meltPoint: 1800, meltsTo: 'lava', byproduct: null, byproductChance: 0 },
  gravel: { meltPoint: 1200, meltsTo: 'stone', byproduct: null, byproductChance: 0 },
  coal: { burnPoint: 400, burnsTo: 'charcoal', byproduct: null, byproductChance: 0 },
  water: { freezePoint: 0, freezesTo: 'ice', boilPoint: 100, boilsTo: 'steam' },
  ice: { meltPoint: 0, meltsTo: 'water' },
  snow: { meltPoint: 0, meltsTo: 'water' },
  packedSnow: { meltPoint: 0, meltsTo: 'water' },
  mud: { bakePoint: 200, bakesTo: 'mudstone' },
  dirt: { bakePoint: 600, bakesTo: 'scorchedDirt' }
};

// Flammable materials
export const FLAMMABLE_MATERIALS = {
  grass: { ignitionTemp: 300, burnTime: 30, spreadsTo: ['grass'], producesAsh: true, producesSmoke: true },
  coal: { ignitionTemp: 400, burnTime: 150, spreadsTo: [], producesAsh: true, producesSmoke: true },
  charcoal: { ignitionTemp: 350, burnTime: 200, spreadsTo: [], producesAsh: true, producesSmoke: true },
  wood: { ignitionTemp: 300, burnTime: 80, spreadsTo: ['wood', 'leaves'], producesAsh: true, producesSmoke: true },
  leaves: { ignitionTemp: 250, burnTime: 15, spreadsTo: ['leaves'], producesAsh: true, producesSmoke: true },
  fern: { ignitionTemp: 280, burnTime: 10, spreadsTo: [], producesAsh: true, producesSmoke: true },
  plank: { ignitionTemp: 300, burnTime: 60, spreadsTo: ['wood', 'plank'], producesAsh: true, producesSmoke: true },
  oil: { ignitionTemp: 100, burnTime: 500, spreadsTo: ['oil'], producesAsh: false, producesSmoke: true }
};

// Biome requirements (for validation) - adjusted for structured generation
export const BIOME_REQUIREMENTS = {
  grass: { minRequired: 500 },
  sand: { minRequired: 500 },
  snow: { minRequired: 200 },
  stone: { minRequired: 5000 },
  coal: { minRequired: 30 },
  iron: { minRequired: 20 },
  gold: { minRequired: 10 }
};

export function getMaterial(materialId) {
  return MATERIALS[materialId] || MATERIALS.air;
}

export function validateWorld(materialCounts) {
  for (const [material, req] of Object.entries(BIOME_REQUIREMENTS)) {
    const count = materialCounts[material] || 0;
    if (count < req.minRequired) {
      return {
        valid: false,
        missing: material,
        has: count,
        needs: req.minRequired
      };
    }
  }
  
  return { valid: true };
}