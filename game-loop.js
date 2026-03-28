import { getMaterial } from './biome-system.js';
import { PhysicsEngine } from './physics-engine.js';
import { TemperatureSystem } from './temperature-system.js';
import { FireSystem } from './fire-system.js';

export class GameLoop {
  constructor(worldManager) {
    this.wm = worldManager;
    this.running = false;
    this.lastTime = 0;
    this.physicsAccumulator = 0;
    this.temperatureUpdateCounter = 0;
    
    this.physics = new PhysicsEngine(worldManager);
    this.temperatureSystem = new TemperatureSystem(worldManager);
    this.fireSystem = new FireSystem(worldManager);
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
              this.fireSystem.fireBlocks.set(`${x},${y}`, fireInfo.burnTime);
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
      this.temperatureSystem.update();
      this.fireSystem.update();
    }
    
    // Render
    this.wm.worldRenderer.renderGameView();
    
    requestAnimationFrame(this.loop);
  }
  
  // removed markForPhysics() - moved to PhysicsEngine
  // removed checkFloatingBlocks() - moved to PhysicsEngine
  // removed updateFallingBlocks() - moved to PhysicsEngine
  // removed updateTemperatures() - moved to TemperatureSystem
  // removed updateFire() - moved to FireSystem
  // removed updateSmoke() - moved to FireSystem
  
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
}