export class HotbarUIManager {
  constructor(uiManager) {
    this.ui = uiManager;
    this.hotbarSlotBounds = null;
  }
  
  checkClick(px, py) {
    if (this.hotbarSlotBounds) {
      for (let i = 0; i < this.hotbarSlotBounds.length; i++) {
        const slot = this.hotbarSlotBounds[i];
        if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
          this.ui.player.selectHotbarSlot(i);
          return true;
        }
      }
    }
    return false;
  }
  
  render() {
    const ctx = this.ui.canvas.getContext('2d');
    ctx.save();
    
    // Scale hotbar for small screens
    const maxHotbarWidth = this.ui.canvas.width - 20;
    const baseTotalWidth = 45 * 10 + 4 * 9;
    const scale = Math.min(1, maxHotbarWidth / baseTotalWidth);
    
    const slotSize = 45 * scale;
    const spacing = 4 * scale;
    const totalWidth = slotSize * 10 + spacing * 9;
    const startX = (this.ui.canvas.width - totalWidth) / 2;
    const bottomY = this.ui.canvas.height - (slotSize + 15);
    
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(startX - 5, bottomY - 5, totalWidth + 10, slotSize + 10);
    
    // Render each slot
    this.hotbarSlotBounds = [];
    for (let i = 0; i < 10; i++) {
      const x = startX + i * (slotSize + spacing);
      const y = bottomY;
      
      // Slot background
      if (i === this.ui.player.selectedSlot) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      } else {
        ctx.fillStyle = 'rgba(60, 60, 60, 0.8)';
      }
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = i === this.ui.player.selectedSlot ? '#fff' : '#666';
      ctx.lineWidth = i === this.ui.player.selectedSlot ? 3 : 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Slot number
      ctx.fillStyle = i === this.ui.player.selectedSlot ? '#fff' : '#aaa';
      ctx.font = `${Math.max(8, 11 * scale)}px monospace`;
      ctx.fillText(i === 9 ? '0' : String(i + 1), x + 4 * scale, y + 14 * scale);
      
      // Item in slot
      const item = this.ui.player.hotbar[i];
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
}