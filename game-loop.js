import { getMaterial, MATERIAL_TEMPERATURES, FLAMMABLE_MATERIALS } from './biome-system.js';

export class GameLoop {
  constructor(worldManager) {
    this.wm = worldManager;
    this.running = false;
    this.lastTime = 0;
    this.physicsAccumulator = 0;
    this.floatingCheckCounter = 0;
    this.physicsQueue = new Set();
    this.temperatureUpdateCounter = 0;
    this.fireBlocks = new Map(); // Track fire blocks and their burn time
  }
  
  start() {
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }
  
  stop() {
    this.running = false;
  }
  
  loop = () => {
    if (!this.running) return;
    
    const currentTime = performance.now();
    const deltaTime = Math.min((currentTime - this.lastTime) / 16.67, 3);
    this.lastTime = currentTime;
    
    // Update player
    this.wm.player.update(this.wm.materialMap, this.wm.worldWidth, this.wm.worldHeight);
    
    // Update camera to follow player
    this.wm.camera.x = Math.floor(this.wm.player.x - this.wm.renderer.viewWidth / 2 + this.wm.player.width / 2);
    this.wm.camera.y = Math.floor(this.wm.player.y - this.wm.renderer.viewHeight / 2 + this.wm.player.height / 2);
    
    this.wm.camera.x = Math.max(0, Math.min(this.wm.worldWidth - this.wm.renderer.viewWidth, this.wm.camera.x));
    this.wm.camera.y = Math.max(0, Math.min(this.wm.worldHeight - this.wm.renderer.viewHeight, this.wm.camera.y));
    
    // Mining or placing
    if (this.wm.mining) {
      const results = this.wm.player.updateMining(
        this.wm.materialMap, 
        this.wm.worldWidth, 
        this.wm.worldHeight, 
        getMaterial, 
        deltaTime, 
        this.wm.placeMode
      );
      
      if (results) {
        for (const result of results) {
          const { x, y, material, placeBlock } = result;
          
          if (placeBlock) {
            // Place a block
            this.wm.materialMap[y][x] = placeBlock;
            
            // If placing fire, track it
            if (placeBlock === 'fire') {
              const fireInfo = getMaterial('fire');
              this.fireBlocks.set(`${x},${y}`, fireInfo.burnTime);
              this.wm.temperatureMap[y][x] = 1000;
            }
            
            // Consume torch
            const selectedItem = this.wm.player.getSelectedItem();
            if (selectedItem && selectedItem.material === 'torch') {
              selectedItem.count--;
              if (selectedItem.count <= 0) {
                this.wm.player.hotbar[this.wm.player.selectedSlot] = null;
              }
            }
          } else {
            // Remove block
            this.wm.materialMap[y][x] = 'air';
            this.wm.temperatureMap[y][x] = 20; // Reset temperature
            
            // Check if we should get this item
            const dx = x - this.wm.player.getCenterX();
            const dy = y - this.wm.player.getCenterY();
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance <= this.wm.player.stats.collectionRange) {
              this.wm.player.addToInventory(material, 1);
            } else {
              // Mark for physics to fall
              this.markForPhysics(x, y);
            }
            
            // Mark surrounding blocks for physics check
            this.markForPhysics(x - 1, y);
            this.markForPhysics(x + 1, y);
            this.markForPhysics(x, y - 1);
            this.markForPhysics(x, y + 1);
          }
        }
        
        // Consume tool durability if using a tool
        const selectedItem = this.wm.player.getSelectedItem();
        if (selectedItem && selectedItem.material === 'bomb') {
          selectedItem.count--;
          if (selectedItem.count <= 0) {
            this.wm.player.hotbar[this.wm.player.selectedSlot] = null;
          }
        }
      }
    }
    
    // Check for crate collisions
    this.checkCrateCollisions();
    
    // Check for floating blocks periodically
    this.checkFloatingBlocks();
    
    // Physics updates for falling blocks - much faster updates
    this.physicsAccumulator += deltaTime;
    if (this.physicsAccumulator >= 0.3) {
      this.physicsAccumulator = 0;
      this.updateFallingBlocks();
    }
    
    // Temperature and fire updates
    this.temperatureUpdateCounter++;
    if (this.temperatureUpdateCounter >= 3) {
      this.temperatureUpdateCounter = 0;
      this.updateTemperatures();
      this.updateFire();
    }
    
    // Render
    this.wm.worldRenderer.renderGameView();
    
