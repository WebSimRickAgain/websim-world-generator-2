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