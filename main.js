import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { getMaterial, validateWorld, BIOME_REQUIREMENTS } from './biome-system.js';
import { Player } from './player.js';
import { UIManager } from './ui-manager.js';
import { GameLoop } from './game-loop.js';
import { WorldRenderer } from './world-render.js';
import { InputManager } from './input-manager.js';
import { ProjectileManager } from './projectile-manager.js';
import { CrateManager } from './crate-manager.js';
import { MagicBag } from './magic-bag.js';

class WorldManager {
  constructor() {
    this.magicBag = new MagicBag();
    this.worldWidth = 8000;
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
    
    // Managers
    this.inputManager = new InputManager(this);
    this.projectileManager = new ProjectileManager(this);
    this.crateManager = new CrateManager(this);
    
    // Expose getMaterial for input manager
    this.getMaterial = getMaterial;
    
    this.generateWorld();
  }
  
  // removed setupControls() - moved to InputManager
  
  // removed handleMiningStart() - moved to InputManager
  // removed throwProjectile() - moved to ProjectileManager
  // removed handleMiningMove() - moved to InputManager
  // removed handleMiningEnd() - moved to InputManager
  // removed updateMiningTarget() - moved to InputManager
  // removed updateProjectiles() - moved to ProjectileManager
  // removed setupMobileControls() - moved to InputManager
  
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
  
  // removed spawnCrates() - moved to CrateManager
  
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
    this.uiManager = new UIManager(this.canvas, this.player, this.magicBag);
    
    // Create game loop
    this.gameLoop = new GameLoop(this);
    
    // Initialize fire system reference (needed for placing fire)
    this.fireSystem = this.gameLoop.fireSystem;
    
    // Give player starting items including torch and bucket
    this.player.addToInventory('torch', 5);
    this.player.addToInventory('bucket', 1);
    
    // Setup mobile controls if on mobile
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      this.inputManager.setupMobileControls();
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
    
    // Layer 6.5: Convex Biome
    this.statusEl.textContent = 'Pass 6.5: Convex Biome...';
    materialMap = generator.addConvexBiome(materialMap, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 7: Glaciers
    this.statusEl.textContent = 'Pass 7: Glaciers...';
    materialMap = generator.addGlaciers(materialMap, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));

    // Layer 8: Hell
    this.statusEl.textContent = 'Pass 8: Descending to Hell...';
    materialMap = generator.addHellBiome(materialMap);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));

    // Layer 9: Ores
    this.statusEl.textContent = 'Pass 9: Ore veins...';
    materialMap = generator.addOres(materialMap);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 10: Gemstone Caves
    this.statusEl.textContent = 'Pass 10: Gemstone Caves...';
    materialMap = generator.addGemstoneCaves(materialMap, surfaceHeights);
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));

    // Layer 11: Add water to ocean surfaces AFTER caves
    this.statusEl.textContent = 'Pass 11: Filling oceans...';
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
    
    // Layer 12: Plants and trees (AFTER water)
    this.statusEl.textContent = 'Pass 12: Growing plants...';
    materialMap = generator.generatePlants(materialMap, surfaceHeights);
    this.materialMap = materialMap;
    await this.worldRenderer.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 13: Spawn crates
    this.statusEl.textContent = 'Pass 13: Placing crates...';
    this.crateManager.spawnCrates(materialMap);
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