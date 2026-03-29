feature-generator.js
```javascript
export class FeatureGenerator {
  constructor(wg) {
    this.wg = wg;
  }
  
  // Carve custom circular glaciary biomes
  addGlaciers(materialMap, surfaceHeights) {
    const numGlaciers = 1 + Math.floor(this.wg.random.next() * 2);
    
    for (let i = 0; i < numGlaciers; i++) {
      const x = Math.floor(this.wg.width * 0.075 + this.wg.random.next() * this.wg.width * 0.85);
      const surfaceY = surfaceHeights[x].y;
      
      const deepStoneY = surfaceY + 500;
      const minY = surfaceY + 150;
      const maxY = Math.min(this.wg.height - 150, deepStoneY - 50);
      
      const y = minY + Math.floor(this.wg.random.next() * Math.max(1, (maxY - minY)));
      
      const radius = 180 + Math.floor(this.wg.random.next() * 120);
      
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const dist = Math.sqrt(dx*dx + dy*dy);
          const noise = this.wg.glacierNoise((x+dx)*0.03, (y+dy)*0.03) * 20;
          const effectiveRadius = radius + noise;
          
          if (dist <= effectiveRadius) {
            const px = x + dx;
            const py = y + dy;
            
            if (px >= 0 && px < this.wg.width && py >= 0 && py < this.wg.height) {
              if (py < surfaceHeights[px].y + 30) continue; // Don't breach surface
              
              // Custom cavern structure inside the glacier
              const cavernNoise1 = this.wg.caveNoise1(px * 0.02, py * 0.02);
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
    const hellStartY = this.wg.height - 250;
    const hellTopCrust = this.wg.height - 200;
    const hellBottomCrust = this.wg.height - 50;
    const lavaLevel = this.wg.height - 90;

    for (let y = hellStartY; y < this.wg.height; y++) {
      for (let x = 0; x < this.wg.width; x++) {
        // 1. Transition into hell (replaces deepstone with hellstone gradually)
        if (y < hellTopCrust) {
          const depthFactor = (y - hellStartY) / (hellTopCrust - hellStartY);
          const noiseVal = this.wg.detailNoise(x * 0.05, y * 0.05);
          if (noiseVal < depthFactor - 0.3) {
            if (materialMap[y][x] !== 'air' && materialMap[y][x] !== 'water') {
              materialMap[y][x] = 'hellstone';
            }
          }
          continue;
        }

        // 2. Bottom crust
        if (y >= hellBottomCrust) {
          const noiseVal = this.wg.detailNoise(x * 0.05, y * 0.05);
          if (y > hellBottomCrust + 10 || noiseVal > -0.2) {
            materialMap[y][x] = 'hellstone';
            continue;
          }
        }

        // 3. Top crust
        if (y < hellTopCrust + 20) {
          const noiseVal = this.wg.detailNoise(x * 0.05, y * 0.05);
          if (y < hellTopCrust + 5 || noiseVal > -0.2) {
            materialMap[y][x] = 'hellstone';
            continue;
          }
        }

        // 4. Middle cavern
        const n1 = this.wg.caveNoise1(x * 0.015, y * 0.015);
        const n2 = this.wg.caveNoise2(x * 0.05, y * 0.05);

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
    for (let x = 0; x < this.wg.width; x++) {
      if (surfaceHeights[x].biome === 'plains') {
        plainsX.push(x);
      }
    }
    
    if (plainsX.length > 0) {
      const centerX = plainsX[Math.floor(this.wg.random.next() * plainsX.length)];
      const surfaceY = surfaceHeights[centerX].y;
      const radius = 50 + Math.floor(this.wg.random.next() * 30);
      
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= radius) {
            const px = centerX + dx;
            const py = surfaceY + dy;
            
            if (px >= 0 && px < this.wg.width && py >= 0 && py < this.wg.height) {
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
    const numGemCaves = 2 + Math.floor(this.wg.random.next() * 3);
    const gemTypes = ['rubyOre', 'sapphireOre', 'emeraldOre', 'amethystOre', 'topazOre'];

    // Collect all valid plains X coordinates
    const plainsX = [];
    for (let x = 0; x < this.wg.width; x++) {
      if (surfaceHeights[x].biome === 'plains') {
        plainsX.push(x);
      }
    }

    if (plainsX.length > 0) {
      for (let i = 0; i < numGemCaves; i++) {
        const centerX = plainsX[Math.floor(this.wg.random.next() * plainsX.length)];
        const surfaceY = surfaceHeights[centerX].y;
        
        const minY = surfaceY + 100;
        const maxY = this.wg.height - 300; // Above hell
        
        if (maxY <= minY) continue;
        
        const centerY = minY + Math.floor(this.wg.random.next() * (maxY - minY));
        const radius = 80 + Math.floor(this.wg.random.next() * 80);
        
        for (let y = centerY - radius; y <= centerY + radius; y++) {
          for (let x = centerX - radius; x <= centerX + radius; x++) {
            if (x >= 0 && x < this.wg.width && y >= 0 && y < this.wg.height) {
              const dist = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
              const noise = this.wg.detailNoise(x * 0.05, y * 0.05) * 20;
              
              if (dist <= radius + noise) {
                const currentMat = materialMap[y][x];
                
                if (currentMat === 'stone' || currentMat === 'deepstone' || currentMat === 'packedDirt') {
                  // Check if exposed to air
                  let exposed = false;
                  for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                      if (dx === 0 && dy === 0) continue;
                      if (x + dx >= 0 && x + dx < this.wg.width && y + dy >= 0 && y + dy < this.wg.height) {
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
        const x = Math.floor(Math.random() * this.wg.width);
        let y;
        
        // Depth restrictions for ores
        if (oreType === 'coal') {
          y = Math.floor(this.wg.height * 0.4 + Math.random() * this.wg.height * 0.3);
        } else if (oreType === 'iron') {
          y = Math.floor(this.wg.height * 0.5 + Math.random() * this.wg.height * 0.3);
        } else if (oreType === 'gold') {
          y = Math.floor(this.wg.height * 0.6 + Math.random() * this.wg.height * 0.25);
        } else if (oreType === 'diamond') {
          y = Math.floor(this.wg.height * 0.75 + Math.random() * this.wg.height * 0.2);
        } else {
          y = Math.floor(this.wg.height * 0.65 + Math.random() * this.wg.height * 0.3);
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
    for (let x = 0; x < this.wg.width; x++) {
      const { y: surfaceY, biome } = surfaceHeights[x];
      const surfaceMat = plantMap[surfaceY]?.[x];
      
      // Skip oceans and unsuitable biomes
      if (biome === 'ocean') continue;
      
      // Only spawn trees on stable, grass/dirt ground
      let treeChance = 0;
      if ((biome === 'forest' || biome === 'plains') && (surfaceMat === 'grass' || surfaceMat === 'dirt')) {
        // Check that there's solid ground (not floating)
        let hasStableGround = false;
        for (let checkY = surfaceY + 1; checkY < Math.min(this.wg.height, surfaceY + 5); checkY++) {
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
    
    // Check if there's space
    if (baseY - trunkHeight - canopyRadius < 0) return;
    if (x - 1 < 0 || x + 1 >= this.wg.width) return;
    if (x - canopyRadius < 0 || x + canopyRadius >= this.wg.width) return;
    
    // Place trunk (3 pixels wide)
    for (let dy = 0; dy < trunkHeight; dy++) {
      const ty = baseY - dy;
      if (ty >= 0 && ty < this.wg.height) {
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
        const noiseVal = this.wg.detailNoise((x + dx) * 0.3, (canopyY + dy) * 0.3);
        const maxDist = canopyRadius + noiseVal * 1.5;
        
        if (dist <= maxDist) {
          const lx = x + dx;
          const ly = canopyY + dy;
          
          if (lx >= 0 && lx < this.wg.width && ly >= 0 && ly < this.wg.height) {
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
      if (fy >= 0 && fy < this.wg.height && map[fy][x] === 'air') {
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
        
        if (cx >= 0 && cx < this.wg.width && cy >= 0 && cy < this.wg.height) {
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

inventory-ui.js
```javascript
export class InventoryUI {
  constructor(uiManager) {
    this.uiManager = uiManager;
    this.canvas = uiManager.canvas;
    this.player = uiManager.player;
    this.magicBag = uiManager.magicBag;
    
    this.inventoryButtonBounds = null;
    this.inventoryPanelBounds = null;
    this.inventorySlotBounds = null;
    this.bagAreaBounds = null;
    this.heatButtonBounds = null;
    this.coolButtonBounds = null;
    
    this.bagWidth = 60;
    this.bagHeight = 80;
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
  }

