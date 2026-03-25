import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';

export class WorldGenerator {
  constructor(width, height, seed = Math.random()) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    
    // Create multiple noise functions for different purposes
    this.surfaceNoise = createNoise2D(() => this.seed);
    this.caveNoise = createNoise2D(() => this.seed * 2);
    this.biomeNoise = createNoise2D(() => this.seed * 3);
    this.detailNoise = createNoise2D(() => this.seed * 4);
    this.oreNoise = createNoise2D(() => this.seed * 5);
  }
  
  // Generate surface height profile
  generateSurfaceHeights() {
    const heights = [];
    
    for (let x = 0; x < this.width; x++) {
      let value = 0;
      let amplitude = 1;
      let frequency = 1;
      let maxValue = 0;
      
      // Multiple octaves for varied terrain
      for (let i = 0; i < 4; i++) {
        const sample = (x / this.width) * frequency * 3;
        value += this.surfaceNoise(sample, 0) * amplitude;
        maxValue += amplitude;
        
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      // Normalize and map to height range (around middle of world)
      value = (value / maxValue + 1) / 2;
      const surfaceY = Math.floor(this.height * 0.3 + value * this.height * 0.2);
      heights.push(surfaceY);
    }
    
    return heights;
  }
  
  // Generate base solid/air map
  generateBaseLayer(surfaceHeights) {
    const layer = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        const surfaceY = surfaceHeights[x];
        const isSolid = y >= surfaceY;
        row.push(isSolid ? 1 : 0);
      }
      layer.push(row);
    }
    
    return layer;
  }
  
  // Generate cave systems
  generateCaves(baseLayer) {
    const caveLayer = baseLayer.map(row => [...row]);
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!baseLayer[y][x]) continue; // Skip air
        
        // Cave generation with multiple octaves
        let caveValue = 0;
        let amplitude = 1;
        let frequency = 1;
        let maxValue = 0;
        
        for (let i = 0; i < 3; i++) {
          const sampleX = (x / this.width) * frequency * 10;
          const sampleY = (y / this.height) * frequency * 10;
          
          caveValue += this.caveNoise(sampleX, sampleY) * amplitude;
          maxValue += amplitude;
          
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        caveValue = (caveValue / maxValue + 1) / 2;
        
        // Create caves based on threshold - tighter threshold = fewer caves
        // Deeper = slightly more caves
        const depthFactor = Math.max(0, (y - this.height * 0.3) / (this.height * 0.7));
        const caveThreshold = 0.35 + depthFactor * 0.05;
        
        if (caveValue < caveThreshold) {
          caveLayer[y][x] = 0; // Air
        }
      }
    }
    
    return caveLayer;
  }
  
  // Generate biome map based on surface position
  generateBiomeMap(surfaceHeights) {
    const biomes = [];
    
    for (let x = 0; x < this.width; x++) {
      // Sample biome noise for variation
      const biomeValue = (this.biomeNoise(x / this.width * 2, 0) + 1) / 2;
      const tempValue = (this.biomeNoise(x / this.width * 1.5, 100) + 1) / 2;
      
      biomes.push({
        moisture: biomeValue,
        temperature: tempValue
      });
    }
    
    return biomes;
  }
  
  // Determine material type based on depth and biome
  generateMaterialMap(solidMap, surfaceHeights, biomeData) {
    const materials = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        const surfaceY = surfaceHeights[x];
        const depth = y - surfaceY;
        const biome = biomeData[x];
        
        let material = 'air';
        
        if (solidMap[y][x]) {
          if (depth < 0) {
            material = 'air';
          } else if (depth < 3) {
            // Surface layer - depends on biome
            if (biome.temperature > 0.7 && biome.moisture < 0.3) {
              material = 'sand';
            } else if (biome.temperature < 0.3) {
              material = 'snow';
            } else if (biome.moisture > 0.5) {
              material = 'grass';
            } else {
              material = 'dirt';
            }
          } else if (depth < 8) {
            material = 'dirt';
          } else if (depth < 50) {
            material = 'stone';
          } else {
            material = 'deepstone';
          }
        }
        
        row.push(material);
      }
      materials.push(row);
    }
    
    return materials;
  }
  
  // Add ore deposits
  addOres(materialMap) {
    const oreMap = materialMap.map(row => [...row]);
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const material = materialMap[y][x];
        
        if (material === 'stone' || material === 'deepstone') {
          // Multiple octaves for natural ore distribution
          let oreValue = 0;
          let amplitude = 1;
          let frequency = 1;
          let maxValue = 0;
          
          for (let i = 0; i < 3; i++) {
            oreValue += this.oreNoise(x * frequency * 0.8, y * frequency * 0.8) * amplitude;
            maxValue += amplitude;
            amplitude *= 0.6;
            frequency *= 2.3;
          }
          
          oreValue = (oreValue / maxValue + 1) / 2;
          
          // Add detail noise for vein-like patterns
          const detailValue = (this.detailNoise(x * 1.5, y * 1.5) + 1) / 2;
          oreValue = oreValue * 0.7 + detailValue * 0.3;
          
          if (material === 'deepstone') {
            if (oreValue > 0.88) oreMap[y][x] = 'diamond';
            else if (oreValue > 0.79) oreMap[y][x] = 'gold';
          } else {
            if (oreValue > 0.92) oreMap[y][x] = 'gold';
            else if (oreValue > 0.84) oreMap[y][x] = 'iron';
            else if (oreValue > 0.76) oreMap[y][x] = 'coal';
          }
        }
      }
    }
    
    return oreMap;
  }
}