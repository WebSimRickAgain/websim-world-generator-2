export class CrateManager {
  constructor(worldManager) {
    this.wm = worldManager;
    this.crates = [];
  }
  
  spawnCrates(materialMap) {
    this.crates = [];
    const crateSpacing = 80; // Average spacing between crates
    
    // Spawn crates in a grid pattern with randomization
    for (let y = 50; y < this.wm.worldHeight - 10; y += crateSpacing) {
      for (let x = 50; x < this.wm.worldWidth - 10; x += crateSpacing) {
        // Add randomness to position
        const rx = x + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        const ry = y + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        
        // Check if this is air and has ground below
        if (rx >= 0 && rx < this.wm.worldWidth - 8 && ry >= 0 && ry < this.wm.worldHeight - 8) {
          let canPlace = true;
          
          // Check if 8x8 area is air
          for (let cy = 0; cy < 8 && canPlace; cy++) {
            for (let cx = 0; cx < 8 && canPlace; cx++) {
              const mat = materialMap[ry + cy][rx + cx];
              if (mat !== 'air') {
                canPlace = false;
              }
            }
          }
          
          // Check if there's ground below (within 20 pixels)
          if (canPlace) {
            let hasGround = false;
            for (let checkDepth = 8; checkDepth < 28; checkDepth++) {
              if (ry + checkDepth >= this.wm.worldHeight) break;
              
              for (let cx = 0; cx < 8; cx++) {
                const below = materialMap[ry + checkDepth][rx + cx];
                if (below !== 'air' && below !== 'water') {
                  hasGround = true;
                  break;
                }
              }
              
              if (hasGround) break;
            }
            
            if (hasGround) {
              // Random tool type
              const tools = ['shovel', 'pickaxe', 'axe', 'bucket'];
              const tool = tools[Math.floor(Math.random() * tools.length)];
              
              this.crates.push({
                x: rx,
                y: ry,
                width: 8,
                height: 8,
                tool: tool,
                hasBomb: Math.random() < 0.8 // 80% chance of bomb
              });
            }
          }
        }
      }
    }
  }
  
  checkCollisions() {
    if (!this.wm.player) return;
    
    const playerBounds = {
      x: this.wm.player.x,
      y: this.wm.player.y,
      width: this.wm.player.width,
      height: this.wm.player.height
    };
    
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const crate = this.crates[i];
      
      if (playerBounds.x < crate.x + crate.width &&
          playerBounds.x + playerBounds.width > crate.x &&
          playerBounds.y < crate.y + crate.height &&
          playerBounds.y + playerBounds.height > crate.y) {
        
        this.wm.player.addToInventory(crate.tool, 1);
        
        if (crate.hasBomb) {
          this.wm.player.addToInventory('bomb', 1);
        }
        
        this.crates.splice(i, 1);
      }
    }
  }
}