  updateBagSimulation() {
    // Clear bag
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
    
    // Get all materials and their counts
    const materials = Object.keys(this.magicBag.materials).filter(m => this.magicBag.materials[m] > 0);
    
    // Fill from bottom up
    let currentY = this.bagHeight - 1;
    let currentX = 0;
    
    for (const material of materials) {
      let count = this.magicBag.materials[material];
      
      while (count > 0 && currentY >= 0) {
        if (currentX >= this.bagWidth) {
          currentX = 0;
          currentY--;
          if (currentY < 0) break;
        }
        
        this.bagPixels[currentY][currentX] = material;
        currentX++;
        count--;
      }
    }
    
    // Simple falling physics - particles settle
    for (let iteration = 0; iteration < 3; iteration++) {
      for (let y = this.bagHeight - 2; y >= 0; y--) {
        for (let x = 0; x < this.bagWidth; x++) {
          if (this.bagPixels[y][x] !== null && this.bagPixels[y + 1][x] === null) {
            // Fall down
            this.bagPixels[y + 1][x] = this.bagPixels[y][x];
            this.bagPixels[y][x] = null;
          }
        }
      }
    }
  }

  handleInventorySlotClick(slotIndex) {
    // Move items between inventory and hotbar
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.player.inventory[material];
      
      // First try to add to an existing stack of the same material
      for (let i = 0; i < 10; i++) {
        if (this.player.hotbar[i] && this.player.hotbar[i].material === material) {
          const space = 99 - this.player.hotbar[i].count;
          if (space > 0) {
            const toMove = Math.min(count, space);
            this.player.hotbar[i].count += toMove;
            this.player.inventory[material] -= toMove;
            if (this.player.inventory[material] <= 0) {
              delete this.player.inventory[material];
            }
            return;
          }
        }
      }

      // If no existing stack or stack is full, find an empty slot
      for (let i = 0; i < 10; i++) {
        if (!this.player.hotbar[i]) {
          this.player.hotbar[i] = { material, count: Math.min(count, 99) };
          this.player.inventory[material] -= Math.min(count, 99);
          if (this.player.inventory[material] <= 0) {
            delete this.player.inventory[material];
          }
          return;
        }
      }
    }
  }

  handleBagAreaClick() {
    // Get material from selected hotbar slot
    const selectedItem = this.player.hotbar[this.player.selectedSlot];
    if (selectedItem && selectedItem.count > 0) {
      const amount = Math.min(selectedItem.count, 10); // Add 10 at a time
      this.magicBag.addMaterial(selectedItem.material, amount);
      selectedItem.count -= amount;
      if (selectedItem.count <= 0) {
        this.player.hotbar[this.player.selectedSlot] = null;
      }
      this.updateBagSimulation();
    }
  }

  checkClick(px, py) {
    // Check inventory button
    if (this.inventoryButtonBounds) {
      const btn = this.inventoryButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.uiManager.toggleInventory();
        return true;
      }
    }
    
    // Check inventory panel clicks
    if (this.uiManager.inventoryOpen) {
      // Check bag area
      if (this.bagAreaBounds) {
        const bag = this.bagAreaBounds;
        if (px >= bag.x && px <= bag.x + bag.width && py >= bag.y && py <= bag.y + bag.height) {
          this.handleBagAreaClick();
          return true;
        }
      }
      
      // Check heat/cool buttons
      if (this.heatButtonBounds) {
        const btn = this.heatButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.heat();
          this.updateBagSimulation();
          return true;
        }
      }
      
      if (this.coolButtonBounds) {
        const btn = this.coolButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.cool();
          this.updateBagSimulation();
          return true;
        }
      }
      
      if (this.inventorySlotBounds) {
        for (let i = 0; i < this.inventorySlotBounds.length; i++) {
          const slot = this.inventorySlotBounds[i];
          if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
            this.handleInventorySlotClick(i);
            return true;
          }
        }
      }
      if (this.inventoryPanelBounds) {
        const pb = this.inventoryPanelBounds;
        if (px >= pb.x && px <= pb.x + pb.width && py >= pb.y && py <= pb.y + pb.height) {
          return true;
        }
      }
    }
    
    return false;
  }

  renderInventoryButton() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    const btnSize = 40;
    const margin = 10;
    
    // Inventory button
    ctx.fillStyle = this.uiManager.inventoryOpen ? 'rgba(100, 100, 100, 0.9)' : 'rgba(60, 60, 60, 0.8)';
    ctx.fillRect(margin, margin, btnSize, btnSize);
    
    ctx.strokeStyle = this.uiManager.inventoryOpen ? '#fff' : '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(margin, margin, btnSize, btnSize);
    
    ctx.fillStyle = '#fff';
    const iconSize = 8;
    const iconSpacing = 4;
    ctx.fillRect(margin + 10, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    
    this.inventoryButtonBounds = { x: margin, y: margin, width: btnSize, height: btnSize };
    
    ctx.restore();
  }

  renderInventoryPanel() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    // Import getMaterial for rendering bag pixels
    import('./biome-system.js').then(module => {
      this.getMaterial = module.getMaterial;
    });
    
    // Scale panel for smaller screens
    const maxWidth = this.canvas.width - 20;
    const maxHeight = this.canvas.height - 20;
    const cols = 6; // Reduced to make room for bag
    const rows = 5;
    const baseSpacing = 5;
    
    let slotSize = 45;
    let spacing = baseSpacing;
    let bagDisplayWidth = 120;
    let bagDisplayHeight = 160;
    let panelWidth = slotSize * cols + spacing * (cols - 1) + bagDisplayWidth + 60;
    let panelHeight = Math.max(slotSize * rows + spacing * (rows - 1) + 80, bagDisplayHeight + 120);
    
    if (panelWidth > maxWidth || panelHeight > maxHeight) {
      const scaleX = maxWidth / panelWidth;
      const scaleY = maxHeight / panelHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      slotSize *= scale;
      spacing *= scale;
      bagDisplayWidth *= scale;
      bagDisplayHeight *= scale;
      panelWidth = slotSize * cols + spacing * (cols - 1) + bagDisplayWidth + 60 * scale;
      panelHeight = Math.max(slotSize * rows + spacing * (rows - 1) + 80 * scale, bagDisplayHeight + 120 * scale);
    }
    
    const panelX = (this.canvas.width - panelWidth) / 2;
    const panelY = (this.canvas.height - panelHeight) / 2;
    
    this.inventoryPanelBounds = { x: panelX, y: panelY, width: panelWidth, height: panelHeight };
    
    // Panel background
    ctx.fillStyle = 'rgba(40, 40, 40, 0.95)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
    
    // Panel border
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
    
    // Title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(12, 16 * (slotSize/45))}px monospace`;
    ctx.fillText('Inventory', panelX + 15, panelY + 25);
    
    // Close hint
    ctx.font = `${Math.max(9, 12 * (slotSize/45))}px monospace`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Press Tab or Esc to close', panelX + 15, panelY + 45);
    
    // Render inventory grid (left side)
    const startX = panelX + 15;
    const startY = panelY + 60;
    
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    this.inventorySlotBounds = [];
    
    for (let i = 0; i < 30; i++) { // 5 rows x 6 cols = 30 slots
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * (slotSize + spacing);
      const y = startY + row * (slotSize + spacing);
      
      // Slot background
      ctx.fillStyle = 'rgba(80, 80, 80, 0.6)';
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Item in slot
      if (i < materials.length) {
        const material = materials[i];
        const count = this.player.inventory[material];
        
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
        const textWidth = ctx.measureText(material).width;
        ctx.fillText(material, x + (slotSize - textWidth) / 2, y + slotSize * 0.45);
        
        ctx.font = `bold ${Math.max(9, 12 * (slotSize/45))}px monospace`;
        ctx.fillText(`×${count}`, x + 5, y + slotSize * 0.85);
        
        this.inventorySlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
    // Render Magic Bag (right side)
    const bagX = startX + cols * (slotSize + spacing) + 20;
    const bagY = startY;
    
    // Bag title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(11, 14 * (slotSize/45))}px monospace`;
    ctx.fillText('Magic Bag', bagX, bagY - 10);
    
    // Temperature
    ctx.font = `${Math.max(9, 11 * (slotSize/45))}px monospace`;
    ctx.fillStyle = this.magicBag.temperature > 100 ? '#ff6666' : this.magicBag.temperature < 0 ? '#6666ff' : '#aaa';
    ctx.fillText(`${Math.round(this.magicBag.temperature)}°C`, bagX, bagY + 10);
    
    // Heat/Cool buttons
    const btnWidth = 50;
    const btnHeight = 20;
    const btnY = bagY + 20;
    
    ctx.fillStyle = 'rgba(200, 100, 100, 0.8)';
    ctx.fillRect(bagX, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(bagX, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
    ctx.fillText('Heat', bagX + 10, btnY + 14);
    this.heatButtonBounds = { x: bagX, y: btnY, width: btnWidth, height: btnHeight };
    
    ctx.fillStyle = 'rgba(100, 100, 200, 0.8)';
    ctx.fillRect(bagX + btnWidth + 5, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(bagX + btnWidth + 5, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.fillText('Cool', bagX + btnWidth + 15, btnY + 14);
    this.coolButtonBounds = { x: bagX + btnWidth + 5, y: btnY, width: btnWidth, height: btnHeight };
    
    // Bag visualization
    const bagVisY = btnY + 35;
    
    // Bag background
    ctx.fillStyle = 'rgba(60, 50, 40, 0.9)';
    ctx.fillRect(bagX, bagVisY, bagDisplayWidth, bagDisplayHeight);
    
    // Bag border
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(bagX, bagVisY, bagDisplayWidth, bagDisplayHeight);
    
    this.bagAreaBounds = { x: bagX, y: bagVisY, width: bagDisplayWidth, height: bagDisplayHeight };
    
    // Render bag pixels
    const pixelWidth = bagDisplayWidth / this.bagWidth;
    const pixelHeight = bagDisplayHeight / this.bagHeight;
    
    for (let y = 0; y < this.bagHeight; y++) {
      for (let x = 0; x < this.bagWidth; x++) {
        const material = this.bagPixels[y][x];
        if (material) {
          // Get material color dynamically if available
          let color = [150, 150, 150]; // Default gray
          if (material === 'static' || material === 'noise') {
            const isStatic = material === 'static';
            const val = Math.random() > 0.5 ? 255 : 0;
            color = isStatic ? [val, val, val] : [Math.random() * 255, Math.random() * 255, Math.random() * 255];
          } else if (this.getMaterial) {
            const mat = this.getMaterial(material);
            color = mat.color;
          } else {
            // Fallback colors for common materials
            const fallbackColors = {
              dirt: [139, 90, 43],
              packedDirt: [110, 70, 30],
              stone: [128, 128, 128],
              sandstone: [210, 180, 140],
              sand: [244, 164, 96],
              snow: [240, 248, 255],
              packedSnow: [220, 238, 255],
              water: [65, 105, 225],
              wood: [101, 67, 33],
              coal: [40, 40, 40],
              iron: [192, 192, 192],
              gold: [255, 215, 0]
            };
            color = fallbackColors[material] || [150, 150, 150];
          }
          
          ctx.fillStyle = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
          ctx.fillRect(
            bagX + x * pixelWidth,
            bagVisY + y * pixelHeight,
            Math.ceil(pixelWidth),
            Math.ceil(pixelHeight)
          );
        }
      }
    }
    
    // Hint text
    ctx.fillStyle = '#aaa';
    ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
    ctx.fillText('Click to add selected', bagX, bagVisY + bagDisplayHeight + 20);
    ctx.fillText('hotbar item to bag', bagX, bagVisY + bagDisplayHeight + 35);
    
    ctx.restore();
  }
}

hotbar-ui.js
```javascript
export class HotbarUI {
  constructor(uiManager) {
    this.uiManager = uiManager;
    this.canvas = uiManager.canvas;
    this.player = uiManager.player;
    this.slotBounds = [];
  }

  checkClick(px, py) {
    if (this.slotBounds) {
      for (let i = 0; i < this.slotBounds.length; i++) {
        const slot = this.slotBounds[i];
        if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
          this.player.selectHotbarSlot(i);
          return true;
        }
      }
    }
    return false;
  }

  render() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    // Scale hotbar for small screens
    const maxHotbarWidth = this.canvas.width - 20;
    const baseTotalWidth = 45 * 10 + 4 * 9;
    const scale = Math.min(1, maxHotbarWidth / baseTotalWidth);
    
    const slotSize = 45 * scale;
    const spacing = 4 * scale;
    const totalWidth = slotSize * 10 + spacing * 9;
    const startX = (this.canvas.width - totalWidth) / 2;
    const bottomY = this.canvas.height - (slotSize + 15);
    
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(startX - 5, bottomY - 5, totalWidth + 10, slotSize + 10);
    
    // Render each slot
    this.slotBounds = [];
    for (let i = 0; i < 10; i++) {
      const x = startX + i * (slotSize + spacing);
      const y = bottomY;
      
      // Slot background
      if (i === this.player.selectedSlot) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      } else {
        ctx.fillStyle = 'rgba(60, 60, 60, 0.8)';
      }
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = i === this.player.selectedSlot ? '#fff' : '#666';
      ctx.lineWidth = i === this.player.selectedSlot ? 3 : 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Slot number
      ctx.fillStyle = i === this.player.selectedSlot ? '#fff' : '#aaa';
      ctx.font = `${Math.max(8, 11 * scale)}px monospace`;
      ctx.fillText(i === 9 ? '0' : String(i + 1), x + 4 * scale, y + 14 * scale);
      
      // Item in slot
      const item = this.player.hotbar[i];
      if (item) {
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(7, 9 * scale)}px monospace`;
        const textWidth = ctx.measureText(item.material).width;
        ctx.fillText(item.material, x + (slotSize - textWidth) / 2, y + slotSize * 0.5);
        
        ctx.font = `bold ${Math.max(8, 11 * scale)}px monospace`;
        ctx.fillText(`×${item.count}`, x + 4 * scale, y + slotSize * 0.75);
        
        // Show brush size if applicable
        if (item.brushSize && item.brushSize > 1) {
          ctx.font = `${Math.max(7, 9 * scale)}px monospace`;
          ctx.fillStyle = '#aaa';
          ctx.fillText(`${item.brushSize}x${item.brushSize}`, x + 4 * scale, y + slotSize * 0.95);
        }
      }
      
      // Store bounds for click detection
      this.slotBounds[i] = { x, y, width: slotSize, height: slotSize };
    }
    
    ctx.restore();
  }
}