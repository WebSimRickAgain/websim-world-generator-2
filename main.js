import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { BIOMES, determineBiome, validateWorld } from './biome-system.js';

class WorldManager {
  constructor() {
    this.worldWidth = 200;
    this.worldHeight = 120;
    
    this.canvas = document.getElementById('canvas');
    this.statusEl = document.getElementById('status');
    this.biomeCountsEl = document.getElementById('biome-counts');
    
    this.renderer = new Renderer(this.canvas, this.worldWidth, this.worldHeight);
    
    this.heightMap = null;
    this.moistureMap = null;
    this.temperatureMap = null;
    this.biomeMap = null;
    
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
      
      const validation = validateWorld(this.biomeCounts, this.worldWidth * this.worldHeight);
      
      if (validation.valid) {
        valid = true;
        this.statusEl.textContent = `World generated successfully! (${attempts} attempts)`;
      } else {
        this.statusEl.textContent = `Attempt ${attempts}: Missing ${validation.missing} (${validation.has}/${validation.needs})`;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    if (!valid) {
      this.statusEl.textContent = `Failed to generate valid world after ${maxAttempts} attempts`;
    }
    
    this.displayBiomeCounts();
  }
  
  async generateWorldLayers() {
    const seed = Math.random();
    const generator = new WorldGenerator(this.worldWidth, this.worldHeight, seed);
    
    // Generate height map
    this.statusEl.textContent = 'Generating terrain...';
    this.heightMap = generator.generateHeightMap();
    await this.renderLayer('height');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Generate moisture map
    this.statusEl.textContent = 'Generating moisture...';
    this.moistureMap = generator.generateMoistureMap();
    await this.renderLayer('moisture');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Generate temperature map
    this.statusEl.textContent = 'Generating temperature...';
    this.temperatureMap = generator.generateTemperatureMap();
    await this.renderLayer('temperature');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Generate biomes
    this.statusEl.textContent = 'Determining biomes...';
    this.biomeMap = [];
    this.biomeCounts = {};
    
    for (let y = 0; y < this.worldHeight; y++) {
      const row = [];
      for (let x = 0; x < this.worldWidth; x++) {
        const height = this.heightMap[y][x];
        const moisture = this.moistureMap[y][x];
        const temperature = this.temperatureMap[y][x];
        
        const biome = determineBiome(height, moisture, temperature);
        row.push(biome);
        
        this.biomeCounts[biome.id] = (this.biomeCounts[biome.id] || 0) + 1;
      }
      this.biomeMap.push(row);
      
      // Render progressively every few rows
      if (y % 5 === 0) {
        this.renderBiomes(y + 1);
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    
    this.renderBiomes(this.worldHeight);
  }
  
  async renderLayer(type) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        let value;
        
        switch (type) {
          case 'height':
            value = this.heightMap[y][x];
            break;
          case 'moisture':
            value = this.moistureMap[y][x];
            break;
          case 'temperature':
            value = this.temperatureMap[y][x];
            break;
        }
        
        const color = Math.floor(value * 255);
        this.renderer.setPixel(x, y, color, color, color);
      }
      
      if (y % 10 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    
    this.renderer.render();
  }
  
  renderBiomes(upToRow) {
    for (let y = 0; y < upToRow; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const biome = this.biomeMap[y][x];
        this.renderer.setPixel(x, y, ...biome.color);
      }
    }
    this.renderer.render();
  }
  
  displayBiomeCounts() {
    const biomeList = Object.values(BIOMES);
    let html = '<div style="margin-top: 8px; font-size: 11px;">';
    
    for (const biome of biomeList) {
      const count = this.biomeCounts[biome.id] || 0;
      const percentage = ((count / (this.worldWidth * this.worldHeight)) * 100).toFixed(1);
      const met = count >= biome.minRequired ? '✓' : '✗';
      
      html += `<div>${met} ${biome.name}: ${count} (${percentage}%) [min: ${biome.minRequired}]</div>`;
    }
    
    html += '</div>';
    this.biomeCountsEl.innerHTML = html;
  }
}

// Initialize
new WorldManager();