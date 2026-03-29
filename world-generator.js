import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';
import { CaveGenerator } from './cave-generator.js';
import { FeatureGenerator } from './feature-generator.js';

// Seeded random number generator
class SeededRandom {
  constructor(seed) {
    this.seed = seed;
  }
  
  next() {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
}

export class WorldGenerator {
  constructor(width, height, seed = Math.random()) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    this.random = new SeededRandom(Math.floor(seed * 1000000));
    
    // Create multiple noise functions with different seeds
    this.surfaceNoise = createNoise2D(() => this.random.next());
    this.caveNoise1 = createNoise2D(() => this.random.next());
    this.caveNoise2 = createNoise2D(() => this.random.next());
    this.biomeNoise = createNoise2D(() => this.random.next());
    this.detailNoise = createNoise2D(() => this.random.next());
    this.oreNoise = createNoise2D(() => this.random.next());
    this.glacierNoise = createNoise2D(() => this.random.next());
    
    this.caveGenerator = new CaveGenerator(
      width, 
      height, 
      this.detailNoise, 
      this.caveNoise1, 
      this.caveNoise2
    );
    this.featureGenerator = new FeatureGenerator(this);
  }
  
  // Define biome regions (Terraria-style layout)
  getBiomeAtX(x) {
    const oceanWidth = Math.floor(this.width * 0.075); // 7.5% each side for ocean
    const innerWidth = this.width - (oceanWidth * 2);
    
    if (x < oceanWidth) {
      return 'ocean';
    } else if (x >= this.width - oceanWidth) {
      return 'ocean';
    } else {
      // Middle section divided into biomes
      const localX = x - oceanWidth;
      const section = localX / innerWidth;
      
      if (section < 0.2) {
        return 'snow';
      } else if (section < 0.4) {
        return 'forest';
      } else if (section < 0.6) {
        return 'plains';
      } else if (section < 0.8) {
        return 'forest';
      } else {
        return 'desert';
      }
    }
  }
  
