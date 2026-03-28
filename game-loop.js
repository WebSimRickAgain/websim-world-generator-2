import { getMaterial, MATERIAL_TEMPERATURES, FLAMMABLE_MATERIALS } from './biome-system.js';
import { PhysicsEngine } from './physics-engine.js';

export class GameLoop {
  constructor(worldManager) {
    this.wm = worldManager;
    this.running = false;
    this.lastTime = 0;
    this.physicsAccumulator = 0;
    this.temperatureUpdateCounter = 0;
    this.fireBlocks = new Map();
    this.smokeBlocks = new Map();
    this.mudWaterContent = new Map();
    
    this.physics = new PhysicsEngine(worldManager);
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
              this.physics.markForPhysics(x, y);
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
            this.physics.markForPhysics(x - 1, y);
            this.physics.markForPhysics(x + 1, y);
            this.physics.markForPhysics(x, y - 1);
            this.physics.markForPhysics(x, y + 1);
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
    this.physics.checkFloatingBlocks();
    
    // Physics updates for falling blocks - much faster updates
    this.physicsAccumulator += deltaTime;
    if (this.physicsAccumulator >= 0.3) {
      this.physicsAccumulator = 0;
      this.physics.updateFallingBlocks();
    }
    
    // Temperature and fire updates
    this.temperatureUpdateCounter++;
    if (this.temperatureUpdateCounter >= 3) {
      this.temperatureUpdateCounter = 0;
      this.updateTemperatures();
      this.updateFire();
      this.updateSmoke();
    }
    
    // Render
    this.wm.worldRenderer.renderGameView();
    
    requestAnimationFrame(this.loop);
  }
  
  // removed markForPhysics() - moved to PhysicsEngine
  // removed checkFloatingBlocks() - moved to PhysicsEngine
  // removed updateFallingBlocks() - moved to PhysicsEngine
  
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
        const materialId = this.wm.materialMap[y][x];
        const material = getMaterial(materialId);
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
        const tempInfo = MATERIAL_TEMPERATURES[materialId];
        if (tempInfo) {
          if (tempInfo.meltPoint && currentTemp >= tempInfo.meltPoint) {
            // Melt the material
            this.wm.materialMap[y][x] = tempInfo.meltsTo;
            this.physics.markForPhysics(x, y);
            
            // Chance for byproduct
            if (tempInfo.byproduct && Math.random() < tempInfo.byproductChance) {
              // Try to place byproduct nearby
              for (let attempts = 0; attempts < 5; attempts++) {
                const bx = x + Math.floor((Math.random() - 0.5) * 4);
                const by = y + Math.floor((Math.random() - 0.5) * 4);
                
                if (bx >= 0 && bx < this.wm.worldWidth && by >= 0 && by < this.wm.worldHeight) {
                  if (this.wm.materialMap[by][bx] === 'air') {
                    this.wm.materialMap[by][bx] = tempInfo.byproduct;
                    this.physics.markForPhysics(bx, by);
                    break;
                  }
                }
              }
            }
          } else if (tempInfo.freezePoint !== undefined && currentTemp <= tempInfo.freezePoint) {
            // Freeze the material
            this.wm.materialMap[y][x] = tempInfo.freezesTo;
            this.physics.markForPhysics(x, y);
          } else if (tempInfo.burnPoint && currentTemp >= tempInfo.burnPoint) {
            // Burn the material
            this.wm.materialMap[y][x] = tempInfo.burnsTo;
          } else if (tempInfo.bakePoint && currentTemp >= tempInfo.bakePoint) {
            // Bake mud into mudstone
            this.wm.materialMap[y][x] = tempInfo.bakesTo;
            this.mudWaterContent.delete(`${x},${y}`);
          }
        }
        
        // Check for cooling molten materials
        if (material.coolsTo && currentTemp < material.temperature - 200) {
          this.wm.materialMap[y][x] = material.coolsTo;
          this.physics.markForPhysics(x, y);
        }
        
