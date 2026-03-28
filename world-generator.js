import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';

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
  }
  
  // Define biome regions (Terraria-style layout)
  getBiomeAtX(x) {
    const oceanWidth = Math.floor(this.width * 0.15); // 15% each side for ocean
    const innerWidth = this.width - (oceanWidth * 2);
    
    if (x < oceanWidth) {
      return 'ocean';
    } else if (x >= this.width - oceanWidth) {
      return 'ocean';
    } else {
      // Middle section divided into biomes
      const localX = x - oceanWidth;
      const section = localX / innerWidth;
      
      if (section < 0.25) {
        return 'forest';
      } else if (section < 0.5) {
        return 'desert';
      } else if (section < 0.75) {
        return 'forest';
      } else {
        return 'snow';
      }
    }
  }
  
  // Generate surface height profile with biome-specific heights
  generateSurfaceHeights() {
    const heights = [];
    const waterLevel = Math.floor(this.height * 0.35);
    const oceanWidth = Math.floor(this.width * 0.15);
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
        
        const isSolid = y >= surfaceY;
        row.push(isSolid ? 1 : 0);
      }
      layer.push(row);
    }
    
    return layer;
  }
  
  // Fill underground caves with water if below water level
  fillUndergroundWater(caveLayer, surfaceHeights) {
    const waterLayer = caveLayer.map(row => [...row]);
    
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const { waterLevel } = surfaceHeights[x];
        
        // If this is air (cave) and below water level, fill with water marker
        if (!waterLayer[y][x] && y >= waterLevel) {
          waterLayer[y][x] = 2; // 2 = water
        }
      }
    }
    
    return waterLayer;
  }
  
  // Generate cave systems using worm-like tunnels
  generateCaves(baseLayer, surfaceHeights) {
    const caveLayer = baseLayer.map(row => [...row]);
    
    // Generate more cave worms for better visibility
    const numWorms = Math.floor(this.width / 50); // ~40 worms for 2000 width
    
    for (let w = 0; w < numWorms; w++) {
      const startX = Math.floor(Math.random() * this.width);
      const startY = Math.floor(this.height * 0.3 + Math.random() * this.height * 0.5); // Wider depth range
      
      this.carveCaveWorm(caveLayer, startX, startY, surfaceHeights);
    }
    
    // Add some small cave pockets using noise
    for (let y = Math.floor(this.height * 0.3); y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!caveLayer[y][x]) continue;
        
        const v1 = this.caveNoise1(x * 0.02, y * 0.02);
        const v2 = this.caveNoise2(x * 0.03, y * 0.03);
        
        if (v1 > 0.55 && v2 > 0.6) { // More permissive thresholds
          caveLayer[y][x] = 0;
        }
      }
    }
    
    return caveLayer;
  }
  
  // Carve a worm-like cave tunnel
  carveCaveWorm(layer, startX, startY, surfaceHeights) {
    let x = startX;
    let y = startY;
    let angle = Math.random() * Math.PI * 2;
    const length = 150 + Math.random() * 250; // Slightly shorter but more numerous
    const radiusBase = 3 + Math.random() * 4; // Larger caves
    
    for (let i = 0; i < length; i++) {
      // Random walk with more variation
      angle += (Math.random() - 0.5) * 0.5;
      
      // More organic radius variation
      const radiusNoise = this.detailNoise(x * 0.1, y * 0.1);
      const radius = radiusBase + Math.sin(i * 0.1) * 2 + radiusNoise * 2.5;
      
      // Carve circle at this position with noise-based edges
      for (let dy = -radius - 3; dy <= radius + 3; dy++) {
        for (let dx = -radius - 3; dx <= radius + 3; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          const edgeNoise = this.detailNoise((x + dx) * 0.2, (y + dy) * 0.2);
          const effectiveRadius = radius + edgeNoise * 2;
          
          if (dist <= effectiveRadius) {
            const nx = Math.floor(x + dx);
            const ny = Math.floor(y + dy);
            
            if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) {
              // Don't carve too close to surface
              const surfaceY = surfaceHeights[nx].y;
              if (ny > surfaceY + 12) { // Slightly closer to surface
                layer[ny][nx] = 0;
              }
            }
          }
        }
      }
      
      x += Math.cos(angle) * 2;
      y += Math.sin(angle) * 2;
      
      // Bounds check
      if (x < 0 || x >= this.width || y < 0 || y >= this.height) break;
    }
  }
  
  // Determine material type based on depth and biome
  generateMaterialMap(solidMap, surfaceHeights) {
    const materials = [];
    const stoneDepth = 80;
    const deepStoneDepth = 300;
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        const { y: surfaceY, biome, waterLevel } = surfaceHeights[x];
        const depth = y - surfaceY;
        
        // Use smoother, larger-scale noise for depth variation
        const depthVariation = this.detailNoise(x * 0.015, y * 0.015) * 15;
        const variedDepth = depth + depthVariation;
        
        let material = 'air';
        
        if (solidMap[y][x] === 0) {
          // Air or water
          material = 'air';
        } else if (solidMap[y][x] === 2) {
          // Underground water (marked during cave generation)
          material = 'water';
        } else if (solidMap[y][x] === 1) {
          // Solid - underground material with smoother transitions
          // Use larger-scale noise to reduce checkerboarding
          const surfaceNoise = this.detailNoise(x * 0.05, y * 0.05);
          const biomeNoise = this.biomeNoise(x * 0.02, y * 0.02);
          
          if (variedDepth < 3 + surfaceNoise * 2) {
            // Surface layer
            if (biome === 'ocean') {
              material = 'sand';
            } else if (biome === 'desert') {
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
              material = biomeNoise > 0.2 ? 'snow' : 'dirt';
            } else {
              material = 'dirt';
            }
          } else if (variedDepth < stoneDepth + biomeNoise * 12) {
            // Underground transition zone - use biome noise for larger patches
            if (biome === 'desert') {
              material = biomeNoise > 0.3 ? 'sand' : 'stone';
            } else if (biome === 'snow') {
              material = biomeNoise > 0.4 ? 'snow' : 'stone';
            } else {
              material = biomeNoise > 0.5 ? 'dirt' : 'stone';
            }
          } else if (variedDepth < deepStoneDepth + surfaceNoise * 15) {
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
  
  // Refine ocean edges with beach tapering
  refineOceanEdges(materialMap, surfaceHeights) {
    const oceanWidth = Math.floor(this.width * 0.15);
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
            } else if (current === 'sand' && (prevBiome === 'forest' || nextBiome === 'forest')) {
              if (transitionNoise > 0.55 - depthFactor * 0.25) materialMap[y][x] = 'dirt';
            } else if (current === 'snow' && (prevBiome === 'forest' || nextBiome === 'forest')) {
              if (transitionNoise > 0.5 - depthFactor * 0.3) materialMap[y][x] = 'grass';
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
      diamond: 15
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
        } else {
          y = Math.floor(this.height * 0.75 + Math.random() * this.height * 0.2);
        }
        
        this.placeOreVein(oreMap, x, y, oreType);
      }
    }
    
    return oreMap;
  }
  
  // Generate trees and plants on surface
  generatePlants(materialMap, surfaceHeights) {
    const plantMap = materialMap.map(row => [...row]);
    
    // Trees on grass and dirt - check stability first
    for (let x = 0; x < this.width; x++) {
      const { y: surfaceY, biome } = surfaceHeights[x];
      const surfaceMat = plantMap[surfaceY]?.[x];
      
      // Skip oceans and unsuitable biomes
      if (biome === 'ocean') continue;
      
      // Check if ground is stable (not falling materials, not snow)
      let isStable = true;
      if (surfaceMat === 'sand' || surfaceMat === 'snow' || surfaceMat === 'dirt') {
        // Check if there's solid ground below
        let foundSolid = false;
        for (let checkY = surfaceY; checkY < Math.min(surfaceY + 5, this.height); checkY++) {
          const checkMat = plantMap[checkY]?.[x];
          if (checkMat === 'stone' || checkMat === 'deepstone' || checkMat === 'grass') {
            foundSolid = true;
            break;
          }
        }
        isStable = foundSolid;
      }
      
      // Tree spawn chance varies by biome - only on stable ground
      let treeChance = 0;
      if (biome === 'forest' && (surfaceMat === 'grass' || surfaceMat === 'dirt') && isStable) {
        treeChance = 0.02;
      }
      // No trees on snow biomes
      
      if (Math.random() < treeChance) {
        this.placeTree(plantMap, x, surfaceY, biome);
      }
      
      // Ferns on stone
      if (surfaceMat === 'stone' && Math.random() < 0.05) {
        this.placeFern(plantMap, x, surfaceY);
      }
      
      // Small plants on grass (only if stable)
      if (surfaceMat === 'grass' && isStable && Math.random() < 0.08) {
        this.placeFern(plantMap, x, surfaceY);
      }
    }
    
    return plantMap;
  }
  
  // Place a procedural tree
  placeTree(map, x, baseY, biome) {
    // Tree parameters
    const trunkHeight = 8 + Math.floor(Math.random() * 6);
    const canopyRadius = 3 + Math.floor(Math.random() * 2);
    
    // Check if there's space
    if (baseY - trunkHeight - canopyRadius < 0) return;
    if (x - canopyRadius < 0 || x + canopyRadius >= this.width) return;
    
    // Place trunk
    for (let dy = 0; dy < trunkHeight; dy++) {
      const ty = baseY - dy;
      if (ty >= 0 && ty < this.height) {
        map[ty][x] = 'wood';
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
          if (material === 'stone' || material === 'deepstone') {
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