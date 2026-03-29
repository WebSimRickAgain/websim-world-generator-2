export class UIManager {
  constructor(canvas, player, magicBag) {
    this.canvas = canvas;
    this.player = player;
    this.magicBag = magicBag;
    this.inventoryOpen = false;
    
    // Bounds for click detection
    this.inventoryButtonBounds = null;
    this.inventoryPanelBounds = null;
    this.inventorySlotBounds = null;
    this.hotbarSlotBounds = null;
    this.bagAreaBounds = null;
    this.heatButtonBounds = null;
    this.coolButtonBounds = null;
    
    // Bag simulation
    this.bagWidth = 60;
    this.bagHeight = 80;
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
    this.updateBagSimulation();
  }
  
  updateBagSimulation() {
    // Clear bag
    this.bagPixels = Array(this.bagHeight).fill(0).map(() => Array(this.bagWidth).fill(null));
    
    // Get all materials and their counts
    const materials = Object.keys(this.magicBag.materials).filter(m => this.magicBag.materials[m] > 0);
    
    // Fill from bottom up
    let currentY = this.bagHeight - 1;
    let currentX = 0;
    
    for (const material of materials) {
      let count = this.magicBag.materials[material];
      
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
    
    // Simple falling physics - particles settle
    for (let iteration = 0; iteration < 3; iteration++) {
      for (let y = this.bagHeight - 2; y >= 0; y--) {
        for (let x = 0; x < this.bagWidth; x++) {
          if (this.bagPixels[y][x] !== null && this.bagPixels[y + 1][x] === null) {
            // Fall down
            this.bagPixels[y + 1][x] = this.bagPixels[y][x];
            this.bagPixels[y][x] = null;
          }
        }
      }
    }
  }
  
  handleInventorySlotClick(slotIndex) {
    // Move items between inventory and hotbar
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.player.inventory[material];
      
      // First try to add to an existing stack of the same material
      for (let i = 0; i < 10; i++) {
        if (this.player.hotbar[i] && this.player.hotbar[i].material === material) {
          const space = 99 - this.player.hotbar[i].count;
          if (space > 0) {
            const toMove = Math.min(count, space);
            this.player.hotbar[i].count += toMove;
            this.player.inventory[material] -= toMove;
            if (this.player.inventory[material] <= 0) {
              delete this.player.inventory[material];
            }
            return;
          }
        }
      }

      // If no existing stack or stack is full, find an empty slot
      for (let i = 0; i < 10; i++) {
        if (!this.player.hotbar[i]) {
          this.player.hotbar[i] = { material, count: Math.min(count, 99) };
          this.player.inventory[material] -= Math.min(count, 99);
          if (this.player.inventory[material] <= 0) {
            delete this.player.inventory[material];
          }
          return;
        }
      }
    }
  }
  
  toggleInventory() {
    this.inventoryOpen = !this.inventoryOpen;
    if (this.inventoryOpen) {
      this.updateBagSimulation();
    }
  }
  
  closeInventory() {
    this.inventoryOpen = false;
  }
  
  handleBagAreaClick() {
    // Get material from selected hotbar slot
    const selectedItem = this.player.hotbar[this.player.selectedSlot];
    if (selectedItem && selectedItem.count > 0) {
      const amount = Math.min(selectedItem.count, 10); // Add 10 at a time
      this.magicBag.addMaterial(selectedItem.material, amount);
      selectedItem.count -= amount;
      if (selectedItem.count <= 0) {
        this.player.hotbar[this.player.selectedSlot] = null;
      }
      this.updateBagSimulation();
    }
  }

  checkUIClick(px, py) {
    // Check inventory button
    if (this.inventoryButtonBounds) {
      const btn = this.inventoryButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.toggleInventory();
        return true;
      }
    }
    
    // Check inventory panel clicks
    if (this.inventoryOpen) {
      // Check bag area
      if (this.bagAreaBounds) {
        const bag = this.bagAreaBounds;
        if (px >= bag.x && px <= bag.x + bag.width && py >= bag.y && py <= bag.y + bag.height) {
          this.handleBagAreaClick();
          return true;
        }
      }
      
      // Check heat/cool buttons
      if (this.heatButtonBounds) {
        const btn = this.heatButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.heat();
          this.updateBagSimulation();
          return true;
        }
      }
      
      if (this.coolButtonBounds) {
        const btn = this.coolButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.cool();
          this.updateBagSimulation();
          return true;
        }
      }
      
      if (this.inventorySlotBounds) {
        for (let i = 0; i < this.inventorySlotBounds.length; i++) {
          const slot = this.inventorySlotBounds[i];
          if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
            this.handleInventorySlotClick(i);
            return true;
          }
        }
      }
      if (this.inventoryPanelBounds) {
        const pb = this.inventoryPanelBounds;
        if (px >= pb.x && px <= pb.x + pb.width && py >= pb.y && py <= pb.y + pb.height) {
          return true;
        }
      }
    }
    
    // Check hotbar slots
    if (this.hotbarSlotBounds) {
      for (let i = 0; i < this.hotbarSlotBounds.length; i++) {
        const slot = this.hotbarSlotBounds[i];
        if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
          this.player.selectHotbarSlot(i);
          return true;
        }
      }
    }
    
    return false;
  }
  
  renderInventoryButton() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    const btnSize = 40;
    const margin = 10;
    
    // Inventory button
    ctx.fillStyle = this.inventoryOpen ? 'rgba(100, 100, 100, 0.9)' : 'rgba(60, 60, 60, 0.8)';
    ctx.fillRect(margin, margin, btnSize, btnSize);
    
    ctx.strokeStyle = this.inventoryOpen ? '#fff' : '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(margin, margin, btnSize, btnSize);
    
    ctx.fillStyle = '#fff';
    const iconSize = 8;
    const iconSpacing = 4;
    ctx.fillRect(margin + 10, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    
    this.inventoryButtonBounds = { x: margin, y: margin, width: btnSize, height: btnSize };
    
    ctx.restore();
  }
  
  renderInventoryPanel() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    // Import getMaterial for rendering bag pixels
    import('./biome-system.js').then(module => {
      this.getMaterial = module.getMaterial;
    });
    
    // Scale panel for smaller screens
    const maxWidth = this.canvas.width - 20;
    const maxHeight = this.canvas.height - 20;
    const cols = 6; // Reduced to make room for bag
    const rows = 5;
    const baseSpacing = 5;
    
    let slotSize = 45;
    let spacing = baseSpacing;
    let bagDisplayWidth = 120;
    let bagDisplayHeight = 160;
    let panelWidth = slotSize * cols + spacing * (cols - 1) + bagDisplayWidth + 60;
    let panelHeight = Math.max(slotSize * rows + spacing * (rows - 1) + 80, bagDisplayHeight + 120);
    
    if (panelWidth > maxWidth || panelHeight > maxHeight) {
      const scaleX = maxWidth / panelWidth;
      const scaleY = maxHeight / panelHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      slotSize *= scale;
      spacing *= scale;
      bagDisplayWidth *= scale;
      bagDisplayHeight *= scale;
      panelWidth = slotSize * cols + spacing * (cols - 1) + bagDisplayWidth + 60 * scale;
      panelHeight = Math.max(slotSize * rows + spacing * (rows - 1) + 80 * scale, bagDisplayHeight + 120 * scale);
    }
    
    const panelX = (this.canvas.width - panelWidth) / 2;
    const panelY = (this.canvas.height - panelHeight) / 2;
    
    this.inventoryPanelBounds = { x: panelX, y: panelY, width: panelWidth, height: panelHeight };
    
    // Panel background
    ctx.fillStyle = 'rgba(40, 40, 40, 0.95)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
    
    // Panel border
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
    
    // Title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(12, 16 * (slotSize/45))}px monospace`;
    ctx.fillText('Inventory', panelX + 15, panelY + 25);
    
    // Close hint
    ctx.font = `${Math.max(9, 12 * (slotSize/45))}px monospace`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Press Tab or Esc to close', panelX + 15, panelY + 45);
    
    // Render inventory grid (left side)
    const startX = panelX + 15;
    const startY = panelY + 60;
    
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    this.inventorySlotBounds = [];
    
    for (let i = 0; i < 30; i++) { // 5 rows x 6 cols = 30 slots
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * (slotSize + spacing);
      const y = startY + row * (slotSize + spacing);
      
      // Slot background
      ctx.fillStyle = 'rgba(80, 80, 80, 0.6)';
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Item in slot
      if (i < materials.length) {
        const material = materials[i];
        const count = this.player.inventory[material];
        
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
        const textWidth = ctx.measureText(material).width;
        ctx.fillText(material, x + (slotSize - textWidth) / 2, y + slotSize * 0.45);
        
        ctx.font = `bold ${Math.max(9, 12 * (slotSize/45))}px monospace`;
        ctx.fillText(`×${count}`, x + 5, y + slotSize * 0.85);
        
        this.inventorySlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
    // Render Magic Bag (right side)
    const bagX = startX + cols * (slotSize + spacing) + 20;
    const bagY = startY;
    
    // Bag title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(11, 14 * (slotSize/45))}px monospace`;
    ctx.fillText('Magic Bag', bagX, bagY - 10);
    
    // Temperature
    ctx.font = `${Math.max(9, 11 * (slotSize/45))}px monospace`;
    ctx.fillStyle = this.magicBag.temperature > 100 ? '#ff6666' : this.magicBag.temperature < 0 ? '#6666ff' : '#aaa';
    ctx.fillText(`${Math.round(this.magicBag.temperature)}°C`, bagX, bagY + 10);
    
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
          // Get material color dynamically if available
          let color = [150, 150, 150]; // Default gray
          if (material === 'static' || material === 'noise') {
            const isStatic = material === 'static';
            const val = Math.random() > 0.5 ? 255 : 0;
            color = isStatic ? [val, val, val] : [Math.random() * 255, Math.random() * 255, Math.random() * 255];
          } else if (this.getMaterial) {
            const mat = this.getMaterial(material);
            color = mat.color;
          } else {
            // Fallback colors for common materials
            const fallbackColors = {
              dirt: [139, 90, 43],
              packedDirt: [110, 70, 30],
              stone: [128, 128, 128],
              sandstone: [210, 180, 140],
              sand: [244, 164, 96],
              snow: [240, 248, 255],
              packedSnow: [220, 238, 255],
              water: [65, 105, 225],
              wood: [101, 67, 33],
              coal: [40, 40, 40],
              iron: [192, 192, 192],
              gold: [255, 215, 0]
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
    
    ctx.restore();
  }
  
  renderHotbar() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    // Scale hotbar for small screens
    const maxHotbarWidth = this.canvas.width - 20;
    const baseTotalWidth = 45 * 10 + 4 * 9;
    const scale = Math.min(1, maxHotbarWidth / baseTotalWidth);
    
    const slotSize = 45 * scale;
    const spacing = 4 * scale;
    const totalWidth = slotSize * 10 + spacing * 9;
    const startX = (this.canvas.width - totalWidth) / 2;
    const bottomY = this.canvas.height - (slotSize + 15);
    
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(startX - 5, bottomY - 5, totalWidth + 10, slotSize + 10);
    
    // Render each slot
    this.hotbarSlotBounds = [];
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
      ctx.strokeStyle = i === this.player.selectedSlot ? '#fff' : '#666';
      ctx.lineWidth = i === this.player.selectedSlot ? 3 : 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Slot number
      ctx.fillStyle = i === this.player.selectedSlot ? '#fff' : '#aaa';
      ctx.font = `${Math.max(8, 11 * scale)}px monospace`;
      ctx.fillText(i === 9 ? '0' : String(i + 1), x + 4 * scale, y + 14 * scale);
      
      // Item in slot
      const item = this.player.hotbar[i];
      if (item) {
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(7, 9 * scale)}px monospace`;
        const textWidth = ctx.measureText(item.material).width;
        ctx.fillText(item.material, x + (slotSize - textWidth) / 2, y + slotSize * 0.5);
        
        ctx.font = `bold ${Math.max(8, 11 * scale)}px monospace`;
        ctx.fillText(`×${item.count}`, x + 4 * scale, y + slotSize * 0.75);
        
        // Show brush size if applicable
        if (item.brushSize && item.brushSize > 1) {
          ctx.font = `${Math.max(7, 9 * scale)}px monospace`;
          ctx.fillStyle = '#aaa';
          ctx.fillText(`${item.brushSize}x${item.brushSize}`, x + 4 * scale, y + slotSize * 0.95);
        }
      }
      
      // Store bounds for click detection
      this.hotbarSlotBounds[i] = { x, y, width: slotSize, height: slotSize };
    }
    
    ctx.restore();
  }
  


  render() {
    this.renderHotbar();
    
    if (this.inventoryOpen) {
      this.renderInventoryPanel();
    }
    
    this.renderInventoryButton();
  }
}