        // Water + Dirt = Mud interaction
        if (materialId === 'dirt') {
          let adjacentWater = 0;
          const waterPositions = [];
          
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                if (this.wm.materialMap[ny][nx] === 'water') {
                  adjacentWater++;
                  waterPositions.push({ x: nx, y: ny });
                }
              }
            }
          }
          
          if (adjacentWater >= 3) {
            // Convert to mud
            this.wm.materialMap[y][x] = 'mud';
            this.mudWaterContent.set(`${x},${y}`, 3);
            this.physics.markForPhysics(x, y);
            
            // Remove 3 water blocks
            for (let i = 0; i < Math.min(3, waterPositions.length); i++) {
              const wp = waterPositions[i];
              this.wm.materialMap[wp.y][wp.x] = 'air';
              this.physics.markForPhysics(wp.x, wp.y);
            }
          }
        }
        
        // Mud drying
        if (materialId === 'mud') {
          const waterContent = this.mudWaterContent.get(`${x},${y}`) || 0;
          
          if (currentTemp > 40) {
            // Dry out over time
            if (Math.random() < 0.02) {
              if (waterContent > 0) {
                this.mudWaterContent.set(`${x},${y}`, waterContent - 1);
              } else {
                this.wm.materialMap[y][x] = 'dirt';
                this.mudWaterContent.delete(`${x},${y}`);
              }
            }
          }
        }
        
        // Snow melting into water
        if (materialId === 'snow') {
          let adjacentCold = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborMat = this.wm.materialMap[ny][nx];
                if (neighborMat === 'snow' || neighborMat === 'ice') {
                  adjacentCold = true;
                  break;
                }
              }
            }
            if (adjacentCold) break;
          }
          
          // Snow near other snow/ice stays cold
          if (adjacentCold) {
            newTemps[y][x] = Math.min(newTemps[y][x], -5);
          }
        }
        
        // Water freezing near snow/ice
        if (materialId === 'water') {
          let adjacentIce = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborMat = this.wm.materialMap[ny][nx];
                if (neighborMat === 'snow' || neighborMat === 'ice') {
                  adjacentIce++;
                }
              }
            }
          }
          
          if (adjacentIce >= 3) {
            newTemps[y][x] = Math.min(newTemps[y][x], -2);
          }
        }
        
        // Check for ignition
        const flammable = FLAMMABLE_MATERIALS[materialId];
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
                  this.physics.markForPhysics(nx, ny);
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
      
      // Produce smoke
      if (Math.random() < 0.3) {
        for (let attempts = 0; attempts < 3; attempts++) {
          const sx = x + Math.floor((Math.random() - 0.5) * 3);
          const sy = y - 1 - Math.floor(Math.random() * 2);
          
          if (sx >= 0 && sx < this.wm.worldWidth && sy >= 0 && sy < this.wm.worldHeight) {
            if (this.wm.materialMap[sy][sx] === 'air') {
              this.wm.materialMap[sy][sx] = 'smoke';
              const smokeInfo = getMaterial('smoke');
              this.smokeBlocks.set(`${sx},${sy}`, smokeInfo.lifetime);
              break;
            }
          }
        }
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
        
        // Try to spread fire and burn adjacent flammables
        if (Math.random() < 0.15) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborMat = this.wm.materialMap[ny][nx];
                const flammable = FLAMMABLE_MATERIALS[neighborMat];
                
                if (flammable && Math.random() < 0.3) {
                  // Burn the material to ash/charcoal
                  if (neighborMat === 'wood') {
                    this.wm.materialMap[ny][nx] = 'charcoal';
                  } else if (flammable.producesAsh) {
                    this.wm.materialMap[ny][nx] = Math.random() < 0.7 ? 'ash' : 'air';
                    this.physics.markForPhysics(nx, ny);
                  }
                  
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
  
  updateSmoke() {
    const toRemove = [];
    
    for (const [key, lifetime] of this.smokeBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      // Check if smoke still exists
      if (this.wm.materialMap[y][x] !== 'smoke') {
        toRemove.push(key);
        continue;
      }
      
      // Decrease lifetime
      const newLifetime = lifetime - 1;
      
      if (newLifetime <= 0) {
        // Smoke dissipates
        this.wm.materialMap[y][x] = 'air';
        toRemove.push(key);
      } else {
        this.smokeBlocks.set(key, newLifetime);
        
        // Try to rise
        if (y > 0 && Math.random() < 0.7) {
          const above = this.wm.materialMap[y - 1][x];
          if (above === 'air') {
            this.wm.materialMap[y - 1][x] = 'smoke';
            this.wm.materialMap[y][x] = 'air';
            this.smokeBlocks.set(`${x},${y - 1}`, newLifetime);
            toRemove.push(key);
          } else {
            // Try to spread sideways
            const dir = Math.random() < 0.5 ? -1 : 1;
            if (x + dir >= 0 && x + dir < this.wm.worldWidth) {
              const side = this.wm.materialMap[y][x + dir];
              if (side === 'air') {
                this.wm.materialMap[y][x + dir] = 'smoke';
                this.wm.materialMap[y][x] = 'air';
                this.smokeBlocks.set(`${x + dir},${y}`, newLifetime);
                toRemove.push(key);
              }
            }
          }
        }
      }
    }
    
    // Remove expired smoke
    for (const key of toRemove) {
      this.smokeBlocks.delete(key);
    }
  }
}