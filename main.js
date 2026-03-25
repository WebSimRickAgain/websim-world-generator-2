import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { getMaterial, validateWorld, BIOME_REQUIREMENTS } from './biome-system.js';

class WorldManager {
  constructor() {
    this.worldWidth = 2000;
    this.worldHeight = 600;
    
    this.canvas = document.getElementById('canvas');
    this.statusEl = document.getElementById('status');
    this.biomeCountsEl = document.getElementById('biome-counts');
    
    this.renderer = new Renderer(this.canvas, this.worldWidth, this.worldHeight);
    
    this.setupControls();
    this.generateWorld();
  }
  
  setupControls() {
    document.getElementById('regenerate').addEventListener('click', () => {
      this.generateWorld();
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
    }
    
    this.displayMaterialCounts();
  }
  
  async generateWorldLayers() {
    const seed = Math.random();
    const generator = new WorldGenerator(this.worldWidth, this.worldHeight, seed);
    
    // Layer 1: Surface heights
    this.statusEl.textContent = 'Pass 1: Surface terrain...';
    const surfaceHeights = generator.generateSurfaceHeights();
    await this.renderSurfaceHeights(surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Layer 2: Base solid/air
    this.statusEl.textContent = 'Pass 2: Base terrain...';
    const baseLayer = generator.generateBaseLayer(surfaceHeights);
    await this.renderBaseLayer(baseLayer);
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Layer 3: Cave systems
    this.statusEl.textContent = 'Pass 3: Carving caves...';
    const caveLayer = generator.generateCaves(baseLayer);
    await this.renderBaseLayer(caveLayer);
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Layer 4: Biome data
    this.statusEl.textContent = 'Pass 4: Biome distribution...';
    const biomeData = generator.generateBiomeMap(surfaceHeights);
    
    // Layer 5: Materials
    this.statusEl.textContent = 'Pass 5: Material layers...';
    let materialMap = generator.generateMaterialMap(caveLayer, surfaceHeights, biomeData);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Layer 6: Ores
    this.statusEl.textContent = 'Pass 6: Ore deposits...';
    materialMap = generator.addOres(materialMap);
    this.materialMap = materialMap;
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 200));
    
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
      const surfaceY = heights[x];
      
      for (let y = 0; y < this.worldHeight; y++) {
        if (y < surfaceY) {
          this.renderer.setPixel(x, y, 135, 206, 235); // Sky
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
  
  async renderBaseLayer(layer) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        if (layer[y][x]) {
          this.renderer.setPixel(x, y, 100, 100, 100);
        } else {
          this.renderer.setPixel(x, y, 135, 206, 235);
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