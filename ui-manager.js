export class UIManager {
  constructor(canvas, player, magicBag) {
    this.canvas = canvas;
    this.player = player;
    this.magicBag = magicBag;
    this.inventoryOpen = false;
    this.magicBagOpen = false;
    
    // Bounds for click detection
    this.inventoryButtonBounds = null;
    this.magicBagButtonBounds = null;
    this.inventoryPanelBounds = null;
    this.magicBagPanelBounds = null;
    this.inventorySlotBounds = null;
    this.hotbarSlotBounds = null;
    this.bagSlotBounds = null;
    this.heatButtonBounds = null;
    this.coolButtonBounds = null;
    this.pourButtonBounds = null;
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
      this.magicBagOpen = false;
    }
  }
  
  toggleMagicBag() {
    this.magicBagOpen = !this.magicBagOpen;
    if (this.magicBagOpen) {
      this.inventoryOpen = false;
    }
  }
  
  closeInventory() {
    this.inventoryOpen = false;
  }
  
  closeMagicBag() {
    this.magicBagOpen = false;
  }
  
  handleMagicBagSlotClick(slotIndex) {
    const materials = Object.keys(this.magicBag.materials).filter(m => this.magicBag.materials[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.magicBag.materials[material];
      
      // Try to move to hotbar
      for (let i = 0; i < 10; i++) {
        if (this.player.hotbar[i] && this.player.hotbar[i].material === material) {
          const space = 99 - this.player.hotbar[i].count;
          if (space > 0) {
            const toMove = Math.min(count, space);
            this.player.hotbar[i].count += toMove;
            this.magicBag.removeMaterial(material, toMove);
            return;
          }
        }
      }
      
      for (let i = 0; i < 10; i++) {
        if (!this.player.hotbar[i]) {
          const toMove = Math.min(count, 99);
          this.player.hotbar[i] = { material, count: toMove };
          this.magicBag.removeMaterial(material, toMove);
          return;
        }
      }
    }
  }
  
  handleInventoryToBagClick(slotIndex) {
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.player.inventory[material];
      
      this.magicBag.addMaterial(material, count);
      delete this.player.inventory[material];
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
    
    // Check magic bag button
    if (this.magicBagButtonBounds) {
      const btn = this.magicBagButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.toggleMagicBag();
        return true;
      }
    }
    
    // Check inventory panel clicks
    if (this.inventoryOpen) {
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
    
    // Check magic bag panel clicks
    if (this.magicBagOpen) {
      if (this.heatButtonBounds) {
        const btn = this.heatButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.heat(100);
          return true;
        }
      }
      
      if (this.coolButtonBounds) {
        const btn = this.coolButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.magicBag.cool(100);
          return true;
        }
      }
      
      if (this.bagSlotBounds) {
        for (let i = 0; i < this.bagSlotBounds.length; i++) {
          const slot = this.bagSlotBounds[i];
          if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
            this.handleMagicBagSlotClick(i);
            return true;
          }
        }
      }
      
      if (this.magicBagPanelBounds) {
        const pb = this.magicBagPanelBounds;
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
    
    // Magic bag button (to the right)
    const bagX = margin + btnSize + 10;
    ctx.fillStyle = this.magicBagOpen ? 'rgba(100, 100, 100, 0.9)' : 'rgba(60, 60, 60, 0.8)';
    ctx.fillRect(bagX, margin, btnSize, btnSize);
    
    ctx.strokeStyle = this.magicBagOpen ? '#fff' : '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(bagX, margin, btnSize, btnSize);
    
    // Bag icon (simple pouch shape)
    ctx.fillStyle = '#fff';
    ctx.fillRect(bagX + 12, margin + 12, 16, 16);
    ctx.fillRect(bagX + 15, margin + 8, 10, 6);
    
    this.magicBagButtonBounds = { x: bagX, y: margin, width: btnSize, height: btnSize };
    
    ctx.restore();
  }
  
  renderInventoryPanel() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    // Scale panel for smaller screens
    const maxWidth = this.canvas.width - 20;
    const maxHeight = this.canvas.height - 20;
    const cols = 8;
    const rows = 5;
    const baseSpacing = 5;
    
    let slotSize = 45;
    let spacing = baseSpacing;
    let panelWidth = slotSize * cols + spacing * (cols - 1) + 30;
    let panelHeight = slotSize * rows + spacing * (rows - 1) + 80;
    
    if (panelWidth > maxWidth || panelHeight > maxHeight) {
      const scaleX = maxWidth / panelWidth;
      const scaleY = maxHeight / panelHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      slotSize *= scale;
      spacing *= scale;
      panelWidth = slotSize * cols + spacing * (cols - 1) + 30 * scale;
      panelHeight = slotSize * rows + spacing * (rows - 1) + 80 * scale;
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
    ctx.fillText('Inventory', panelX + 15 * (slotSize/45), panelY + 25 * (slotSize/45));
    
    // Close hint
    ctx.font = `${Math.max(9, 12 * (slotSize/45))}px monospace`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Press Tab or Esc to close', panelX + 15 * (slotSize/45), panelY + 45 * (slotSize/45));
    
    // Render inventory grid
    const startX = panelX + 15 * (slotSize/45);
    const startY = panelY + 60 * (slotSize/45);
    
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    this.inventorySlotBounds = [];
    
    for (let i = 0; i < 40; i++) { // 5 rows x 8 cols = 40 slots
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
        ctx.fillText(`×${count}`, x + 5 * (slotSize/45), y + slotSize * 0.85);
        
        this.inventorySlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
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
        const toolInfo = this.player.getToolInfo(item.material);
        if (toolInfo && toolInfo.actionType === 'brush' && item.brushSize) {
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
  
  renderMagicBagPanel() {
    const ctx = this.canvas.getContext('2d');
    ctx.save();
    
    const maxWidth = this.canvas.width - 20;
    const maxHeight = this.canvas.height - 20;
    const cols = 6;
    const rows = 4;
    
    let slotSize = 45;
    let spacing = 5;
    let panelWidth = slotSize * cols + spacing * (cols - 1) + 30;
    let panelHeight = slotSize * rows + spacing * (rows - 1) + 120;
    
    if (panelWidth > maxWidth || panelHeight > maxHeight) {
      const scaleX = maxWidth / panelWidth;
      const scaleY = maxHeight / panelHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      slotSize *= scale;
      spacing *= scale;
      panelWidth = slotSize * cols + spacing * (cols - 1) + 30 * scale;
      panelHeight = slotSize * rows + spacing * (rows - 1) + 120 * scale;
    }
    
    const panelX = (this.canvas.width - panelWidth) / 2;
    const panelY = (this.canvas.height - panelHeight) / 2;
    
    this.magicBagPanelBounds = { x: panelX, y: panelY, width: panelWidth, height: panelHeight };
    
    // Panel background
    ctx.fillStyle = 'rgba(40, 40, 40, 0.95)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
    
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
    
    // Title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(12, 16 * (slotSize/45))}px monospace`;
    ctx.fillText('Magic Bag', panelX + 15, panelY + 25);
    
    // Temperature display
    ctx.font = `${Math.max(10, 12 * (slotSize/45))}px monospace`;
    ctx.fillStyle = this.magicBag.temperature > 100 ? '#ff6666' : this.magicBag.temperature < 0 ? '#6666ff' : '#aaa';
    ctx.fillText(`Temp: ${Math.round(this.magicBag.temperature)}°C`, panelX + 15, panelY + 45);
    
    // Heat/Cool buttons
    const btnWidth = 60 * (slotSize/45);
    const btnHeight = 25 * (slotSize/45);
    const btnY = panelY + 55;
    
    ctx.fillStyle = 'rgba(200, 100, 100, 0.8)';
    ctx.fillRect(panelX + 15, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX + 15, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.font = `${Math.max(9, 11 * (slotSize/45))}px monospace`;
    ctx.fillText('Heat', panelX + 25, btnY + 17);
    this.heatButtonBounds = { x: panelX + 15, y: btnY, width: btnWidth, height: btnHeight };
    
    ctx.fillStyle = 'rgba(100, 100, 200, 0.8)';
    ctx.fillRect(panelX + 85, btnY, btnWidth, btnHeight);
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(panelX + 85, btnY, btnWidth, btnHeight);
    ctx.fillStyle = '#fff';
    ctx.fillText('Cool', panelX + 95, btnY + 17);
    this.coolButtonBounds = { x: panelX + 85, y: btnY, width: btnWidth, height: btnHeight };
    
    // Material slots
    const startX = panelX + 15;
    const startY = panelY + 95;
    
    const materials = Object.keys(this.magicBag.materials).filter(m => this.magicBag.materials[m] > 0);
    this.bagSlotBounds = [];
    
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * (slotSize + spacing);
      const y = startY + row * (slotSize + spacing);
      
      ctx.fillStyle = 'rgba(80, 80, 80, 0.6)';
      ctx.fillRect(x, y, slotSize, slotSize);
      
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      if (i < materials.length) {
        const material = materials[i];
        const count = this.magicBag.materials[material];
        
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
        const textWidth = ctx.measureText(material).width;
        ctx.fillText(material, x + (slotSize - textWidth) / 2, y + slotSize * 0.45);
        
        ctx.font = `bold ${Math.max(9, 12 * (slotSize/45))}px monospace`;
        ctx.fillText(`×${count}`, x + 5, y + slotSize * 0.85);
        
        this.bagSlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
    ctx.restore();
  }

  render() {
    this.renderHotbar();
    
    if (this.inventoryOpen) {
      this.renderInventoryPanel();
    }
    
    if (this.magicBagOpen) {
      this.renderMagicBagPanel();
    }
    
    this.renderInventoryButton();
  }
}