  // Generate surface height profile with biome-specific heights
  generateSurfaceHeights() {
    const heights = [];
    const waterLevel = Math.floor(this.height * 0.35);
    const oceanWidth = Math.floor(this.width * 0.075);
    const centerX = this.width / 2;
    
    for (let x = 0; x < this.width; x++) {
      const biome = this.getBiomeAtX(x);
      
      let value = 0;
      let amplitude = 1;
      let frequency = 1;
      let maxValue = 0;
      
      // Multiple octaves for varied terrain
      for (let i = 0; i < 4; i++) {
        const sample = (x / this.width) * frequency * 2;
        value += this.surfaceNoise(sample, 0) * amplitude;
        maxValue += amplitude;
        
        amplitude *= 0.5;
        frequency *= 2;
      }
      
      value = (value / maxValue + 1) / 2;
      
      // Calculate distance-based elevation multiplier (island effect)
      let elevationMultiplier = 1.0;
      const distFromCenter = Math.abs(x - centerX);
      const maxDistFromCenter = this.width / 2;
      
      // Start tapering when approaching ocean zones
      const taperStart = maxDistFromCenter - oceanWidth - 120; // Start taper 120px before ocean
      if (distFromCenter > taperStart) {
        const taperProgress = (distFromCenter - taperStart) / (maxDistFromCenter - taperStart);
        // Smooth cubic falloff for natural island slope
        elevationMultiplier = 1.0 - (taperProgress * taperProgress * taperProgress);
      }
      
      // Define biome-specific height generators
      const getBiomeHeight = (b, v) => {
        if (b === 'ocean') return waterLevel + Math.floor(v * 30) + 20;
        if (b === 'desert') return waterLevel - Math.floor((v * 15 + 5) * elevationMultiplier);
        if (b === 'snow') return waterLevel - Math.floor((v * 40 + 20) * elevationMultiplier);
        if (b === 'plains') return waterLevel - Math.floor((v * 10 + 5) * elevationMultiplier);
        return waterLevel - Math.floor((v * 25 + 10) * elevationMultiplier); // forest
      };

      // Determine blending weights
      const blendDist = 120;
      let primaryBiome = biome;
      let secondaryBiome = null;
      let blendWeight = 1.0;

      // Find distance to biome boundaries
      const innerWidthDist = this.width - (oceanWidth * 2);
      
      if (x >= oceanWidth && x < this.width - oceanWidth) {
        const localX = x - oceanWidth;
        const sectionLength = innerWidthDist / 5; // 5 land biome sections
        const sectionIndex = localX / sectionLength;
        const distToPrev = (localX % sectionLength);
        const distToNext = sectionLength - distToPrev;
        
        if (distToPrev < blendDist) {
          blendWeight = 0.5 + (distToPrev / blendDist) * 0.5;
          const biomes = ['snow', 'forest', 'plains', 'forest', 'desert'];
          const idx = Math.floor(sectionIndex);
          secondaryBiome = biomes[Math.max(0, idx - 1)];
          if (idx === 0) secondaryBiome = 'ocean';
        } else if (distToNext < blendDist) {
          blendWeight = 0.5 + (distToNext / blendDist) * 0.5;
          const biomes = ['snow', 'forest', 'plains', 'forest', 'desert'];
          const idx = Math.floor(sectionIndex);
          secondaryBiome = biomes[Math.min(4, idx + 1)];
          if (idx === 4) secondaryBiome = 'ocean';
        }
      } else if (x < oceanWidth) {
        const distToNext = oceanWidth - x;
        if (distToNext < blendDist) {
          blendWeight = 0.5 + (distToNext / blendDist) * 0.5;
          secondaryBiome = 'snow';
        }
      } else {
        const distToPrev = x - (this.width - oceanWidth);
        if (distToPrev < blendDist) {
          blendWeight = 0.5 + (distToPrev / blendDist) * 0.5;
          secondaryBiome = 'desert';
        }
      }

      let surfaceY;
      if (secondaryBiome && blendWeight < 1.0) {
        const h1 = getBiomeHeight(primaryBiome, value);
        const h2 = getBiomeHeight(secondaryBiome, value);
        
        // Smoothstep interpolation
        const t = (blendWeight - 0.5) * 2;
        const smoothT = t * t * (3 - 2 * t);
        
        surfaceY = Math.floor(h2 + (h1 - h2) * smoothT);
      } else {
        surfaceY = getBiomeHeight(primaryBiome, value);
      }
      
      heights.push({ y: surfaceY, biome, waterLevel });
    }
    
    // Smooth the surface heights to remove micro bumps
    const smoothed = [];
    const smoothWindow = 8; // Reduced since we're blending heights organically
    
    for (let x = 0; x < this.width; x++) {
      let sum = 0;
      let count = 0;
      
      for (let dx = -smoothWindow; dx <= smoothWindow; dx++) {
        const nx = x + dx;
        if (nx >= 0 && nx < this.width) {
          sum += heights[nx].y;
          count++;
        }
      }
      
      smoothed.push({
        y: Math.floor(sum / count),
        biome: heights[x].biome,
        waterLevel: heights[x].waterLevel
      });
    }
    
    return smoothed;
  }
  
