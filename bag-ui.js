export class BagUIManager {
  constructor(uiManager) {
    this.ui = uiManager;
    this.bagWidth = 60;
    this.bagHeight = 80;
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
    this.bagAreaBounds = null;
    this.heatButtonBounds = null;
    this.coolButtonBounds = null;
    
    import('./biome-system.js').then(module => {
      this.getMaterial = module.getMaterial;
    });
  }
  
  updateBagSimulation() {
    // Clear bag
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
    
    const materials = Object.keys(this.ui.magicBag.materials).filter(m => this.ui.magicBag.materials[m] > 0);
    
    let currentY = this.bagHeight - 1;
    let currentX = 0;
    
    for (const material of materials) {
      let count = this.ui.magicBag.materials[material];
      
      while (count > 0 && currentY >= 0) {
        if (currentX >= this.bagWidth) {
          currentX = 0;
          currentY--;
          if (currentY < 0) break;
        }
        
        this.bagPixels[currentY][currentX] = material;
        currentX++;
        count--;
      }
    }
    
    for (let iteration = 0; iteration < 3; iteration++) {
      for (let y = this.bagHeight - 2; y >= 0; y--) {
        for (let x = 0; x < this.bagWidth; x++) {
          if (this.bagPixels[y][x] !== null && this.bagPixels[y + 1][x] === null) {
            this.bagPixels[y + 1][x] = this.bagPixels[y][x];
            this.bagPixels[y][x] = null;
          }
        }
      }
    }
  }
  
  handleBagAreaClick() {
    const selectedItem = this.ui.player.hotbar[this.ui.player.selectedSlot];
    if (selectedItem && selectedItem.count > 0) {
      const amount = Math.min(selectedItem.count, 10);
      this.ui.magicBag.addMaterial(selectedItem.material, amount);
      selectedItem.count -= amount;
      if (selectedItem.count <= 0) {
        this.ui.player.hotbar[this.ui.player.selectedSlot] = null;
      }
      this.updateBagSimulation();
    }
  }

  checkClick(px, py) {
    if (this.bagAreaBounds) {
      const bag = this.bagAreaBounds;
      if (px >= bag.x && px <= bag.x + bag.width && py >= bag.y && py <= bag.y + bag.height) {
        this.handleBagAreaClick();
        return true;
      }
    }
    
    if (this.heatButtonBounds) {
      const btn = this.heatButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.ui.magicBag.heat();
        this.updateBagSimulation();
        return true;
      }
    }
    
    if (this.coolButtonBounds) {
      const btn = this.coolButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.ui.magicBag.cool();
        this.updateBagSimulation();
        return true;
      }
    }
    return false;
  }
  
  render(ctx, bagX, bagY, slotSize, bagDisplayWidth, bagDisplayHeight) {
    // Bag title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(11, 14 * (slotSize/45))}px monospace`;
    ctx.fillText('Magic Bag', bagX, bagY - 10);
    
    // Temperature
    ctx.font = `${Math.max(9, 11 * (slotSize/45))}px monospace`;
    ctx.fillStyle = this.ui.magicBag.temperature > 100 ? '#ff6666' : this.ui.magicBag.temperature < 0 ? '#6666ff' : '#aaa';
    ctx.fillText(`${Math.round(this.ui.magicBag.temperature)}°C`, bagX, bagY + 10);
    
    // Heat/Cool buttons
    const btnWidth = 50;
    const btnHeight = 20;
    const btnY = bagY + 20;
    
    ctx.fillStyle = 'rgba(200, 100, 100, 0.8)';
    ctx.fillRect(bagX, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(bagX, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
    ctx.fillText('Heat', bagX + 10, btnY + 14);
    this.heatButtonBounds = { x: bagX, y: btnY, width: btnWidth, height: btnHeight };
    
    ctx.fillStyle = 'rgba(100, 100, 200, 0.8)';
    ctx.fillRect(bagX + btnWidth + 5, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(bagX + btnWidth + 5, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.fillText('Cool', bagX + btnWidth + 15, btnY + 14);
    this.coolButtonBounds = { x: bagX + btnWidth + 5, y: btnY, width: btnWidth, height: btnHeight };
    
    // Bag visualization
    const bagVisY = btnY + 35;
    
    // Bag background
    ctx.fillStyle = 'rgba(60, 50, 40, 0.9)';
    ctx.fillRect(bagX, bagVisY, bagDisplayWidth, bagDisplayHeight);
    
    // Bag border
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(bagX, bagVisY, bagDisplayWidth, bagDisplayHeight);
    
    this.bagAreaBounds = { x: bagX, y: bagVisY, width: bagDisplayWidth, height: bagDisplayHeight };
    
    // Render bag pixels
    const pixelWidth = bagDisplayWidth / this.bagWidth;
    const pixelHeight = bagDisplayHeight / this.bagHeight;
    
    for (let y = 0; y < this.bagHeight; y++) {
      for (let x = 0; x < this.bagWidth; x++) {
        const material = this.bagPixels[y][x];
        if (material) {
          let color = [150, 150, 150];
          if (material === 'static' || material === 'noise') {
            const isStatic = material === 'static';
            const val = Math.random() > 0.5 ? 255 : 0;
            color = isStatic ? [val, val, val] : [Math.random() * 255, Math.random() * 255, Math.random() * 255];
          } else if (this.getMaterial) {
            const mat = this.getMaterial(material);
            color = mat.color;
          } else {
            const fallbackColors = {
              dirt: [139, 90, 43], packedDirt: [110, 70, 30], stone: [128, 128, 128],
              sandstone: [210, 180, 140], sand: [244, 164, 96], snow: [240, 248, 255],
              packedSnow: [220, 238, 255], water: [65, 105, 225], wood: [101, 67, 33],
              coal: [40, 40, 40], iron: [192, 192, 192], gold: [255, 215, 0]
            };
            color = fallbackColors[material] || [150, 150, 150];
          }
          
          ctx.fillStyle = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
          ctx.fillRect(
            bagX + x * pixelWidth,
            bagVisY + y * pixelHeight,
            Math.ceil(pixelWidth),
            Math.ceil(pixelHeight)
          );
        }
      }
    }
    
    // Hint text
    ctx.fillStyle = '#aaa';
    ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
    ctx.fillText('Click to add selected', bagX, bagVisY + bagDisplayHeight + 20);
    ctx.fillText('hotbar item to bag', bagX, bagVisY + bagDisplayHeight + 35);
  }
}