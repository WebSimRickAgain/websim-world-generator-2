import { getMaterial } from './biome-system.js';

export class GameLoop {
  constructor(worldManager) {
    this.wm = worldManager;
    this.gameLoopId = null;
    this.physicsAccumulator = 0;
    this.floatingCheckCounter = 0;
    this.physicsQueue = new Set();
  }
  
  start() {
    let lastTime = performance.now();
    this.physicsAccumulator = 0;
    
    const loop = (currentTime) => {
      if (!this.wm.gameMode) return;
      
      const deltaTime = Math.min((currentTime - lastTime) / 16.67, 2);
      lastTime = currentTime;
      
      // Update player
      this.wm.player.update(this.wm.materialMap, this.wm.worldWidth, this.wm.worldHeight);
      
      // Check crate collisions
      this.checkCrateCollisions();
      
      // Handle mining
      if (this.wm.mining && this.wm.player) {
        const brokenBlocks = this.wm.player.updateMining(
          this.wm.materialMap, 
          this.wm.worldWidth, 
          this.wm.worldHeight, 
          getMaterial, 
          deltaTime
        );
        
        if (brokenBlocks) {
          for (const brokenBlock of brokenBlocks) {
            const { x, y, material } = brokenBlock;
            
            // Convert grass to dirt when broken
            const mat = getMaterial(material);
            let droppedMaterial = mat.turnsIntoDirt ? 'dirt' : material;
            
            // 20% chance for stone to turn into sand when mined
            if (material === 'stone' && Math.random() < 0.2) {
              droppedMaterial = 'sand';
              this.wm.materialMap[y][x] = 'sand';
              this.markForPhysics(x, y);
            } else {
              // Remove block from world
              this.wm.materialMap[y][x] = 'air';
              this.markForPhysics(x, y);
            }
            
            // Check if material should auto-collect (sand within collection range)
            const centerX = this.wm.player.getCenterX();
            const centerY = this.wm.player.getCenterY();
            const dx = x - centerX;
            const dy = y - centerY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (material === 'sand' && distance <= this.wm.player.stats.collectionRange) {
              // Auto-collect sand
              this.wm.player.addToInventory(droppedMaterial, 1);
            } else {
              // Add to inventory normally (unless stone turned to falling sand)
              if (!(material === 'stone' && droppedMaterial === 'sand')) {
                this.wm.player.addToInventory(droppedMaterial, 1);
              }
            }
          }
        }
      }
      
      // Physics updates for falling blocks
      this.physicsAccumulator += deltaTime;
      if (this.physicsAccumulator >= 3) {
        this.physicsAccumulator = 0;
        this.updateFallingBlocks();
      }
      
      // Check for floating blocks periodically
      this.checkFloatingBlocks();
      
      // Update camera to follow player
      this.updateCamera();
      
      // Render
      this.wm.worldRenderer.renderGameView();
      
      this.gameLoopId = requestAnimationFrame(loop);
    };
    
    this.gameLoopId = requestAnimationFrame(loop);
  }
  
  stop() {
    if (this.gameLoopId) {
      cancelAnimationFrame(this.gameLoopId);
      this.gameLoopId = null;
    }
  }
  
  updateCamera() {
    this.wm.camera.x = Math.floor(this.wm.player.x - this.wm.renderer.viewWidth / 2 + this.wm.player.width / 2);
    this.wm.camera.y = Math.floor(this.wm.player.y - this.wm.renderer.viewHeight / 2 + this.wm.player.height / 2);
    
    // Clamp camera to world bounds
    this.wm.camera.x = Math.max(0, Math.min(this.wm.worldWidth - this.wm.renderer.viewWidth, this.wm.camera.x));
    this.wm.camera.y = Math.max(0, Math.min(this.wm.worldHeight - this.wm.renderer.viewHeight, this.wm.camera.y));
  }
  
