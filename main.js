import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { getMaterial, validateWorld, BIOME_REQUIREMENTS } from './biome-system.js';
import { Player } from './player.js';
import { UIManager } from './ui-manager.js';
import { GameLoop } from './game-loop.js';
import { WorldRenderer } from './world-render.js';

class WorldManager {
  constructor() {
    this.worldWidth = 4000;
    this.worldHeight = 1200;
    
    this.canvas = document.getElementById('canvas');
    this.statusEl = document.getElementById('status');
    this.biomeCountsEl = document.getElementById('biome-counts');
    
    this.renderer = new Renderer(this.canvas, this.worldWidth, this.worldHeight);
    
    this.gameMode = false;
    this.player = null;
    this.camera = { x: 0, y: 0 };
    this.mining = false;
    this.placeMode = false;
    
    this.uiManager = null;
    this.gameLoop = null;
    this.worldRenderer = new WorldRenderer(this);
    
    // Temperature tracking for each block
    this.temperatureMap = null;
    
    this.setupControls();
    this.generateWorld();
  }
  
  setupControls() {
    document.getElementById('regenerate').addEventListener('click', () => {
      this.stopGame();
      this.generateWorld();
    });
    
    document.getElementById('accept').addEventListener('click', () => {
      this.startGame();
    });
    
    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (!this.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.player.keys.jump = true;
        e.preventDefault();
      }
      if (e.key === 'a' || e.key === 'A') {
        this.player.keys.left = true;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.player.keys.right = true;
      }
      
      // Shift toggles place mode
      if (e.key === 'Shift') {
        // Cycle brush size if using a brush tool
        if (this.player) {
          this.player.cycleBrushSize();
        }
      }
      
      // Hotbar and inventory
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        this.player.selectHotbarSlot(num - 1);
      } else if (e.key === '0') {
        this.player.selectHotbarSlot(9);
      }
      
      if (e.key === 'Tab') {
        e.preventDefault();
        this.uiManager.toggleInventory();
      }
      
