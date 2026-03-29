import { InventoryUI } from './inventory-ui.js';
import { HotbarUI } from './hotbar-ui.js';

export class UIManager {
  constructor(canvas, player, magicBag) {
    this.canvas = canvas;
    this.player = player;
    this.magicBag = magicBag;
    this.inventoryOpen = false;
    
    this.inventoryUI = new InventoryUI(this);
    this.hotbarUI = new HotbarUI(this);
    
    this.inventoryUI.updateBagSimulation();
  }
  
  // removed updateBagSimulation() - moved to InventoryUI
  // removed handleInventorySlotClick() - moved to InventoryUI
  
  toggleInventory() {
    this.inventoryOpen = !this.inventoryOpen;
    if (this.inventoryOpen) {
      this.inventoryUI.updateBagSimulation();
    }
  }
  
  closeInventory() {
    this.inventoryOpen = false;
  }
  
  // removed handleBagAreaClick() - moved to InventoryUI

  checkUIClick(px, py) {
    if (this.inventoryUI.checkClick(px, py)) {
      return true;
    }
    
    if (this.hotbarUI.checkClick(px, py)) {
      return true;
    }
    
    return false;
  }
  
  // removed renderInventoryButton() - moved to InventoryUI
  
  // removed renderInventoryPanel() - moved to InventoryUI
  
  // removed renderHotbar() - moved to HotbarUI

  render() {
    this.hotbarUI.render();
    
    if (this.inventoryOpen) {
      this.inventoryUI.renderInventoryPanel();
    }
    
    this.inventoryUI.renderInventoryButton();
  }
}