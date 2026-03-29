import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';
import { CaveGenerator } from './cave-generator.js';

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
      
      let surfaceY;
      if (biome === 'ocean') {
        // Ocean floor below water
        surfaceY = waterLevel + Math.floor(value * 30) + 20;
      } else if (biome === 'desert') {
        // Flatter desert terrain with island slope
        const baseHeight = value * 15 + 5;
        surfaceY = waterLevel - Math.floor(baseHeight * elevationMultiplier);
      } else if (biome === 'snow') {
        // Higher mountains with island slope
        const baseHeight = value * 40 + 20;
        surfaceY = waterLevel - Math.floor(baseHeight * elevationMultiplier);
      } else if (biome === 'plains') {
        // Flatter plains with island slope
        const baseHeight = value * 10 + 5;
        surfaceY = waterLevel - Math.floor(baseHeight * elevationMultiplier);
      } else {
        // Forest - rolling hills with island slope
        const baseHeight = value * 25 + 10;
        surfaceY = waterLevel - Math.floor(baseHeight * elevationMultiplier);
      }
      
      heights.push({ y: surfaceY, biome, waterLevel });
    }
    
    // Smooth the surface heights to remove hard edges
    const smoothed = [];
    const smoothWindow = 15; // Larger smooth window for gentler slopes
    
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
        const { y: surfaceY, biome, waterLevel } = surfaceHeights[x];
        const depth = y - surfaceY;
        
        // Use smoother, larger-scale noise for depth variation
        const depthVariation = this.detailNoise(x * 0.015, y * 0.015) * 15;
        const variedDepth = depth + depthVariation;
        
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
    const blendWidth = 30;
    
    for (let x = 1; x < this.width - 1; x++) {
      const { y: surfaceY, biome } = surfaceHeights[x];
      const prevBiome = surfaceHeights[x - 1].biome;
      const nextBiome = surfaceHeights[x + 1].biome;
      
      // Detect biome boundaries
      if (biome !== prevBiome || biome !== nextBiome) {
        const transitionDepth = 15;
        
        // Use noise for smoother transitions
        const transitionNoise = this.detailNoise(x * 0.08, surfaceY * 0.08);
        
        for (let y = surfaceY; y < surfaceY + transitionDepth; y++) {
          if (y >= 0 && y < this.height) {
            const current = materialMap[y][x];
            const depthFactor = (y - surfaceY) / transitionDepth;
            
            // Blend materials at boundaries using noise instead of random
            if (current === 'grass' && (prevBiome === 'desert' || nextBiome === 'desert')) {
              if (transitionNoise > 0.5 - depthFactor * 0.3) materialMap[y][x] = 'sand';
            } else if (current === 'grass' && (prevBiome === 'snow' || nextBiome === 'snow')) {
              if (transitionNoise > 0.6 - depthFactor * 0.2) materialMap[y][x] = 'snow';
            } else if (current === 'sand' && (prevBiome !== 'desert' && prevBiome !== 'ocean' && nextBiome !== 'ocean' && nextBiome !== 'desert')) {
              if (transitionNoise > 0.55 - depthFactor * 0.25) materialMap[y][x] = 'dirt';
            } else if (current === 'snow' && (prevBiome !== 'snow' && nextBiome !== 'snow')) {
              if (transitionNoise > 0.5 - depthFactor * 0.3) materialMap[y][x] = 'grass';
            }
          }
        }
      }
    }
    
    return materialMap;
  }
  
  // Carve custom circular glaciary biomes
  addGlaciers(materialMap, surfaceHeights) {
    const numGlaciers = 1 + Math.floor(this.random.next() * 2);
    
    for (let i = 0; i < numGlaciers; i++) {
      const x = Math.floor(this.width * 0.075 + this.random.next() * this.width * 0.85);
      const surfaceY = surfaceHeights[x].y;
      
      const deepStoneY = surfaceY + 500;
      const minY = surfaceY + 150;
      const maxY = Math.min(this.height - 150, deepStoneY - 50);
      
      const y = minY + Math.floor(this.random.next() * Math.max(1, (maxY - minY)));
      
      const radius = 180 + Math.floor(this.random.next() * 120);
      
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const dist = Math.sqrt(dx*dx + dy*dy);
          const noise = this.glacierNoise((x+dx)*0.03, (y+dy)*0.03) * 20;
          const effectiveRadius = radius + noise;
          
          if (dist <= effectiveRadius) {
            const px = x + dx;
            const py = y + dy;
            
            if (px >= 0 && px < this.width && py >= 0 && py < this.height) {
              if (py < surfaceHeights[px].y + 30) continue; // Don't breach surface
              
              // Custom cavern structure inside the glacier
              const cavernNoise1 = this.caveNoise1(px * 0.02, py * 0.02);
              const isCavern = dist < effectiveRadius * 0.8 && cavernNoise1 > 0.1;
              
              if (isCavern) {
                materialMap[py][px] = 'air';
              } else {
                if (dist < effectiveRadius * 0.5) {
                  materialMap[py][px] = 'packedSnow';
                } else {
                  materialMap[py][px] = 'ice';
                }
              }
            }
          }
        }
      }
    }
    
    return materialMap;
  }

  // Generate Hell biome at the bottom of the world
  addHellBiome(materialMap) {
    const hellStartY = this.height - 250;
    const hellTopCrust = this.height - 200;
    const hellBottomCrust = this.height - 50;
    const lavaLevel = this.height - 90;

    for (let y = hellStartY; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        // 1. Transition into hell (replaces deepstone with hellstone gradually)
        if (y < hellTopCrust) {
          const depthFactor = (y - hellStartY) / (hellTopCrust - hellStartY);
          const noiseVal = this.detailNoise(x * 0.05, y * 0.05);
          if (noiseVal < depthFactor - 0.3) {
            if (materialMap[y][x] !== 'air' && materialMap[y][x] !== 'water') {
              materialMap[y][x] = 'hellstone';
            }
          }
          continue;
        }

        // 2. Bottom crust
        if (y >= hellBottomCrust) {
          const noiseVal = this.detailNoise(x * 0.05, y * 0.05);
          if (y > hellBottomCrust + 10 || noiseVal > -0.2) {
            materialMap[y][x] = 'hellstone';
            continue;
          }
        }

        // 3. Top crust
        if (y < hellTopCrust + 20) {
          const noiseVal = this.detailNoise(x * 0.05, y * 0.05);
          if (y < hellTopCrust + 5 || noiseVal > -0.2) {
            materialMap[y][x] = 'hellstone';
            continue;
          }
        }

        // 4. Middle cavern
        const n1 = this.caveNoise1(x * 0.015, y * 0.015);
        const n2 = this.caveNoise2(x * 0.05, y * 0.05);

        if (n1 + n2 * 0.4 > 0) {
          // Open space
          if (y > lavaLevel) {
            materialMap[y][x] = 'lava';
          } else {
            materialMap[y][x] = 'air';
          }
        } else {
          // Solid hellstone pillars
          materialMap[y][x] = 'hellstone';
        }
      }
    }

    return materialMap;
  }

  // Add ore deposits in veins
  addOres(materialMap) {
    const oreMap = materialMap.map(row => [...row]);
    
    // Generate ore veins - increased counts
    const numVeins = {
      coal: 60,
      iron: 45,
      gold: 30,
      diamond: 15,
      rubyOre: 12,
      sapphireOre: 12,
      emeraldOre: 12,
      amethystOre: 12,
      topazOre: 12
    };
    
    for (const [oreType, count] of Object.entries(numVeins)) {
      for (let i = 0; i < count; i++) {
        const x = Math.floor(Math.random() * this.width);
        let y;
        
        // Depth restrictions for ores
        if (oreType === 'coal') {
          y = Math.floor(this.height * 0.4 + Math.random() * this.height * 0.3);
        } else if (oreType === 'iron') {
          y = Math.floor(this.height * 0.5 + Math.random() * this.height * 0.3);
        } else if (oreType === 'gold') {
          y = Math.floor(this.height * 0.6 + Math.random() * this.height * 0.25);
        } else if (oreType === 'diamond') {
          y = Math.floor(this.height * 0.75 + Math.random() * this.height * 0.2);
        } else {
          y = Math.floor(this.height * 0.65 + Math.random() * this.height * 0.3);
        }
        
        this.placeOreVein(oreMap, x, y, oreType);
      }
    }
    
    return oreMap;
  }
  
  // Generate trees and plants on surface
  generatePlants(materialMap, surfaceHeights) {
    const plantMap = materialMap.map(row => [...row]);
    
    // Trees on grass and dirt only
    for (let x = 0; x < this.width; x++) {
      const { y: surfaceY, biome } = surfaceHeights[x];
      const surfaceMat = plantMap[surfaceY]?.[x];
      
      // Skip oceans and unsuitable biomes
      if (biome === 'ocean') continue;
      
      // Only spawn trees on stable, grass/dirt ground
      let treeChance = 0;
      if ((biome === 'forest' || biome === 'plains') && (surfaceMat === 'grass' || surfaceMat === 'dirt')) {
        // Check that there's solid ground (not floating)
        let hasStableGround = false;
        for (let checkY = surfaceY + 1; checkY < Math.min(this.height, surfaceY + 5); checkY++) {
          const below = plantMap[checkY]?.[x];
          if (below === 'stone' || below === 'dirt' || below === 'grass') {
            hasStableGround = true;
            break;
          }
        }
        
        if (hasStableGround) {
          treeChance = biome === 'plains' ? 0.005 : 0.02; // Fewer trees on plains
        }
      }
      // Trees do NOT spawn on snow
      
      if (Math.random() < treeChance) {
        this.placeTree(plantMap, x, surfaceY, biome);
      }
      
      // Ferns on stone - much more common
      if ((surfaceMat === 'stone' || surfaceMat === 'sandstone' || surfaceMat === 'packedDirt') && Math.random() < 0.15) {
        this.placeFern(plantMap, x, surfaceY);
      }
      
      // Small plants on grass - much more common
      if (surfaceMat === 'grass' && Math.random() < 0.25) {
        this.placeFern(plantMap, x, surfaceY);
      }
    }
    
    return plantMap;
  }
  
  // Place a procedural tree
  placeTree(map, x, baseY, biome) {
    // Tree parameters - doubled height, 3-pixel wide trunk
    const trunkHeight = 32 + Math.floor(Math.random() * 24);
    const canopyRadius = 6 + Math.floor(Math.random() * 4);
    const trunkWidth = 3;
    
    // Check if there's space
    if (baseY - trunkHeight - canopyRadius < 0) return;
    if (x - 1 < 0 || x + 1 >= this.width) return;
    if (x - canopyRadius < 0 || x + canopyRadius >= this.width) return;
    
    // Place trunk (3 pixels wide)
    for (let dy = 0; dy < trunkHeight; dy++) {
      const ty = baseY - dy;
      if (ty >= 0 && ty < this.height) {
        map[ty][x - 1] = 'wood';
        map[ty][x] = 'wood';
        map[ty][x + 1] = 'wood';
      }
    }
    
    // Place canopy (circular leaves)
    const canopyY = baseY - trunkHeight;
    for (let dy = -canopyRadius; dy <= canopyRadius; dy++) {
      for (let dx = -canopyRadius; dx <= canopyRadius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // Create rounded canopy with noise
        const noiseVal = this.detailNoise((x + dx) * 0.3, (canopyY + dy) * 0.3);
        const maxDist = canopyRadius + noiseVal * 1.5;
        
        if (dist <= maxDist) {
          const lx = x + dx;
          const ly = canopyY + dy;
          
          if (lx >= 0 && lx < this.width && ly >= 0 && ly < this.height) {
            // Don't overwrite trunk
            if (map[ly][lx] !== 'wood') {
              map[ly][lx] = 'leaves';
            }
          }
        }
      }
    }
  }
  
  // Place a small fern
  placeFern(map, x, y) {
    // Simple 1-3 block tall fern
    const height = 1 + Math.floor(Math.random() * 3);
    
    for (let dy = 0; dy < height; dy++) {
      const fy = y - dy - 1;
      if (fy >= 0 && fy < this.height && map[fy][x] === 'air') {
        map[fy][x] = 'fern';
      }
    }
  }
  
  // Place an ore vein with organic clustering
  placeOreVein(map, startX, startY, oreType) {
    // Much larger vein sizes
    const veinSize = oreType === 'diamond' ? 20 : oreType === 'gold' ? 30 : 40;
    const spreadRadius = oreType === 'diamond' ? 8 : oreType === 'gold' ? 10 : 12;
    
    // Use a random walk to create organic vein shapes
    let x = startX;
    let y = startY;
    
    for (let i = 0; i < veinSize; i++) {
      // Place a small cluster at current position
      const clusterSize = 2 + Math.floor(Math.random() * 3);
      
      for (let j = 0; j < clusterSize; j++) {
        const cx = x + Math.floor((Math.random() - 0.5) * 4);
        const cy = y + Math.floor((Math.random() - 0.5) * 4);
        
        if (cx >= 0 && cx < this.width && cy >= 0 && cy < this.height) {
          const material = map[cy][cx];
          if (material === 'stone' || material === 'deepstone' || material === 'sandstone' || material === 'packedSnow' || material === 'packedDirt') {
            map[cy][cx] = oreType;
          }
        }
      }
      
      // Random walk to next position
      x += Math.floor((Math.random() - 0.5) * 6);
      y += Math.floor((Math.random() - 0.5) * 6);
      
      // Keep within spread radius
      x = Math.max(startX - spreadRadius, Math.min(startX + spreadRadius, x));
      y = Math.max(startY - spreadRadius, Math.min(startY + spreadRadius, y));
    }
  }
}