      if (e.key === 'Escape' && this.uiManager.inventoryOpen) {
        this.uiManager.closeInventory();
      }
    });
    
    window.addEventListener('keyup', (e) => {
      if (!this.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.player.keys.jump = false;
      }
      if (e.key === 'a' || e.key === 'A') {
        this.player.keys.left = false;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.player.keys.right = false;
      }
      

    });
    
    // Unified pointer controls for UI and mining
    const handlePointerDown = (e, clientX, clientY) => {
      if (!this.gameMode) return;
      
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const px = (clientX - rect.left) * scaleX;
      const py = (clientY - rect.top) * scaleY;
      
      // Check UI first
      if (this.uiManager.checkUIClick(px, py)) {
        return; // Handled by UI
      }
      
      // Start mining if no UI was clicked
      this.handleMiningStart(clientX, clientY);
    };

    this.canvas.addEventListener('mousedown', (e) => handlePointerDown(e, e.clientX, e.clientY));
    this.canvas.addEventListener('mousemove', (e) => this.handleMiningMove(e.clientX, e.clientY));
    this.canvas.addEventListener('mouseup', () => this.handleMiningEnd());
    this.canvas.addEventListener('mouseleave', () => this.handleMiningEnd());
    
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      handlePointerDown(e, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.handleMiningMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    
    this.canvas.addEventListener('touchend', () => this.handleMiningEnd());
  }
  
  // removed handleInventorySlotClick() - moved to UIManager
  
  handleMiningStart(clientX, clientY) {
    // Check if we're throwing
    const selectedItem = this.player ? this.player.getSelectedItem() : null;
    const toolInfo = selectedItem ? this.player.getToolInfo(selectedItem.material) : null;
    
    if (toolInfo && toolInfo.actionType === 'throw') {
      this.throwProjectile(clientX, clientY);
      return;
    }
    
    this.mining = true;
    this.updateMiningTarget(clientX, clientY);
  }
  
  throwProjectile(clientX, clientY) {
    if (!this.player) return;
    
    const selectedItem = this.player.getSelectedItem();
    if (!selectedItem || selectedItem.count <= 0) return;
    
    const toolInfo = this.player.getToolInfo(selectedItem.material);
    if (!toolInfo || toolInfo.actionType !== 'throw') return;
    
    // Calculate throw direction
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.renderer.viewWidth / rect.width;
    const scaleY = this.renderer.viewHeight / rect.height;
    
    const screenX = (clientX - rect.left) * scaleX;
    const screenY = (clientY - rect.top) * scaleY;
    
    const worldX = screenX + this.camera.x;
    const worldY = screenY + this.camera.y;
    
    const playerCenterX = this.player.getCenterX();
    const playerCenterY = this.player.getCenterY();
    
    const dx = worldX - playerCenterX;
    const dy = worldY - playerCenterY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist > 0) {
      const vx = (dx / dist) * toolInfo.throwSpeed;
      const vy = (dy / dist) * toolInfo.throwSpeed;
      
      // Create projectile
      this.projectiles = this.projectiles || [];
      this.projectiles.push({
        x: playerCenterX,
        y: playerCenterY,
        vx: vx,
        vy: vy,
        type: selectedItem.material,
        toolInfo: toolInfo
      });
      
      // Consume item
      selectedItem.count--;
      if (selectedItem.count <= 0) {
        this.player.hotbar[this.player.selectedSlot] = null;
      }
    }
  }
  
  handleMiningMove(clientX, clientY) {
    if (!this.mining) return;
    this.updateMiningTarget(clientX, clientY);
  }
  
  handleMiningEnd() {
    this.mining = false;
    if (this.player) {
      this.player.stopMining();
    }
  }
  
  updateMiningTarget(clientX, clientY) {
    if (!this.player) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.renderer.viewWidth / rect.width;
    const scaleY = this.renderer.viewHeight / rect.height;
    
    const screenX = (clientX - rect.left) * scaleX;
    const screenY = (clientY - rect.top) * scaleY;
    
    const worldX = Math.floor(screenX + this.camera.x);
    const worldY = Math.floor(screenY + this.camera.y);
    
    this.player.startMining(worldX, worldY, getMaterial, this.materialMap, this.worldWidth, this.worldHeight);
  }
  
  updateProjectiles(deltaTime) {
    if (!this.projectiles) return;
    
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      
      // Apply gravity
      proj.vy += 0.3 * deltaTime;
      
      // Move
      proj.x += proj.vx * deltaTime;
      proj.y += proj.vy * deltaTime;
      
      // Check collision
      const px = Math.floor(proj.x);
      const py = Math.floor(proj.y);
      
      if (px < 0 || px >= this.worldWidth || py < 0 || py >= this.worldHeight) {
        this.projectiles.splice(i, 1);
        continue;
      }
      
      const material = this.materialMap[py][px];
      const matInfo = getMaterial(material);
      
      if (matInfo.solid) {
        // Explode
        if (proj.type === 'bomb' && proj.toolInfo.explosionRadius) {
          const radius = proj.toolInfo.explosionRadius;
          
          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist <= radius) {
                const ex = px + dx;
                const ey = py + dy;
                
                if (ex >= 0 && ex < this.worldWidth && ey >= 0 && ey < this.worldHeight) {
                  const explosionMat = this.materialMap[ey][ex];
                  const explosionMatInfo = getMaterial(explosionMat);
                  
                  if (explosionMatInfo.destructible) {
                    this.materialMap[ey][ex] = 'air';
                    this.temperatureMap[ey][ex] = 20;
                    this.gameLoop.physics.markForPhysics(ex, ey);
                  }
                }
              }
            }
          }
        }
        
        this.projectiles.splice(i, 1);
      }
    }
  }
  
  async setupMobileControls() {
    const nipplejs = await import('https://esm.sh/nipplejs@0.10.1');
    
    const mobileControls = document.getElementById('mobile-controls');
    mobileControls.style.display = 'block';
    
    const joystick = nipplejs.create({
      zone: mobileControls,
      mode: 'static',
      position: { left: '50%', top: '50%' },
      color: 'white',
      size: 120
    });
    
    joystick.on('move', (evt, data) => {
      const angle = data.angle.degree;
      const force = Math.min(data.force, 2) / 2;
      
      this.player.keys.left = false;
      this.player.keys.right = false;
      
      if (force > 0.3) {
        if (angle > 135 || angle < 45) {
          this.player.keys.right = true;
        }
        if (angle > 45 && angle < 135) {
          this.player.keys.jump = true;
        }
        if (angle > 135 && angle < 225) {
          this.player.keys.left = true;
        }
      }
    });
    
    joystick.on('end', () => {
      this.player.keys.left = false;
      this.player.keys.right = false;
      this.player.keys.jump = false;
    });
  }
  
  async generateWorld() {
    let attempts = 0;
    let maxAttempts = 50;
    let valid = false;
    
    while (!valid && attempts < maxAttempts) {
      attempts++;
      this.statusEl.textContent = `Generating world (attempt ${attempts})...`;
      
      await this.generateWorldLayers();
      
      const validation = validateWorld(this.materialCounts);
      
      if (validation.valid) {
        valid = true;
        this.statusEl.textContent = `World generated! (${attempts} ${attempts === 1 ? 'attempt' : 'attempts'})`;
      } else {
        this.statusEl.textContent = `Attempt ${attempts}: Need more ${validation.missing} (${validation.has}/${validation.needs})`;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    
    if (!valid) {
      this.statusEl.textContent = `Failed after ${maxAttempts} attempts`;
      document.getElementById('accept').style.display = 'none';
    } else {
      document.getElementById('accept').style.display = 'block';
    }
    
    this.displayMaterialCounts();
  }
  
  spawnCrates(materialMap) {
    const crates = [];
    const crateSpacing = 80; // Average spacing between crates
    
    // Spawn crates in a grid pattern with randomization
    for (let y = 50; y < this.worldHeight - 10; y += crateSpacing) {
      for (let x = 50; x < this.worldWidth - 10; x += crateSpacing) {
        // Add randomness to position
        const rx = x + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        const ry = y + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        
        // Check if this is air and has ground below
        if (rx >= 0 && rx < this.worldWidth - 8 && ry >= 0 && ry < this.worldHeight - 8) {
          let canPlace = true;
          
          // Check if 8x8 area is air
          for (let cy = 0; cy < 8 && canPlace; cy++) {
            for (let cx = 0; cx < 8 && canPlace; cx++) {
              const mat = materialMap[ry + cy][rx + cx];
              if (mat !== 'air') {
                canPlace = false;
              }
            }
          }
          
          // Check if there's ground below (within 20 pixels)
          if (canPlace) {
            let hasGround = false;
            for (let checkDepth = 8; checkDepth < 28; checkDepth++) {
              if (ry + checkDepth >= this.worldHeight) break;
              
              for (let cx = 0; cx < 8; cx++) {
                const below = materialMap[ry + checkDepth][rx + cx];
                if (below !== 'air' && below !== 'water') {
                  hasGround = true;
                  break;
                }
              }
              
              if (hasGround) break;
            }
            
            if (hasGround) {
              // Random tool type
              const tools = ['shovel', 'pickaxe', 'axe'];
              const tool = tools[Math.floor(Math.random() * tools.length)];
              
              crates.push({
                x: rx,
                y: ry,
                width: 8,
                height: 8,
                tool: tool,
                hasBomb: true // Always has a bomb
              });
            }
          }
        }
      }
    }
    
    return crates;
  }
  
  startGame() {
    this.gameMode = true;
    
    // Hide generation UI
    document.getElementById('info').style.display = 'none';
    document.querySelector('.legend').style.display = 'none';
    document.getElementById('controls').style.display = 'none';
    
    // Switch renderer to game view
    this.renderer.switchToGameView();
    
    // Find spawn point on surface
    const spawnX = Math.floor(this.worldWidth / 2);
    let spawnY = 0;
    for (let y = 0; y < this.worldHeight; y++) {
      if (this.materialMap[y][spawnX] !== 'air' && this.materialMap[y][spawnX] !== 'water') {
        spawnY = y - 20;
        break;
      }
    }
    
    // Create player
    this.player = new Player(spawnX, spawnY);
    
    // Initialize temperature map
    this.temperatureMap = Array(this.worldHeight).fill(0).map(() => Array(this.worldWidth).fill(20)); // Ambient 20°C
    
    // Create UI manager
    this.uiManager = new UIManager(this.canvas, this.player);
    
    // Create game loop
    this.gameLoop = new GameLoop(this);
    
    // Initialize fire system reference (needed for placing fire)
    this.fireSystem = this.gameLoop.fireSystem;
    
    // Give player starting items including torch
    this.player.addToInventory('torch', 5);
    
    // Setup mobile controls if on mobile
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      this.setupMobileControls();
    }
    
    // Start game loop
    this.gameLoop.start();
  }
  
  stopGame() {
    this.gameMode = false;
    
    if (this.gameLoop) {
      this.gameLoop.stop();
    }
    
    // Show generation UI
    document.getElementById('info').style.display = 'block';
    document.querySelector('.legend').style.display = 'block';
    document.getElementById('controls').style.display = 'flex';
    document.getElementById('accept').style.display = 'none';
    
    // Hide mobile controls
    document.getElementById('mobile-controls').style.display = 'none';
    
    // Reset renderer
    this.renderer.mode = 'map';
    this.renderer.viewWidth = 240;
    this.renderer.viewHeight = 140;
    this.renderer.pixelSize = this.renderer.calculatePixelSize();
    this.renderer.canvas.width = this.renderer.viewWidth * this.renderer.pixelSize;
    this.renderer.canvas.height = this.renderer.viewHeight * this.renderer.pixelSize;
    this.renderer.imageData = this.renderer.ctx.createImageData(this.renderer.viewWidth, this.renderer.viewHeight);
  }
  
  // removed startGameLoop() - moved to GameLoop
  // removed markForPhysics() - moved to GameLoop
  // removed checkFloatingBlocks() - moved to GameLoop
  // removed updateFallingBlocks() - moved to GameLoop
  // removed checkCrateCollisions() - moved to GameLoop
  // removed renderGameView() - moved to WorldRenderer
  // removed renderInventoryButton() - moved to UIManager
  // removed renderInventoryPanel() - moved to UIManager
  // removed renderHotbar() - moved to UIManager
  
  async generateWorldLayers() {
    const seed = Math.random();
    const generator = new WorldGenerator(this.worldWidth, this.worldHeight, seed);
    
    // Layer 1: Surface terrain with biomes
    this.statusEl.textContent = 'Pass 1: Terrain & biomes...';
    const surfaceHeights = generator.generateSurfaceHeights();
    await this.worldRenderer.renderSurfaceHeights(surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 2: Base solid/air with water
    this.statusEl.textContent = 'Pass 2: Base layers...';
    const baseLayer = generator.generateBaseLayer(surfaceHeights);
    await this.worldRenderer.renderBaseLayer(baseLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 3: Cave systems (worm tunnels)
    this.statusEl.textContent = 'Pass 3: Carving caves...';
    const caveLayer = generator.generateCaves(baseLayer, surfaceHeights);
    await this.worldRenderer.renderBaseLayer(caveLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 4: Materials
    this.statusEl.textContent = 'Pass 4: Material layers...';
    let materialMap = generator.generateMaterialMap(caveLayer, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 5: Ocean refinement
    this.statusEl.textContent = 'Pass 5: Ocean beaches...';
    materialMap = generator.refineOceanEdges(materialMap, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 6: Surface blending
    this.statusEl.textContent = 'Pass 6: Surface blending...';
    materialMap = generator.refineSurfaceTransitions(materialMap, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 7: Ores
    this.statusEl.textContent = 'Pass 7: Ore veins...';
    materialMap = generator.addOres(materialMap);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 8: Add water to ocean surfaces AFTER caves
    this.statusEl.textContent = 'Pass 8: Filling oceans...';
    for (let x = 0; x < this.worldWidth; x++) {
      const { y: surfaceY, biome, waterLevel } = surfaceHeights[x];
      if (biome === 'ocean') {
        for (let y = waterLevel; y < surfaceY; y++) {
          if (materialMap[y][x] === 'air') {
            materialMap[y][x] = 'water';
          }
        }
      }
    }
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 9: Plants and trees (AFTER water)
    this.statusEl.textContent = 'Pass 9: Growing plants...';
    materialMap = generator.generatePlants(materialMap, surfaceHeights);
    this.materialMap = materialMap;
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 10: Spawn crates
    this.statusEl.textContent = 'Pass 10: Placing crates...';
    this.crates = this.spawnCrates(materialMap);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Count materials
    this.materialCounts = {};
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const material = materialMap[y][x];
        this.materialCounts[material] = (this.materialCounts[material] || 0) + 1;
      }
    }
  }
  
  // removed renderSurfaceHeights() - moved to WorldRenderer
  // removed renderBaseLayer() - moved to WorldRenderer
  // removed renderMaterials() - moved to WorldRenderer
  
  displayMaterialCounts() {
    let html = '<div style="margin-top: 8px; font-size: 11px;">';
    
    for (const [material, req] of Object.entries(BIOME_REQUIREMENTS)) {
      const count = this.materialCounts[material] || 0;
      const total = this.worldWidth * this.worldHeight;
      const percentage = ((count / total) * 100).toFixed(1);
      const met = count >= req.minRequired ? '✓' : '✗';
      
      html += `<div>${met} ${material}: ${count} (${percentage}%) [min: ${req.minRequired}]</div>`;
    }
    
    html += '</div>';
    this.biomeCountsEl.innerHTML = html;
  }
}

// Initialize
new WorldManager();