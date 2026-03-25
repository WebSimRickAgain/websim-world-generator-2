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
    falling: false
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
  }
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