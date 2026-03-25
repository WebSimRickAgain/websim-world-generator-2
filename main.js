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
    const gameLoop = () => {
      if (!this.gameMode) return;
      
      // Update player
      this.player.update(this.materialMap, this.worldWidth, this.worldHeight);
      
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
    
    gameLoop();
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
    
    // Display
    this.renderer.render();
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