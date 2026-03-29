import { BagUIManager } from './bag-ui.js';
import { InventoryUIManager } from './inventory-ui.js';
import { HotbarUIManager } from './hotbar-ui.js';

export class UIManager {
  constructor(canvas, player, magicBag) {
    this.canvas = canvas;
    this.player = player;
    this.magicBag = magicBag;
    this.inventoryOpen = false;
    
    this.inventoryButtonBounds = null;
    
    this.bagUI = new BagUIManager(this);
    this.inventoryUI = new InventoryUIManager(this);
    this.hotbarUI = new HotbarUIManager(this);
    
    this.bagUI.updateBagSimulation();
  }
  
  // removed updateBagSimulation() - moved to BagUIManager
  // removed handleInventorySlotClick() - moved to InventoryUIManager
  
  toggleInventory() {
    this.inventoryOpen = !this.inventoryOpen;
    if (this.inventoryOpen) {
      this.bagUI.updateBagSimulation();
    }
  }
  
  closeInventory() {
    this.inventoryOpen = false;
  }
  
  // removed handleBagAreaClick() - moved to BagUIManager

  checkUIClick(px, py) {
    if (this.inventoryButtonBounds) {
      const btn = this.inventoryButtonBounds;
      if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
        this.toggleInventory();
        return true;
      }
    }
    
    if (this.inventoryOpen) {
      if (this.bagUI.checkClick(px, py)) return true;
      if (this.inventoryUI.checkClick(px, py)) return true;
    }
    
    if (this.hotbarUI.checkClick(px, py)) return true;
    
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
  
  // removed renderInventoryPanel() - moved to InventoryUIManager
  // removed renderHotbar() - moved to HotbarUIManager

  render() {
    this.hotbarUI.render();
    
    if (this.inventoryOpen) {
      this.inventoryUI.render();
    }
    
    this.renderInventoryButton();
  }
}