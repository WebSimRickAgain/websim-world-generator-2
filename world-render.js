import { getMaterial } from './biome-system.js';

export class WorldRenderer {
  constructor(worldManager) {
    this.wm = worldManager;
  }
  
  async renderSurfaceHeights(heights) {
    for (let x = 0; x < this.wm.worldWidth; x++) {
      const { y: surfaceY, waterLevel } = heights[x];
      
      for (let y = 0; y < this.wm.worldHeight; y++) {
        if (y < waterLevel) {
          this.wm.renderer.setPixel(x, y, 135, 206, 235); // Sky
        } else if (y < surfaceY) {
          this.wm.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.wm.renderer.setPixel(x, y, 100, 100, 100); // Ground
        }
      }
      
      if (x % 50 === 0) {
        this.wm.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    }
    this.wm.renderer.render();
  }
  
  async renderBaseLayer(layer, surfaceHeights) {
    for (let y = 0; y < this.wm.worldHeight; y++) {
      for (let x = 0; x < this.wm.worldWidth; x++) {
        const { waterLevel } = surfaceHeights[x];
        
        if (layer[y][x]) {
          this.wm.renderer.setPixel(x, y, 100, 100, 100);
        } else if (y >= waterLevel) {
          this.wm.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.wm.renderer.setPixel(x, y, 135, 206, 235); // Sky
        }
      }
      
      if (y % 20 === 0) {
        this.wm.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    }
    this.wm.renderer.render();
  }
  
  async renderMaterials(materialMap) {
    for (let y = 0; y < this.wm.worldHeight; y++) {
      for (let x = 0; x < this.wm.worldWidth; x++) {
        const materialId = materialMap[y][x];
        if (materialId === 'static' || materialId === 'noise') {
          const isStatic = materialId === 'static';
          const val = Math.random() > 0.5 ? 255 : 0;
          const r = isStatic ? val : Math.random() * 255;
          const g = isStatic ? val : Math.random() * 255;
          const b = isStatic ? val : Math.random() * 255;
          this.wm.renderer.setPixel(x, y, r, g, b);
        } else {
          const material = getMaterial(materialId);
          this.wm.renderer.setPixel(x, y, ...material.color);
        }
      }
      
      if (y % 20 === 0) {
        this.wm.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 1));
      }
    }
    this.wm.renderer.render();
  }
  
  renderGameView() {
    // Clear
    for (let i = 0; i < this.wm.renderer.imageData.data.length; i += 4) {
      this.wm.renderer.imageData.data[i] = 0;
      this.wm.renderer.imageData.data[i + 1] = 0;
      this.wm.renderer.imageData.data[i + 2] = 0;
      this.wm.renderer.imageData.data[i + 3] = 255;
    }
    
    // Render visible world tiles
    const startX = Math.floor(this.wm.camera.x);
    const startY = Math.floor(this.wm.camera.y);
    const endX = Math.min(this.wm.worldWidth, startX + this.wm.renderer.viewWidth);
    const endY = Math.min(this.wm.worldHeight, startY + this.wm.renderer.viewHeight);
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.wm.materialMap[y][x];
        const screenX = x - startX;
        const screenY = y - startY;
        
        if (materialId === 'static' || materialId === 'noise') {
          const isStatic = materialId === 'static';
          const val = Math.random() > 0.5 ? 255 : 0;
          const r = isStatic ? val : Math.random() * 255;
          const g = isStatic ? val : Math.random() * 255;
          const b = isStatic ? val : Math.random() * 255;
          this.wm.renderer.setPixel(screenX, screenY, r, g, b);
        } else {
          const material = getMaterial(materialId);
          this.wm.renderer.setPixel(screenX, screenY, ...material.color);
        }
      }
    }
    
    // Render crates
    if (this.wm.crateManager.crates) {
      for (const crate of this.wm.crateManager.crates) {
        // Only render if in view
        if (crate.x + crate.width >= startX && crate.x < endX &&
            crate.y + crate.height >= startY && crate.y < endY) {
          
          // Brown crate color
          for (let cy = 0; cy < crate.height; cy++) {
            for (let cx = 0; cx < crate.width; cx++) {
              const screenX = crate.x + cx - startX;
              const screenY = crate.y + cy - startY;
              
              // Border
              if (cx === 0 || cx === crate.width - 1 || cy === 0 || cy === crate.height - 1) {
                this.wm.renderer.setPixel(screenX, screenY, 101, 67, 33);
              } else {
                this.wm.renderer.setPixel(screenX, screenY, 139, 90, 43);
              }
            }
          }
        }
      }
    }
    
    // Render projectiles
    if (this.wm.projectileManager.projectiles) {
      for (const proj of this.wm.projectileManager.projectiles) {
        const screenX = Math.floor(proj.x - startX);
        const screenY = Math.floor(proj.y - startY);
        
        // Draw projectile (red for bombs)
        for (let py = -1; py <= 1; py++) {
          for (let px = -1; px <= 1; px++) {
            this.wm.renderer.setPixel(screenX + px, screenY + py, 50, 50, 50);
          }
        }
        this.wm.renderer.setPixel(screenX, screenY, 200, 50, 50);
      }
    }
    
    // Render player
    this.wm.player.render(this.wm.renderer, this.wm.camera);
    
    // Display world and player first
    this.wm.renderer.render();
    
    // Render UI overlays on top
    this.wm.uiManager.render();
  }
}