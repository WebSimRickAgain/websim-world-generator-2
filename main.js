import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { getMaterial, validateWorld, BIOME_REQUIREMENTS } from './biome-system.js';
import { Player } from './player.js';

class WorldManager {
  constructor() {
    this.worldWidth = 2000;
    this.worldHeight = 600;
    
    this.canvas = document.getElementById('canvas');
    this.statusEl = document.getElementById('status');
    this.biomeCountsEl = document.getElementById('biome-counts');
    
    this.renderer = new Renderer(this.canvas, this.worldWidth, this.worldHeight);
    
    this.gameMode = false;
    this.player = null;
    this.camera = { x: 0, y: 0 };
    
    // Hotbar UI state
    this.hotbarVisible = false;
    this.hotbarY = 100; // Offset from bottom (hidden position)
    this.hotbarTargetY = 100;
    this.hotbarShowTime = 0;
    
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
    this.keys = {};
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
    
    // Mouse/touch controls for mining
    this.canvas.addEventListener('mousedown', (e) => this.handleMiningStart(e));
    this.canvas.addEventListener('mousemove', (e) => this.handleMiningMove(e));
    this.canvas.addEventListener('mouseup', () => this.handleMiningEnd());
    this.canvas.addEventListener('mouseleave', () => this.handleMiningEnd());
    
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.handleMiningStart(e.touches[0]);
    });
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.handleMiningMove(e.touches[0]);
    });
    this.canvas.addEventListener('touchend', () => this.handleMiningEnd());
    
    // Hotbar number keys
    window.addEventListener('keydown', (e) => {
      if (!this.gameMode) return;
      
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        this.player.selectHotbarSlot(num - 1);
        this.showHotbar();
      } else if (e.key === '0') {
        this.player.selectHotbarSlot(9);
        this.showHotbar();
      }
    });
    
    // Mouse wheel to show hotbar
    window.addEventListener('wheel', (e) => {
      if (!this.gameMode) return;
      this.showHotbar();
    });
    
    // Tap bottom of screen to show hotbar, or tap hotbar slots (mobile)
    this.canvas.addEventListener('click', (e) => {
      if (!this.gameMode) return;
      
      const rect = this.canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      
      // Check if clicking on hotbar slots
      if (this.hotbarSlotBounds && this.hotbarY < 50) {
        for (let i = 0; i < this.hotbarSlotBounds.length; i++) {
          const slot = this.hotbarSlotBounds[i];
          if (clickX >= slot.x && clickX <= slot.x + slot.width &&
              clickY >= slot.y && clickY <= slot.y + slot.height) {
            this.player.selectHotbarSlot(i);
            this.showHotbar();
            return;
          }
        }
      }
      
      // Otherwise check if tapping bottom to show
      const bottomThreshold = rect.height * 0.85;
      if (clickY > bottomThreshold) {
        this.showHotbar();
      }
    });
  }
  
  showHotbar() {
    this.hotbarVisible = true;
    this.hotbarTargetY = 10;
    this.hotbarShowTime = 3.0; // Show for 3 seconds
  }
  
  hideHotbar() {
    this.hotbarTargetY = 100;
  }
  
  updateHotbar(deltaTime) {
    // Animate hotbar position
    const speed = 5;
    if (this.hotbarY < this.hotbarTargetY) {
      this.hotbarY = Math.min(this.hotbarTargetY, this.hotbarY + speed);
    } else if (this.hotbarY > this.hotbarTargetY) {
      this.hotbarY = Math.max(this.hotbarTargetY, this.hotbarY - speed);
    }
    
    // Auto-hide timer
    if (this.hotbarShowTime > 0) {
      this.hotbarShowTime -= deltaTime / 60; // Convert to seconds
      if (this.hotbarShowTime <= 0) {
        this.hideHotbar();
      }
    }
  }
  
  handleMiningStart(e) {
    if (!this.gameMode) return;
    this.mining = true;
    this.updateMiningTarget(e);
  }
  
  handleMiningMove(e) {
    if (!this.gameMode || !this.mining) return;
    this.updateMiningTarget(e);
  }
  
  handleMiningEnd() {
    if (!this.gameMode) return;
    this.mining = false;
    if (this.player) {
      this.player.stopMining();
    }
  }
  
  updateMiningTarget(e) {
    if (!this.player) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.renderer.viewWidth / rect.width;
    const scaleY = this.renderer.viewHeight / rect.height;
    
    const screenX = (e.clientX - rect.left) * scaleX;
    const screenY = (e.clientY - rect.top) * scaleY;
    
    const worldX = Math.floor(screenX + this.camera.x);
    const worldY = Math.floor(screenY + this.camera.y);
    
    this.player.startMining(worldX, worldY, getMaterial);
  }
  
  async setupMobileControls() {
    // Import nipple.js for mobile joystick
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
        spawnY = y - 40;
        break;
      }
    }
    
    // Create player
    this.player = new Player(spawnX, spawnY);
    
    // Setup mobile controls if on mobile
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      this.setupMobileControls();
    }
    
    // Start game loop
    this.startGameLoop();
  }
  
  stopGame() {
    this.gameMode = false;
    
    if (this.gameLoopId) {
      cancelAnimationFrame(this.gameLoopId);
      this.gameLoopId = null;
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
  
  startGameLoop() {
    let lastTime = performance.now();
    this.physicsAccumulator = 0;
    
    const gameLoop = (currentTime) => {
      if (!this.gameMode) return;
      
      const deltaTime = Math.min((currentTime - lastTime) / 16.67, 2); // Cap at 2x speed
      lastTime = currentTime;
      
      // Update hotbar
      this.updateHotbar(deltaTime);
      
      // Update player
      this.player.update(this.materialMap, this.worldWidth, this.worldHeight);
      
      // Handle mining
      if (this.mining && this.player) {
        const brokenBlock = this.player.updateMining(this.materialMap, this.worldWidth, this.worldHeight, getMaterial, deltaTime);
        
        if (brokenBlock) {
          const { x, y, material } = brokenBlock;
          
          // Convert grass to dirt when broken
          const mat = getMaterial(material);
          const droppedMaterial = mat.turnsIntoDirt ? 'dirt' : material;
          
          // Add to inventory
          this.player.addToInventory(droppedMaterial, 1);
          
          // Remove block from world
          this.materialMap[y][x] = 'air';
          
          // Mark for physics update
          this.markForPhysics(x, y);
        }
      }
      
      // Physics updates for falling blocks
      this.physicsAccumulator += deltaTime;
      if (this.physicsAccumulator >= 1) {
        this.physicsAccumulator = 0;
        this.updateFallingBlocks();
      }
      
      // Update camera to follow player
      this.camera.x = Math.floor(this.player.x - this.renderer.viewWidth / 2 + this.player.width / 2);
      this.camera.y = Math.floor(this.player.y - this.renderer.viewHeight / 2 + this.player.height / 2);
      
      // Clamp camera to world bounds
      this.camera.x = Math.max(0, Math.min(this.worldWidth - this.renderer.viewWidth, this.camera.x));
      this.camera.y = Math.max(0, Math.min(this.worldHeight - this.renderer.viewHeight, this.camera.y));
      
      // Render world from camera perspective
      this.renderGameView();
      
      this.gameLoopId = requestAnimationFrame(gameLoop);
    };
    
    this.gameLoopId = requestAnimationFrame(gameLoop);
  }
  
  markForPhysics(x, y) {
    if (!this.physicsQueue) this.physicsQueue = new Set();
    
    // Mark surrounding blocks for physics check
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < this.worldWidth && ny >= 0 && ny < this.worldHeight) {
          this.physicsQueue.add(`${nx},${ny}`);
        }
      }
    }
  }
  
  updateFallingBlocks() {
    if (!this.physicsQueue) return;
    
    const toProcess = Array.from(this.physicsQueue);
    this.physicsQueue.clear();
    
    for (const key of toProcess) {
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.worldHeight - 1) continue;
      
      const materialId = this.materialMap[y][x];
      const material = getMaterial(materialId);
      
      if (!material.falling) continue;
      
      const below = this.materialMap[y + 1][x];
      const belowMaterial = getMaterial(below);
      
      // Can fall into air or less dense liquids
      if (below === 'air' || (material.id === 'water' && !belowMaterial.solid)) {
        // Swap
        this.materialMap[y + 1][x] = materialId;
        this.materialMap[y][x] = below;
        
        // Continue checking this position
        this.markForPhysics(x, y + 1);
      } else if (materialId === 'sand') {
        // Sand can slide diagonally
        const leftBelow = x > 0 ? this.materialMap[y + 1][x - 1] : 'stone';
        const rightBelow = x < this.worldWidth - 1 ? this.materialMap[y + 1][x + 1] : 'stone';
        const left = x > 0 ? this.materialMap[y][x - 1] : 'stone';
        const right = x < this.worldWidth - 1 ? this.materialMap[y][x + 1] : 'stone';
        
        if (leftBelow === 'air' && left === 'air' && Math.random() < 0.5) {
          this.materialMap[y + 1][x - 1] = materialId;
          this.materialMap[y][x] = 'air';
          this.markForPhysics(x - 1, y + 1);
        } else if (rightBelow === 'air' && right === 'air') {
          this.materialMap[y + 1][x + 1] = materialId;
          this.materialMap[y][x] = 'air';
          this.markForPhysics(x + 1, y + 1);
        }
      } else if (materialId === 'water') {
        // Water can spread horizontally
        const left = x > 0 ? this.materialMap[y][x - 1] : 'stone';
        const right = x < this.worldWidth - 1 ? this.materialMap[y][x + 1] : 'stone';
        
        if (left === 'air' && Math.random() < 0.3) {
          this.materialMap[y][x - 1] = 'water';
          this.markForPhysics(x - 1, y);
        }
        if (right === 'air' && Math.random() < 0.3) {
          this.materialMap[y][x + 1] = 'water';
          this.markForPhysics(x + 1, y);
        }
      }
    }
  }
  
  renderGameView() {
    // Clear
    for (let i = 0; i < this.renderer.imageData.data.length; i += 4) {
      this.renderer.imageData.data[i] = 0;
      this.renderer.imageData.data[i + 1] = 0;
      this.renderer.imageData.data[i + 2] = 0;
      this.renderer.imageData.data[i + 3] = 255;
    }
    
    // Render visible world tiles
    const startX = Math.floor(this.camera.x);
    const startY = Math.floor(this.camera.y);
    const endX = Math.min(this.worldWidth, startX + this.renderer.viewWidth);
    const endY = Math.min(this.worldHeight, startY + this.renderer.viewHeight);
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.materialMap[y][x];
        const material = getMaterial(materialId);
        const screenX = x - startX;
        const screenY = y - startY;
        this.renderer.setPixel(screenX, screenY, ...material.color);
      }
    }
    
    // Render player
    this.player.render(this.renderer, this.camera);
    
    // Render inventory UI
    this.renderInventoryUI();
    
    // Render hotbar
    this.renderHotbar();
    
    // Display
    this.renderer.render();
  }
  
  renderInventoryUI() {
    // Simple text-based inventory in top-right corner
    const ctx = this.renderer.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(this.canvas.width - 150, 10, 140, Object.keys(this.player.inventory).length * 20 + 30);
    
    ctx.fillStyle = '#fff';
    ctx.font = '12px monospace';
    ctx.fillText('Inventory:', this.canvas.width - 145, 30);
    
    let yOffset = 50;
    for (const [material, count] of Object.entries(this.player.inventory)) {
      if (count > 0) {
        ctx.fillText(`${material}: ${count}`, this.canvas.width - 145, yOffset);
        yOffset += 20;
      }
    }
    ctx.restore();
  }
  
  renderHotbar() {
    const ctx = this.renderer.ctx;
    ctx.save();
    
    const slotSize = 50;
    const spacing = 5;
    const totalWidth = slotSize * 10 + spacing * 9;
    const startX = (this.canvas.width - totalWidth) / 2;
    const bottomY = this.canvas.height - this.hotbarY;
    
    // Only render if visible enough
    if (this.hotbarY > 95) {
      ctx.restore();
      return;
    }
    
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(startX - 10, bottomY - 10, totalWidth + 20, slotSize + 20);
    
    // Render each slot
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
      ctx.strokeStyle = i === this.player.selectedSlot ? '#fff' : '#555';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Slot number
      ctx.fillStyle = '#fff';
      ctx.font = '12px monospace';
      ctx.fillText(i === 9 ? '0' : String(i + 1), x + 5, y + 15);
      
      // Item in slot
      const item = this.player.hotbar[i];
      if (item) {
        ctx.font = '10px monospace';
        ctx.fillText(item.material, x + 5, y + 35);
        ctx.fillText(`x${item.count}`, x + 5, y + 47);
      }
      
      // Check for clicks on this slot (mobile)
      this.hotbarSlotBounds = this.hotbarSlotBounds || [];
      this.hotbarSlotBounds[i] = { x, y, width: slotSize, height: slotSize };
    }
    
    ctx.restore();
  }
  
  async generateWorldLayers() {
    const seed = Math.random();
    const generator = new WorldGenerator(this.worldWidth, this.worldHeight, seed);
    
    // Layer 1: Surface terrain with biomes
    this.statusEl.textContent = 'Pass 1: Terrain & biomes...';
    const surfaceHeights = generator.generateSurfaceHeights();
    await this.renderSurfaceHeights(surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 2: Base solid/air with water
    this.statusEl.textContent = 'Pass 2: Base layers...';
    const baseLayer = generator.generateBaseLayer(surfaceHeights);
    await this.renderBaseLayer(baseLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 3: Cave systems (worm tunnels)
    this.statusEl.textContent = 'Pass 3: Carving caves...';
    const caveLayer = generator.generateCaves(baseLayer, surfaceHeights);
    await this.renderBaseLayer(caveLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 4: Materials
    this.statusEl.textContent = 'Pass 4: Material layers...';
    let materialMap = generator.generateMaterialMap(caveLayer, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 5: Ocean refinement
    this.statusEl.textContent = 'Pass 5: Ocean beaches...';
    materialMap = generator.refineOceanEdges(materialMap, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 6: Surface blending
    this.statusEl.textContent = 'Pass 6: Surface blending...';
    materialMap = generator.refineSurfaceTransitions(materialMap, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 7: Ores
    this.statusEl.textContent = 'Pass 7: Ore veins...';
    materialMap = generator.addOres(materialMap);
    this.materialMap = materialMap;
    await this.renderMaterials(materialMap);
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
  
  async renderSurfaceHeights(heights) {
    for (let x = 0; x < this.worldWidth; x++) {
      const { y: surfaceY, waterLevel } = heights[x];
      
      for (let y = 0; y < this.worldHeight; y++) {
        if (y < waterLevel) {
          this.renderer.setPixel(x, y, 135, 206, 235); // Sky
        } else if (y < surfaceY) {
          this.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.renderer.setPixel(x, y, 100, 100, 100); // Ground
        }
      }
      
      if (x % 10 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    this.renderer.render();
  }
  
  async renderBaseLayer(layer, surfaceHeights) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const { waterLevel } = surfaceHeights[x];
        
        if (layer[y][x]) {
          this.renderer.setPixel(x, y, 100, 100, 100);
        } else if (y >= waterLevel) {
          this.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.renderer.setPixel(x, y, 135, 206, 235); // Sky
        }
      }
      
      if (y % 5 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    this.renderer.render();
  }
  
  async renderMaterials(materialMap) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const materialId = materialMap[y][x];
        const material = getMaterial(materialId);
        this.renderer.setPixel(x, y, ...material.color);
      }
      
      if (y % 3 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    this.renderer.render();
  }
  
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