    requestAnimationFrame(this.loop);
  }
  
  markForPhysics(x, y) {
    if (x >= 0 && x < this.wm.worldWidth && y >= 0 && y < this.wm.worldHeight) {
      this.physicsQueue.add(`${x},${y}`);
    }
  }
  
  checkFloatingBlocks() {
    this.floatingCheckCounter++;
    
    if (this.floatingCheckCounter < 5) return; // Check more frequently
    this.floatingCheckCounter = 0;
    
    // Check visible area + extended area for water
    const startX = Math.max(0, this.wm.camera.x - 50);
    const endX = Math.min(this.wm.worldWidth, this.wm.camera.x + this.wm.renderer.viewWidth + 50);
    const startY = Math.max(0, this.wm.camera.y - 50);
    const endY = Math.min(this.wm.worldHeight, this.wm.camera.y + this.wm.renderer.viewHeight + 50);
    
    // Scan for all water and falling blocks in visible area
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.wm.materialMap[y][x];
        const material = getMaterial(materialId);
        
        // Check for falling materials + dirt, grass, snow, and water
        if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water') && y < this.wm.worldHeight - 1) {
          const below = this.wm.materialMap[y + 1][x];
          if (below === 'air' || (materialId === 'water' && below !== 'water')) {
            this.physicsQueue.add(`${x},${y}`);
          }
          
          // For water, also check horizontal spreading opportunities
          if (materialId === 'water') {
            const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
            const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
            if (left === 'air' || right === 'air') {
              this.physicsQueue.add(`${x},${y}`);
            }
          }
        }
      }
    }
  }
  
  updateFallingBlocks() {
    // Process water first, then solids
    const waterUpdates = [];
    const solidUpdates = [];
    
    const toProcess = Array.from(this.physicsQueue).slice(0, 2000); // Process more blocks
    
    for (const key of toProcess) {
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.wm.worldHeight - 1) continue;
      
      const materialId = this.wm.materialMap[y][x];
      
      if (materialId === 'water') {
        waterUpdates.push({ x, y });
      } else {
        solidUpdates.push({ x, y, materialId });
      }
    }
    
    // Process fluids (water, lava, molten metals) with pressure-based flow
    const processed = new Set();
    for (const { x, y } of waterUpdates) {
      const materialId = this.wm.materialMap[y][x];
      if (materialId !== 'water' && materialId !== 'lava' && materialId !== 'moltenIron' && materialId !== 'moltenGold') {
        continue;
      }
      
      if (processed.has(`${x},${y}`)) continue;
      processed.add(`${x},${y}`);
      
      const below = y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x] : 'stone';
      const belowMat = getMaterial(below);
      
      // Priority 1: Fall down
      if (below === 'air' || (!belowMat.solid && below !== materialId)) {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below === 'air' ? 'air' : below;
        
        // Transfer temperature
        const temp = this.wm.temperatureMap[y][x];
        this.wm.temperatureMap[y + 1][x] = temp;
        this.wm.temperatureMap[y][x] = below === 'air' ? 20 : this.wm.temperatureMap[y + 1][x];
        
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        processed.add(`${x},${y + 1}`);
        continue;
      }
      
      // Priority 2: Spread horizontally with pressure
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      // Count water above to simulate pressure
      let pressure = 0;
      for (let checkY = y - 1; checkY >= Math.max(0, y - 5); checkY--) {
        if (this.wm.materialMap[checkY][x] === 'water') {
          pressure++;
        } else {
          break;
        }
      }
      
      // Higher pressure = more spreading distance
      const spreadRange = Math.min(3 + pressure, 8);
      
      // Check left and right directions for available air
      let leftDist = 0;
      let rightDist = 0;
      
      // Check left
      for (let dx = 1; dx <= spreadRange; dx++) {
        if (x - dx < 0) break;
        const checkMat = this.wm.materialMap[y][x - dx];
        if (checkMat === 'air') {
          leftDist = dx;
          break;
        } else if (checkMat !== 'water') {
          break;
        }
      }
      
      // Check right
      for (let dx = 1; dx <= spreadRange; dx++) {
        if (x + dx >= this.wm.worldWidth) break;
        const checkMat = this.wm.materialMap[y][x + dx];
        if (checkMat === 'air') {
          rightDist = dx;
          break;
        } else if (checkMat !== 'water') {
          break;
        }
      }
      
      // Flow toward nearest air gap
      if (leftDist > 0 || rightDist > 0) {
        if (leftDist > 0 && rightDist > 0) {
          // Both sides available, choose based on distance or random
          if (leftDist === rightDist) {
            // Same distance, random
            if (Math.random() < 0.5 && left === 'air') {
              this.wm.materialMap[y][x - 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x - 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x + 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          } else {
            // Flow toward closer air
            if (leftDist < rightDist && left === 'air') {
              this.wm.materialMap[y][x - 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x - 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x + 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          }
        } else if (leftDist > 0 && left === 'air') {
          this.wm.materialMap[y][x - 1] = materialId;
          this.wm.materialMap[y][x] = 'air';
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x - 1] = temp;
          this.wm.temperatureMap[y][x] = 20;
          this.markForPhysics(x - 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x - 1},${y}`);
        } else if (rightDist > 0 && right === 'air') {
          this.wm.materialMap[y][x + 1] = materialId;
          this.wm.materialMap[y][x] = 'air';
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x + 1] = temp;
          this.wm.temperatureMap[y][x] = 20;
          this.markForPhysics(x + 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x + 1},${y}`);
        }
      }
    }
    
    // Process solid falling blocks
    for (const { x, y, materialId } of solidUpdates) {
      if (processed.has(`${x},${y}`)) continue;
      
      const material = getMaterial(materialId);
      
      if (!material.falling && materialId !== 'dirt' && materialId !== 'grass' && materialId !== 'snow') {
        continue;
      }
      
      if (this.wm.materialMap[y][x] !== materialId) continue;
      
      const below = this.wm.materialMap[y + 1][x];
      
      // First try to fall straight down
      if (below === 'air' || below === 'water') {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below;
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        continue;
      }
      
      // Try diagonal falling
      const leftBelow = x > 0 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x - 1] : 'stone';
      const rightBelow = x < this.wm.worldWidth - 1 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x + 1] : 'stone';
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      const canSlideLeft = (leftBelow === 'air' || leftBelow === 'water') && (left === 'air' || left === 'water');
      const canSlideRight = (rightBelow === 'air' || rightBelow === 'water') && (right === 'air' || right === 'water');
      
      if (canSlideLeft && canSlideRight) {
        if (Math.random() < 0.5) {
          this.wm.materialMap[y + 1][x - 1] = materialId;
          this.wm.materialMap[y][x] = left;
          this.markForPhysics(x - 1, y + 1);
          this.markForPhysics(x, y);
        } else {
          this.wm.materialMap[y + 1][x + 1] = materialId;
          this.wm.materialMap[y][x] = right;
          this.markForPhysics(x + 1, y + 1);
          this.markForPhysics(x, y);
        }
      } else if (canSlideLeft) {
        this.wm.materialMap[y + 1][x - 1] = materialId;
        this.wm.materialMap[y][x] = left;
        this.markForPhysics(x - 1, y + 1);
        this.markForPhysics(x, y);
      } else if (canSlideRight) {
        this.wm.materialMap[y + 1][x + 1] = materialId;
        this.wm.materialMap[y][x] = right;
        this.markForPhysics(x + 1, y + 1);
        this.markForPhysics(x, y);
      }
    }
    
    this.physicsQueue.clear();
  }
  
  checkCrateCollisions() {
    if (!this.wm.crates) return;
    
    const playerBounds = {
      x: this.wm.player.x,
      y: this.wm.player.y,
      width: this.wm.player.width,
      height: this.wm.player.height
    };
    
    for (let i = this.wm.crates.length - 1; i >= 0; i--) {
      const crate = this.wm.crates[i];
      
      if (playerBounds.x < crate.x + crate.width &&
          playerBounds.x + playerBounds.width > crate.x &&
          playerBounds.y < crate.y + crate.height &&
          playerBounds.y + playerBounds.height > crate.y) {
        
        this.wm.player.addToInventory(crate.tool, 1);
        
        if (crate.hasBomb) {
          this.wm.player.addToInventory('bomb', 1);
        }
        
        this.wm.crates.splice(i, 1);
      }
    }
  }
  
  updateTemperatures() {
    const startX = Math.max(0, this.wm.camera.x - 20);
    const endX = Math.min(this.wm.worldWidth, this.wm.camera.x + this.wm.renderer.viewWidth + 20);
    const startY = Math.max(0, this.wm.camera.y - 20);
    const endY = Math.min(this.wm.worldHeight, this.wm.camera.y + this.wm.renderer.viewHeight + 20);
    
    const newTemps = this.wm.temperatureMap.map(row => [...row]);
    
    // Heat dissipation and spreading
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const material = getMaterial(this.wm.materialMap[y][x]);
        const currentTemp = this.wm.temperatureMap[y][x];
        
        // Heat sources
        if (material.temperature) {
          newTemps[y][x] = material.temperature;
          
          // Spread heat to neighbors
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborTemp = this.wm.temperatureMap[ny][nx];
                const heatTransfer = (material.temperature - neighborTemp) * 0.15;
                newTemps[ny][nx] = Math.max(newTemps[ny][nx], neighborTemp + heatTransfer);
              }
            }
          }
        } else {
          // Cool down toward ambient
          const coolingRate = 0.95;
          newTemps[y][x] = 20 + (currentTemp - 20) * coolingRate;
        }
        
        // Check for material transformations
        const tempInfo = MATERIAL_TEMPERATURES[this.wm.materialMap[y][x]];
        if (tempInfo) {
          if (tempInfo.meltPoint && currentTemp >= tempInfo.meltPoint) {
            // Melt the material
            this.wm.materialMap[y][x] = tempInfo.meltsTo;
            this.markForPhysics(x, y);
            
            // Chance for byproduct
            if (tempInfo.byproduct && Math.random() < tempInfo.byproductChance) {
              // Try to place byproduct nearby
              for (let attempts = 0; attempts < 5; attempts++) {
                const bx = x + Math.floor((Math.random() - 0.5) * 4);
                const by = y + Math.floor((Math.random() - 0.5) * 4);
                
                if (bx >= 0 && bx < this.wm.worldWidth && by >= 0 && by < this.wm.worldHeight) {
                  if (this.wm.materialMap[by][bx] === 'air') {
                    this.wm.materialMap[by][bx] = tempInfo.byproduct;
                    this.markForPhysics(bx, by);
                    break;
                  }
                }
              }
            }
          } else if (tempInfo.burnPoint && currentTemp >= tempInfo.burnPoint) {
            // Burn the material
            this.wm.materialMap[y][x] = tempInfo.burnsTo;
          }
        }
        
        // Check for cooling molten materials
        if (material.coolsTo && currentTemp < material.temperature - 200) {
          this.wm.materialMap[y][x] = material.coolsTo;
          this.markForPhysics(x, y);
        }
        
        // Check for ignition
        const flammable = FLAMMABLE_MATERIALS[this.wm.materialMap[y][x]];
        if (flammable && currentTemp >= flammable.ignitionTemp) {
          // Check if there's air nearby for fire to spread
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                if (this.wm.materialMap[ny][nx] === 'air') {
                  this.wm.materialMap[ny][nx] = 'fire';
                  this.fireBlocks.set(`${nx},${ny}`, flammable.burnTime);
                  this.markForPhysics(nx, ny);
                  return; // Only ignite once per update
                }
              }
            }
          }
        }
      }
    }
    
    this.wm.temperatureMap = newTemps;
  }
  
  updateFire() {
    const toRemove = [];
    
    for (const [key, burnTime] of this.fireBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      // Check if fire still exists
      if (this.wm.materialMap[y][x] !== 'fire') {
        toRemove.push(key);
        continue;
      }
      
      // Decrease burn time
      const newBurnTime = burnTime - 1;
      
      if (newBurnTime <= 0) {
        // Fire burns out
        this.wm.materialMap[y][x] = 'air';
        this.wm.temperatureMap[y][x] = 20;
        toRemove.push(key);
      } else {
        this.fireBlocks.set(key, newBurnTime);
        
        // Try to spread fire
        if (Math.random() < 0.1) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborMat = this.wm.materialMap[ny][nx];
                const flammable = FLAMMABLE_MATERIALS[neighborMat];
                
                if (flammable && Math.random() < 0.3) {
                  // Check for air nearby to place fire
                  for (let sdy = -1; sdy <= 1; sdy++) {
                    for (let sdx = -1; sdx <= 1; sdx++) {
                      const sx = nx + sdx;
                      const sy = ny + sdy;
                      
                      if (sx >= 0 && sx < this.wm.worldWidth && sy >= 0 && sy < this.wm.worldHeight) {
                        if (this.wm.materialMap[sy][sx] === 'air') {
                          this.wm.materialMap[sy][sx] = 'fire';
                          this.fireBlocks.set(`${sx},${sy}`, flammable.burnTime);
                          this.wm.temperatureMap[sy][sx] = 1000;
                          return;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    
    // Remove expired fires
    for (const key of toRemove) {
      this.fireBlocks.delete(key);
    }
  }
}