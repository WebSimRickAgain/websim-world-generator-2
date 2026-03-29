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

  // Add Convex Biome on the surface of Plains
  addConvexBiome(materialMap, surfaceHeights) {
    const plainsX = [];
    for (let x = 0; x < this.width; x++) {
      if (surfaceHeights[x].biome === 'plains') {
        plainsX.push(x);
      }
    }
    
    if (plainsX.length > 0) {
      const centerX = plainsX[Math.floor(this.random.next() * plainsX.length)];
      const surfaceY = surfaceHeights[centerX].y;
      const radius = 50 + Math.floor(this.random.next() * 30);
      
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= radius) {
            const px = centerX + dx;
            const py = surfaceY + dy;
            
            if (px >= 0 && px < this.width && py >= 0 && py < this.height) {
              // Protrude into the sky slightly, but mostly replace ground to form a dome
              if (materialMap[py][px] !== 'air' || dy >= -radius * 0.6) {
                materialMap[py][px] = Math.random() > 0.5 ? 'static' : 'noise';
              }
            }
          }
        }
      }
    }
    
    return materialMap;
  }

  // Add gemstone caves in plains underground
  addGemstoneCaves(materialMap, surfaceHeights) {
    const numGemCaves = 2 + Math.floor(this.random.next() * 3);
    const gemTypes = ['rubyOre', 'sapphireOre', 'emeraldOre', 'amethystOre', 'topazOre'];

    // Collect all valid plains X coordinates
    const plainsX = [];
    for (let x = 0; x < this.width; x++) {
      if (surfaceHeights[x].biome === 'plains') {
        plainsX.push(x);
      }
    }

    if (plainsX.length > 0) {
      for (let i = 0; i < numGemCaves; i++) {
        const centerX = plainsX[Math.floor(this.random.next() * plainsX.length)];
        const surfaceY = surfaceHeights[centerX].y;
        
        const minY = surfaceY + 100;
        const maxY = this.height - 300; // Above hell
        
        if (maxY <= minY) continue;
        
        const centerY = minY + Math.floor(this.random.next() * (maxY - minY));
        const radius = 80 + Math.floor(this.random.next() * 80);
        
        for (let y = centerY - radius; y <= centerY + radius; y++) {
          for (let x = centerX - radius; x <= centerX + radius; x++) {
            if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
              const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
              const noise = this.detailNoise(x * 0.05, y * 0.05) * 20;
              
              if (dist <= radius + noise) {
                const currentMat = materialMap[y][x];
                
                if (currentMat === 'stone' || currentMat === 'deepstone' || currentMat === 'packedDirt') {
                  // Check if exposed to air
                  let exposed = false;
                  for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                      if (dx === 0 && dy === 0) continue;
                      if (x + dx >= 0 && x + dx < this.width && y + dy >= 0 && y + dy < this.height) {
                        if (materialMap[y + dy][x + dx] === 'air') {
                          exposed = true;
                          break;
                        }
                      }
                    }
                    if (exposed) break;
                  }
                  
                  if (exposed && Math.random() < 0.7) {
                    const gem = gemTypes[Math.floor(Math.random() * gemTypes.length)];
                    materialMap[y][x] = gem;
                  }
                }
              }
            }
          }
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