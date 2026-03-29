export class InventoryUIManager {
  constructor(uiManager) {
    this.ui = uiManager;
    this.inventoryPanelBounds = null;
    this.inventorySlotBounds = null;
  }
  
  handleInventorySlotClick(slotIndex) {
    const materials = Object.keys(this.ui.player.inventory).filter(m => this.ui.player.inventory[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.ui.player.inventory[material];
      
      for (let i = 0; i < 10; i++) {
        if (this.ui.player.hotbar[i] && this.ui.player.hotbar[i].material === material) {
          const space = 99 - this.ui.player.hotbar[i].count;
          if (space > 0) {
            const toMove = Math.min(count, space);
            this.ui.player.hotbar[i].count += toMove;
            this.ui.player.inventory[material] -= toMove;
            if (this.ui.player.inventory[material] <= 0) {
              delete this.ui.player.inventory[material];
            }
            return;
          }
        }
      }

      for (let i = 0; i < 10; i++) {
        if (!this.ui.player.hotbar[i]) {
          this.ui.player.hotbar[i] = { material, count: Math.min(count, 99) };
          this.ui.player.inventory[material] -= Math.min(count, 99);
          if (this.ui.player.inventory[material] <= 0) {
            delete this.ui.player.inventory[material];
          }
          return;
        }
      }
    }
  }

  checkClick(px, py) {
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
        return true; // Click caught by panel
      }
    }
    
    return false;
  }

  render() {
    const ctx = this.ui.canvas.getContext('2d');
    ctx.save();
    
    const maxWidth = this.ui.canvas.width - 20;
    const maxHeight = this.ui.canvas.height - 20;
    const cols = 6;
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
    
    const panelX = (this.ui.canvas.width - panelWidth) / 2;
    const panelY = (this.ui.canvas.height - panelHeight) / 2;
    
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
    
    const materials = Object.keys(this.ui.player.inventory).filter(m => this.ui.player.inventory[m] > 0);
    this.inventorySlotBounds = [];
    
    for (let i = 0; i < 30; i++) {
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
        const count = this.ui.player.inventory[material];
        
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
        const textWidth = ctx.measureText(material).width;
        ctx.fillText(material, x + (slotSize - textWidth) / 2, y + slotSize * 0.45);
        
        ctx.font = `bold ${Math.max(9, 12 * (slotSize/45))}px monospace`;
        ctx.fillText(`×${count}`, x + 5, y + slotSize * 0.85);
        
        this.inventorySlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
    // Delegate bag render to BagUIManager
    const bagX = startX + cols * (slotSize + spacing) + 20;
    const bagY = startY;
    this.ui.bagUI.render(ctx, bagX, bagY, slotSize, bagDisplayWidth, bagDisplayHeight);
    
    ctx.restore();
  }
}