  // Generate base solid/air map with water
  generateBaseLayer(surfaceHeights) {
    const layer = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        const { y: surfaceY, waterLevel } = surfaceHeights[x];
        
        // Solid below surface
        const isSolid = y >= surfaceY;
        row.push(isSolid ? 1 : 0);
      }
      layer.push(row);
    }
    
    return layer;
  }
  
  // Generate cave systems using worm-like tunnels
  generateCaves(baseLayer, surfaceHeights) {
    return this.caveGenerator.generateCaves(baseLayer, surfaceHeights);
  }
  
  // removed carveCaveWorm() - moved to CaveGenerator
  
  // Determine material type based on depth and biome
  generateMaterialMap(solidMap, surfaceHeights) {
    const materials = [];
    const stoneDepth = 80;
    const deepStoneDepth = 500;
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        const { y: surfaceY, waterLevel } = surfaceHeights[x];
        const depth = y - surfaceY;
        
        // Use smoother, larger-scale noise for depth variation
        const depthVariation = this.detailNoise(x * 0.015, y * 0.015) * 15;
        const variedDepth = depth + depthVariation;
        
        // Warp the X coordinate for biome lookup to create organic, non-vertical boundaries
        // Scale the warp by depth so the surface materials strictly match the terrain biome
        const warpFactor = Math.min(1, Math.max(0, depth / 40)); 
        const biomeWarp = Math.floor(this.biomeNoise(x * 0.01, y * 0.02) * 150 * warpFactor);
        const warpedX = Math.max(0, Math.min(this.width - 1, x + biomeWarp));
        const biome = surfaceHeights[warpedX].biome;
        
        let material = 'air';
        
        if (!solidMap[y][x]) {
          // Air or water - only place water at surface level in ocean biomes
          if (biome === 'ocean' && y >= waterLevel && y < surfaceY) {
            material = 'water';
          } else {
            // Caves and underground air remain air
            material = 'air';
          }
        } else {
          // Underground material with smoother transitions
          // Use larger-scale noise to reduce checkerboarding
          const surfaceNoise = this.detailNoise(x * 0.05, y * 0.05);
          const biomeNoise = this.biomeNoise(x * 0.02, y * 0.02);
          
          if (variedDepth < 3 + surfaceNoise * 2) {
            // Surface layer
            if (biome === 'ocean' || biome === 'desert') {
              material = 'sand';
            } else if (biome === 'snow') {
              material = 'snow';
            } else {
              material = 'grass';
            }
          } else if (variedDepth < 8 + surfaceNoise * 4) {
            // Sub-surface with gradual transition
            if (biome === 'desert' || biome === 'ocean') {
              material = 'sand';
            } else if (biome === 'snow') {
              material = biomeNoise > 0.2 ? 'snow' : 'packedSnow';
            } else if (biome === 'plains') {
              material = biomeNoise > 0.2 ? 'dirt' : 'packedDirt';
            } else {
              material = 'dirt';
            }
          } else if (variedDepth < stoneDepth + biomeNoise * 12) {
            // Underground transition zone - use biome noise for larger patches
            if (biome === 'desert') {
              material = biomeNoise > 0.3 ? 'sand' : 'sandstone';
            } else if (biome === 'snow') {
              material = biomeNoise > 0.4 ? 'snow' : 'packedSnow';
            } else if (biome === 'plains') {
              material = biomeNoise > 0.5 ? 'packedDirt' : 'stone';
            } else {
              material = biomeNoise > 0.5 ? 'dirt' : 'stone';
            }
          } else if (variedDepth < deepStoneDepth + surfaceNoise * 15) {
            if (biome === 'desert') {
              material = 'sandstone';
            } else if (biome === 'snow') {
              material = 'packedSnow';
            } else {
              material = 'stone';
            }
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
  
  // Refine ocean edges with beach tapering
  refineOceanEdges(materialMap, surfaceHeights) {
    const oceanWidth = Math.floor(this.width * 0.075);
    const beachWidth = 25;
    
    for (let x = 0; x < this.width; x++) {
      const { y: surfaceY, biome } = surfaceHeights[x];
      
      // Use noise for natural beach variation
      const beachNoise = this.detailNoise(x * 0.1, surfaceY * 0.1);
      
      // Left ocean edge
      if (x >= oceanWidth - beachWidth && x < oceanWidth + 5) {
        const distFromEdge = x - (oceanWidth - beachWidth);
        const beachDepth = Math.floor((8 + beachNoise * 3) * (1 - distFromEdge / beachWidth));
        
        for (let y = surfaceY; y < surfaceY + Math.max(beachDepth, 3); y++) {
          if (y >= 0 && y < this.height && materialMap[y][x] !== 'air' && materialMap[y][x] !== 'water') {
            materialMap[y][x] = 'sand';
          }
        }
      }
      
      // Right ocean edge
      const rightOceanStart = this.width - oceanWidth;
      if (x >= rightOceanStart - 5 && x < rightOceanStart + beachWidth) {
        const distFromEdge = (rightOceanStart + beachWidth) - x;
        const beachDepth = Math.floor((8 + beachNoise * 3) * (1 - distFromEdge / beachWidth));
        
        for (let y = surfaceY; y < surfaceY + Math.max(beachDepth, 3); y++) {
          if (y >= 0 && y < this.height && materialMap[y][x] !== 'air' && materialMap[y][x] !== 'water') {
            materialMap[y][x] = 'sand';
          }
        }
      }
    }
    
    return materialMap;
  }
  
  // Blend surface geology between biomes
  refineSurfaceTransitions(materialMap, surfaceHeights) {
    const blendWidth = 60; // Wider surface blending
    
    // Find all biome boundaries
    const boundaries = [];
    for (let x = 1; x < this.width; x++) {
      if (surfaceHeights[x].biome !== surfaceHeights[x - 1].biome) {
        boundaries.push({
          x: x,
          leftBiome: surfaceHeights[x - 1].biome,
          rightBiome: surfaceHeights[x].biome
        });
      }
    }
    
    // Apply organic dithering around boundaries
    for (const boundary of boundaries) {
      const startX = Math.max(0, boundary.x - blendWidth);
      const endX = Math.min(this.width - 1, boundary.x + blendWidth);
      
      for (let x = startX; x <= endX; x++) {
        const { y: surfaceY } = surfaceHeights[x];
        const transitionDepth = 30 + Math.floor(this.detailNoise(x * 0.05, 0) * 10);
        
        for (let y = surfaceY; y < surfaceY + transitionDepth; y++) {
          if (y >= 0 && y < this.height && materialMap[y][x] !== 'air' && materialMap[y][x] !== 'water') {
            const current = materialMap[y][x];
            
            // Dist goes from -1 (left edge) to 1 (right edge)
            const distFromBoundary = (x - boundary.x) / blendWidth;
            
            // Generate a noise value between -1 and 1
            const noiseVal = this.detailNoise(x * 0.1, y * 0.1);
            
            let shouldSwap = false;
            if (distFromBoundary < 0) {
              // On left side, mix right biome materials as we get closer to boundary (dist = 0)
              if (noiseVal > -distFromBoundary - 0.2) shouldSwap = true;
            } else {
              // On right side, mix left biome materials as we get closer to boundary (dist = 0)
              if (noiseVal < -distFromBoundary + 0.2) shouldSwap = true;
            }
            
            if (shouldSwap) {
              const targetBiome = distFromBoundary < 0 ? boundary.rightBiome : boundary.leftBiome;
              const depthFactor = y - surfaceY;
              
              let newMat = current;
              
              // Select appropriate material based on target biome and depth
              if (depthFactor < 4) {
                if (targetBiome === 'desert' || targetBiome === 'ocean') newMat = 'sand';
                else if (targetBiome === 'snow') newMat = 'snow';
                else newMat = 'grass';
              } else if (depthFactor < 12) {
                if (targetBiome === 'desert' || targetBiome === 'ocean') newMat = 'sand';
                else if (targetBiome === 'snow') newMat = 'packedSnow';
                else if (targetBiome === 'plains') newMat = 'dirt';
                else newMat = 'dirt';
              } else {
                if (targetBiome === 'desert') newMat = 'sandstone';
                else if (targetBiome === 'snow') newMat = 'packedSnow';
                else if (targetBiome === 'plains') newMat = 'packedDirt';
                else newMat = 'stone';
              }
              
              // Safe replacement list to avoid messing up ores or caves
              const surfaceMats = ['grass', 'dirt', 'sand', 'snow', 'packedSnow', 'packedDirt', 'sandstone', 'stone'];
              if (surfaceMats.includes(current)) {
                materialMap[y][x] = newMat;
              }
            }
          }
        }
      }
    }
    
    return materialMap;
  }
  
  // removed addGlaciers() - moved to FeatureGenerator
  // removed addHellBiome() - moved to FeatureGenerator
  // removed addConvexBiome() - moved to FeatureGenerator
  // removed addGemstoneCaves() - moved to FeatureGenerator
  // removed addOres() - moved to FeatureGenerator
  // removed generatePlants() - moved to FeatureGenerator
  // removed placeTree() - moved to FeatureGenerator
  // removed placeFern() - moved to FeatureGenerator
  // removed placeOreVein() - moved to FeatureGenerator

  addGlaciers(materialMap, surfaceHeights) {
    return this.featureGenerator.addGlaciers(materialMap, surfaceHeights);
  }

  addHellBiome(materialMap) {
    return this.featureGenerator.addHellBiome(materialMap);
  }

  addConvexBiome(materialMap, surfaceHeights) {
    return this.featureGenerator.addConvexBiome(materialMap, surfaceHeights);
  }

  addGemstoneCaves(materialMap, surfaceHeights) {
    return this.featureGenerator.addGemstoneCaves(materialMap, surfaceHeights);
  }

  addOres(materialMap) {
    return this.featureGenerator.addOres(materialMap);
  }

  generatePlants(materialMap, surfaceHeights) {
    return this.featureGenerator.generatePlants(materialMap, surfaceHeights);
  }
}