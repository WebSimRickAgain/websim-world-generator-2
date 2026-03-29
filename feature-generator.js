export class FeatureGenerator {
  constructor(width, height, random, detailNoise, glacierNoise, caveNoise1, caveNoise2) {
    this.width = width;
    this.height = height;
    this.random = random;
    this.detailNoise = detailNoise;
    this.glacierNoise = glacierNoise;
    this.caveNoise1 = caveNoise1;
    this.caveNoise2 = caveNoise2;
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
}