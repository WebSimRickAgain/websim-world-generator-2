export const BIOMES = {
  DEEP_OCEAN: {
    id: 0,
    name: 'Deep Ocean',
    color: [30, 58, 138],
    minRequired: 50,
    heightRange: [-1, 0.2],
    moistureRange: [0, 1],
    temperatureRange: [-1, 1]
  },
  OCEAN: {
    id: 1,
    name: 'Ocean',
    color: [59, 130, 246],
    minRequired: 100,
    heightRange: [0.2, 0.35],
    moistureRange: [0, 1],
    temperatureRange: [-1, 1]
  },
  BEACH: {
    id: 2,
    name: 'Beach',
    color: [251, 191, 36],
    minRequired: 30,
    heightRange: [0.35, 0.4],
    moistureRange: [0, 1],
    temperatureRange: [-1, 1]
  },
  PLAINS: {
    id: 3,
    name: 'Plains',
    color: [34, 197, 94],
    minRequired: 80,
    heightRange: [0.4, 0.55],
    moistureRange: [0.2, 0.6],
    temperatureRange: [0.3, 0.7]
  },
  FOREST: {
    id: 4,
    name: 'Forest',
    color: [22, 163, 74],
    minRequired: 60,
    heightRange: [0.4, 0.65],
    moistureRange: [0.5, 0.9],
    temperatureRange: [0.2, 0.8]
  },
  JUNGLE: {
    id: 5,
    name: 'Jungle',
    color: [20, 83, 45],
    minRequired: 40,
    heightRange: [0.4, 0.6],
    moistureRange: [0.7, 1],
    temperatureRange: [0.6, 1]
  },
  MOUNTAINS: {
    id: 6,
    name: 'Mountains',
    color: [120, 113, 108],
    minRequired: 50,
    heightRange: [0.65, 0.85],
    moistureRange: [0, 1],
    temperatureRange: [-1, 0.6]
  },
  SNOW: {
    id: 7,
    name: 'Snow',
    color: [243, 244, 246],
    minRequired: 40,
    heightRange: [0.5, 1],
    moistureRange: [0, 1],
    temperatureRange: [-1, 0.2]
  },
  DESERT: {
    id: 8,
    name: 'Desert',
    color: [252, 211, 77],
    minRequired: 50,
    heightRange: [0.4, 0.6],
    measureRange: [0, 0.3],
    temperatureRange: [0.7, 1]
  }
};

export function determineBiome(height, moisture, temperature) {
  // Height-based first
  if (height < 0.2) return BIOMES.DEEP_OCEAN;
  if (height < 0.35) return BIOMES.OCEAN;
  if (height < 0.4) return BIOMES.BEACH;
  
  // Temperature-based for high elevations
  if (height > 0.85 || temperature < 0.2) return BIOMES.SNOW;
  if (height > 0.65) return BIOMES.MOUNTAINS;
  
  // Moisture and temperature based for mid elevations
  if (temperature > 0.7 && moisture < 0.3) return BIOMES.DESERT;
  if (temperature > 0.6 && moisture > 0.7) return BIOMES.JUNGLE;
  if (moisture > 0.5) return BIOMES.FOREST;
  
  return BIOMES.PLAINS;
}

export function validateWorld(biomeCounts, totalTiles) {
  const biomeList = Object.values(BIOMES);
  
  for (const biome of biomeList) {
    const count = biomeCounts[biome.id] || 0;
    if (count < biome.minRequired) {
      return {
        valid: false,
        missing: biome.name,
        has: count,
        needs: biome.minRequired
      };
    }
  }
  
  return { valid: true };
}