  checkCrateCollisions() {
    if (!this.wm.player || !this.wm.crates) return;
    
    const playerBox = {
      x: this.wm.player.x,
      y: this.wm.player.y,
      width: this.wm.player.width,
      height: this.wm.player.height
    };
    
    for (let i = this.wm.crates.length - 1; i >= 0; i--) {
      const crate = this.wm.crates[i];
      
      // Check overlap
      if (playerBox.x < crate.x + crate.width &&
          playerBox.x + playerBox.width > crate.x &&
          playerBox.y < crate.y + crate.height &&
          playerBox.y + playerBox.height > crate.y) {
        
        // Pick up crate - add tool and bomb to inventory
        this.wm.player.addToInventory(crate.tool, 1);
        if (crate.hasBomb) {
          this.wm.player.addToInventory('bomb', 1);
        }
        this.wm.crates.splice(i, 1);
      }
    }
  }
  
  markForPhysics(x, y) {
    // Mark surrounding blocks for physics check
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          const material = this.wm.materialMap[ny][nx];
          // Always mark water blocks and blocks above water
          if (material === 'water' || (ny > 0 && this.wm.materialMap[ny - 1][nx] === 'water')) {
            this.physicsQueue.add(`${nx},${ny}`);
          }
          // Mark blocks around the changed position
          if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
            this.physicsQueue.add(`${nx},${ny}`);
          }
        }
      }
    }
  }
  
  checkFloatingBlocks() {
    this.floatingCheckCounter++;
    
    if (this.floatingCheckCounter < 15) return;
    this.floatingCheckCounter = 0;
    
    // Sample random positions to check for floating blocks
    const samples = 100;
    for (let i = 0; i < samples; i++) {
      const x = Math.floor(Math.random() * this.wm.worldWidth);
      const y = Math.floor(Math.random() * (this.wm.worldHeight - 1));
      
      const materialId = this.wm.materialMap[y][x];
      const material = getMaterial(materialId);
      
      // Check for falling materials + dirt, grass, snow, and water
      if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water') && y < this.wm.worldHeight - 1) {
        const below = this.wm.materialMap[y + 1][x];
        if (below === 'air' || (materialId === 'water' && below !== 'water')) {
          this.physicsQueue.add(`${x},${y}`);
        }
      }
    }
  }
  
  updateFallingBlocks() {
    const toProcess = Array.from(this.physicsQueue).slice(0, 300);
    const processed = new Set();
    
    for (const key of toProcess) {
      if (processed.has(key)) continue;
      processed.add(key);
      
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.wm.worldHeight - 1) continue;
      
      const materialId = this.wm.materialMap[y][x];
      const material = getMaterial(materialId);
      
      // Water cellular automata (Terraria-style)
      if (materialId === 'water') {
        const below = this.wm.materialMap[y + 1][x];
        const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
        const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
        
        // Fall down first
        if (below === 'air') {
          this.wm.materialMap[y + 1][x] = 'water';
          this.wm.materialMap[y][x] = 'air';
          this.markForPhysics(x, y + 1);
          this.markForPhysics(x, y);
          continue;
        }
        
        // Spread horizontally if can't fall
        if (below !== 'air') {
          const canFlowLeft = left === 'air';
          const canFlowRight = right === 'air';
          
          if (canFlowLeft && canFlowRight) {
            if (Math.random() < 0.5) {
              this.wm.materialMap[y][x - 1] = 'water';
              this.markForPhysics(x - 1, y);
            } else {
              this.wm.materialMap[y][x + 1] = 'water';
              this.markForPhysics(x + 1, y);
            }
          } else if (canFlowLeft) {
            this.wm.materialMap[y][x - 1] = 'water';
            this.markForPhysics(x - 1, y);
          } else if (canFlowRight) {
            this.wm.materialMap[y][x + 1] = 'water';
            this.markForPhysics(x + 1, y);
          }
        }
        continue;
      }
      
      // Falling blocks (sand, snow, dirt, grass)
      if (material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow') {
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
    }
  }
}