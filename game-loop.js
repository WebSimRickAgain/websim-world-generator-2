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
    
    // Update projectiles
    this.wm.projectileManager.update(deltaTime);
    
    // Mining or placing
    if (this.wm.mining) {
      const results = this.wm.player.updateMining(
        this.wm.materialMap, 
        this.wm.worldWidth, 
        this.wm.worldHeight, 
        getMaterial, 
        deltaTime
      );
      
      if (results) {
        for (const result of results) {
          const { x, y, material, placeBlock } = result;
          
          if (placeBlock) {
            // Place a block
            this.wm.materialMap[y][x] = placeBlock;
            this.physics.markForPhysics(x, y);
            
            // If placing fire, track it
            if (placeBlock === 'fire') {
              const fireInfo = getMaterial('fire');
              this.fireSystem.fireBlocks.set(`${x},${y}`, fireInfo.burnTime);
              this.wm.temperatureMap[y][x] = 1000;
            }
            
            // Consume placeable item
            const selectedItem = this.wm.player.getSelectedItem();
            if (selectedItem) {
              const toolInfo = this.wm.player.getToolInfo(selectedItem.material);
              if (result.consumeItem || (toolInfo && (toolInfo.actionType === 'place' || toolInfo.actionType === 'brush'))) {
                selectedItem.count--;
                if (selectedItem.count <= 0) {
                  this.wm.player.hotbar[this.wm.player.selectedSlot] = null;
                }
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
            
            let dropMaterial = material;
            if (material === 'stone' || material === 'deepstone') {
              dropMaterial = 'gravel';
            } else if (material === 'rubyOre') dropMaterial = 'uncutRuby';
            else if (material === 'sapphireOre') dropMaterial = 'uncutSapphire';
            else if (material === 'emeraldOre') dropMaterial = 'uncutEmerald';
            else if (material === 'amethystOre') dropMaterial = 'uncutAmethyst';
            else if (material === 'topazOre') dropMaterial = 'uncutTopaz';
            
            if (distance <= this.wm.player.stats.collectionRange) {
              this.wm.player.addToInventory(dropMaterial, 1);
            } else {
              // Mark for physics to fall
              this.physics.markForPhysics(x, y);
            }
            
            // Mark surrounding blocks for physics check
            this.physics.markForPhysics(x - 1, y);
            this.physics.markForPhysics(x + 1, y);
            this.physics.markForPhysics(x, y - 1);
            this.physics.markForPhysics(x, y + 1);
          }
        }

      }
    }
    
    // Check for crate collisions
    this.wm.crateManager.checkCollisions();
    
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
  // removed checkCrateCollisions() - moved to CrateManager
}