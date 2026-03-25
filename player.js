export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 16;
    this.height = 32;
    
    this.vx = 0;
    this.vy = 0;
    
    this.speed = 3;
    this.jumpPower = 8;
    this.gravity = 0.4;
    this.maxFallSpeed = 12;
    
    this.onGround = false;
    
    this.keys = {
      left: false,
      right: false,
      jump: false
    };
    
    // Mining properties
    this.miningRange = 50; // pixels
    this.miningProgress = 0;
    this.miningTarget = null;
    
    // Inventory
    this.inventory = {};
    
    // Hotbar (10 slots)
    this.hotbar = new Array(10).fill(null);
    this.selectedSlot = 0;
  }
  
  selectHotbarSlot(slot) {
    if (slot >= 0 && slot < 10) {
      this.selectedSlot = slot;
    }
  }
  
  getSelectedItem() {
    return this.hotbar[this.selectedSlot];
  }
  
  addToInventory(material, amount = 1) {
    this.inventory[material] = (this.inventory[material] || 0) + amount;
    
    // Try to add to existing hotbar slot with same material
    for (let i = 0; i < 10; i++) {
      if (this.hotbar[i] && this.hotbar[i].material === material) {
        this.hotbar[i].count += amount;
        this.inventory[material] -= amount;
        if (this.inventory[material] <= 0) {
          delete this.inventory[material];
        }
        return;
      }
    }
    
    // Try to add to empty hotbar slot
    for (let i = 0; i < 10; i++) {
      if (!this.hotbar[i]) {
        const toAdd = Math.min(amount, this.inventory[material]);
        this.hotbar[i] = { material, count: toAdd };
        this.inventory[material] -= toAdd;
        if (this.inventory[material] <= 0) {
          delete this.inventory[material];
        }
        return;
      }
    }
  }
  
  update(worldMap, worldWidth, worldHeight) {
    // Horizontal movement
    if (this.keys.left) {
      this.vx = -this.speed;
    } else if (this.keys.right) {
      this.vx = this.speed;
    } else {
      this.vx *= 0.8; // Friction
    }
    
    // Apply gravity
    this.vy += this.gravity;
    if (this.vy > this.maxFallSpeed) {
      this.vy = this.maxFallSpeed;
    }
    
    // Jumping
    if (this.keys.jump && this.onGround) {
      this.vy = -this.jumpPower;
      this.onGround = false;
    }
    
    // Move and collide
    this.x += this.vx;
    this.checkCollisionX(worldMap, worldWidth, worldHeight);
    
    this.y += this.vy;
    this.checkCollisionY(worldMap, worldWidth, worldHeight);
  }
  
  checkCollisionX(worldMap, worldWidth, worldHeight) {
    const left = Math.floor(this.x);
    const right = Math.floor(this.x + this.width);
    const top = Math.floor(this.y);
    const bottom = Math.floor(this.y + this.height);
    
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (this.isSolid(worldMap, x, y, worldWidth, worldHeight)) {
          if (this.vx > 0) {
            // Moving right
            this.x = x - this.width - 1;
          } else if (this.vx < 0) {
            // Moving left
            this.x = x + 1;
          }
          this.vx = 0;
          return;
        }
      }
    }
  }
  
  checkCollisionY(worldMap, worldWidth, worldHeight) {
    const left = Math.floor(this.x);
    const right = Math.floor(this.x + this.width);
    const top = Math.floor(this.y);
    const bottom = Math.floor(this.y + this.height);
    
    this.onGround = false;
    
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (this.isSolid(worldMap, x, y, worldWidth, worldHeight)) {
          if (this.vy > 0) {
            // Falling down
            this.y = y - this.height - 1;
            this.onGround = true;
          } else if (this.vy < 0) {
            // Moving up
            this.y = y + 1;
          }
          this.vy = 0;
          return;
        }
      }
    }
  }
  
  isSolid(worldMap, x, y, worldWidth, worldHeight) {
    if (x < 0 || x >= worldWidth || y < 0 || y >= worldHeight) {
      return true; // World boundaries are solid
    }
    
    const material = worldMap[Math.floor(y)][Math.floor(x)];
    
    // Air and water are not solid
    return material !== 'air' && material !== 'water';
  }
  
  getToolInfo(tool) {
    const tools = {
      shovel: { radius: 2, speedMultiplier: 3, materials: ['dirt', 'sand', 'snow', 'grass'] },
      pickaxe: { radius: 2, speedMultiplier: 3, materials: ['stone', 'deepstone', 'coal', 'iron', 'gold', 'diamond'] },
      axe: { radius: 2, speedMultiplier: 3, materials: [] }, // Will be used for wood later
      bomb: { radius: 5, speedMultiplier: 100, materials: [] } // Bombs destroy everything in large radius instantly
    };
    
    return tools[tool] || null;
  }
  
  startMining(worldX, worldY, getMaterial) {
    const dx = worldX - (this.x + this.width / 2);
    const dy = worldY - (this.y + this.height / 2);
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance <= this.miningRange) {
      this.miningTarget = { x: worldX, y: worldY };
      this.miningProgress = 0;
    }
  }
  
  updateMining(worldMap, worldWidth, worldHeight, getMaterial, deltaTime = 1) {
    if (!this.miningTarget) return null;
    
    const { x, y } = this.miningTarget;
    
    // Check if target is still in range
    const dx = x - (this.x + this.width / 2);
    const dy = y - (this.y + this.height / 2);
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > this.miningRange) {
      this.miningTarget = null;
      this.miningProgress = 0;
      return null;
    }
    
    // Check if block exists
    if (x < 0 || x >= worldWidth || y < 0 || y >= worldHeight) {
      this.miningTarget = null;
      return null;
    }
    
    const materialId = worldMap[Math.floor(y)][Math.floor(x)];
    const material = getMaterial(materialId);
    
    if (!material.destructible) {
      this.miningTarget = null;
      return null;
    }
    
    // Check for tool bonus
    let speedMultiplier = 1;
    let miningRadius = 1;
    
    const selectedItem = this.getSelectedItem();
    if (selectedItem) {
      const toolInfo = this.getToolInfo(selectedItem.material);
      if (toolInfo) {
        miningRadius = toolInfo.radius;
        if (toolInfo.materials.length === 0 || toolInfo.materials.includes(materialId)) {
          speedMultiplier = toolInfo.speedMultiplier;
        }
      }
    }
    
    // Progress mining based on hardness and tool
    const miningSpeed = (1 / (material.hardness || 1)) * speedMultiplier;
    this.miningProgress += miningSpeed * deltaTime;
    
    // Block broken
    if (this.miningProgress >= 1) {
      this.miningProgress = 0;
      const targetPos = this.miningTarget;
      this.miningTarget = null;
      
      // Mine in radius
      const results = [];
      const centerX = Math.floor(targetPos.x);
      const centerY = Math.floor(targetPos.y);
      
      for (let dy = -miningRadius + 1; dy < miningRadius; dy++) {
        for (let dx = -miningRadius + 1; dx < miningRadius; dx++) {
          const nx = centerX + dx;
          const ny = centerY + dy;
          
          if (nx >= 0 && nx < worldWidth && ny >= 0 && ny < worldHeight) {
            const mat = worldMap[ny][nx];
            const matInfo = getMaterial(mat);
            
            if (matInfo.destructible) {
              results.push({ x: nx, y: ny, material: mat });
            }
          }
        }
      }
      
      return results.length > 0 ? results : null;
    }
    
    return null;
  }
  
  stopMining() {
    this.miningTarget = null;
    this.miningProgress = 0;
  }
  
  render(renderer, camera) {
    const screenX = this.x - camera.x;
    const screenY = this.y - camera.y;
    
    // Draw player as a simple colored rectangle
    for (let py = 0; py < this.height; py++) {
      for (let px = 0; px < this.width; px++) {
        renderer.setPixel(
          Math.floor(screenX + px),
          Math.floor(screenY + py),
          255, 100, 100 // Red player
        );
      }
    }
    
    // Draw mining indicator
    if (this.miningTarget) {
      const targetScreenX = Math.floor(this.miningTarget.x - camera.x);
      const targetScreenY = Math.floor(this.miningTarget.y - camera.y);
      
      // Draw progress as outline
      const progress = Math.floor(this.miningProgress * 255);
      renderer.setPixel(targetScreenX, targetScreenY, 255, 255, 0);
      renderer.setPixel(targetScreenX + 1, targetScreenY, progress, progress, 0);
      renderer.setPixel(targetScreenX, targetScreenY + 1, progress, progress, 0);
    }
  }
}