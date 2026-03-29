import { getMaterial } from './biome-system.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 4;
    this.height = 8;
    
    this.vx = 0;
    this.vy = 0;
    
    // Modular stats
    this.stats = {
      speed: 3,
      jumpPower: 8,
      jumpHeight: 8, // multiplier for jump
      gravity: 0.4,
      maxFallSpeed: 12,
      
      // Mining stats
      miningSpeed: 1.0,
      diggingSpeed: 1.0,
      cuttingSpeed: 1.0,
      miningRange: 40, // pixels from center
      
      // Collection
      collectionRange: 50 // pixels from center for auto-pickup
    };
    
    this.onGround = false;
    
    this.keys = {
      left: false,
      right: false,
      jump: false
    };
    
    // Mining properties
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
  
  getCenterX() {
    return this.x + this.width / 2;
  }
  
  getCenterY() {
    return this.y + this.height / 2;
  }
  
  update(worldMap, worldWidth, worldHeight) {
    // Smooth horizontal movement
    if (this.keys.left) {
      this.vx -= 0.6;
    }
    if (this.keys.right) {
      this.vx += 0.6;
    }
    
    // Friction
    if (!this.keys.left && !this.keys.right) {
      this.vx *= 0.6; // High friction when not holding keys
    } else {
      this.vx *= 0.85; // Air/movement resistance
    }
    
    if (Math.abs(this.vx) < 0.1) this.vx = 0;
    if (this.vx > this.stats.speed) this.vx = this.stats.speed;
    if (this.vx < -this.stats.speed) this.vx = -this.stats.speed;
    
    // Apply gravity
    this.vy += this.stats.gravity;
    if (this.vy > this.stats.maxFallSpeed) {
      this.vy = this.stats.maxFallSpeed;
    }
    
    // Jumping
    if (this.keys.jump && this.onGround) {
      this.vy = -this.stats.jumpPower * (this.stats.jumpHeight / 8);
      this.onGround = false;
    }
    
    // Move and collide using sub-stepping for precise physics
    const moveSteps = Math.ceil(Math.max(Math.abs(this.vx), Math.abs(this.vy)));
    this.onGround = false;
    
    if (moveSteps > 0) {
      const stepX = this.vx / moveSteps;
      const stepY = this.vy / moveSteps;
      
      for (let i = 0; i < moveSteps; i++) {
        // Move X
        this.x += stepX;
        if (this.hasCollision(worldMap, worldWidth, worldHeight)) {
          this.x -= stepX;
          const sign = Math.sign(stepX);
          for (let j = 0; j < 10; j++) {
            this.x += sign * 0.1;
            if (this.hasCollision(worldMap, worldWidth, worldHeight)) {
              this.x -= sign * 0.1;
              break;
            }
          }
          this.vx = 0;
        }
        
        // Move Y
        this.y += stepY;
        if (this.hasCollision(worldMap, worldWidth, worldHeight)) {
          this.y -= stepY;
          const sign = Math.sign(stepY);
          for (let j = 0; j < 10; j++) {
            this.y += sign * 0.1;
            if (this.hasCollision(worldMap, worldWidth, worldHeight)) {
              this.y -= sign * 0.1;
              break;
            }
          }
          if (this.vy > 0) {
            this.onGround = true;
          }
          this.vy = 0;
        }
      }
    }
  }
  
  hasCollision(worldMap, worldWidth, worldHeight) {
    const left = Math.floor(this.x);
    const right = Math.floor(this.x + this.width - 0.01);
    const top = Math.floor(this.y);
    const bottom = Math.floor(this.y + this.height - 0.01);
    
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (this.isSolid(worldMap, x, y, worldWidth, worldHeight)) {
          return true;
        }
      }
    }
    return false;
  }
  
  isSolid(worldMap, x, y, worldWidth, worldHeight) {
    if (x < 0 || x >= worldWidth || y < 0 || y >= worldHeight) {
      return true; // World boundaries are solid
    }
    
    const materialId = worldMap[Math.floor(y)][Math.floor(x)];
    const material = getMaterial(materialId);
    
    return material ? material.solid : false;
  }
  
  getToolInfo(tool) {
    const tools = {
      shovel: { 
        actionType: 'mine',
        radius: 1, 
        speedMultiplier: 3, 
        materials: ['dirt', 'sand', 'snow', 'grass', 'scorchedDirt', 'packedDirt', 'packedSnow'],
        speedStat: 'diggingSpeed'
      },
      pickaxe: { 
        actionType: 'mine',
        radius: 1, 
        speedMultiplier: 3, 
        materials: ['stone', 'deepstone', 'coal', 'iron', 'gold', 'diamond', 'hellstone', 'rubyOre', 'sapphireOre', 'emeraldOre', 'amethystOre', 'topazOre', 'sandstone', 'packedSnow', 'packedDirt', 'obsidian'],
        speedStat: 'miningSpeed'
      },
      axe: { 
        actionType: 'mine',
        radius: 1, 
        speedMultiplier: 3, 
        materials: [],
        speedStat: 'cuttingSpeed'
      },
      bomb: { 
        actionType: 'throw',
        throwSpeed: 8,
        explosionRadius: 5
      },
      torch: {
        actionType: 'place',
        placesBlock: 'fire',
        brushSize: 1
      },
      bucket: {
        actionType: 'mine',
        radius: 0,
        speedMultiplier: 5,
        materials: ['water', 'lava', 'oil'],
        speedStat: 'miningSpeed'
      }
    };
    
    return tools[tool] || null;
  }
  
  cycleBrushSize() {
    const sizes = [1, 2, 4];
    const selectedItem = this.getSelectedItem();
    if (!selectedItem) return;
    
    // Allow any item to be a brush now for painting materials
    if (!selectedItem.brushSize) {
      selectedItem.brushSize = 1;
    }
    
    const currentIndex = sizes.indexOf(selectedItem.brushSize);
    const nextIndex = (currentIndex + 1) % sizes.length;
    selectedItem.brushSize = sizes[nextIndex];
  }
  
  startMining(worldX, worldY, getMaterial, worldMap, worldWidth, worldHeight, isRightClick = false) {
    const selectedItem = this.getSelectedItem();
    const toolInfo = selectedItem ? this.getToolInfo(selectedItem.material) : null;
    
    // Handle throw action (bombs)
    if (!isRightClick && toolInfo && toolInfo.actionType === 'throw') {
      return; // Throwing is handled instantly, not a mining action
    }

    // Right click drops/paints with material
    if (isRightClick && selectedItem) {
      const isTool = toolInfo && (toolInfo.actionType === 'mine' || toolInfo.actionType === 'throw');
      if (!isTool) {
        this.miningTarget = { x: worldX, y: worldY, actionType: 'place_material' };
        this.miningProgress = 0; // Instant placement
        return;
      }
    }
    
    // Handle brush placement (left click)
    if (!isRightClick && toolInfo && (toolInfo.actionType === 'brush' || toolInfo.actionType === 'place')) {
      this.miningTarget = { x: worldX, y: worldY, actionType: toolInfo.actionType };
      this.miningProgress = 0;
      return;
    }
    
    // Handle mining with raycast
    const centerX = this.getCenterX();
    const centerY = this.getCenterY();
    const dx = worldX - centerX;
    const dy = worldY - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // Check if in range
    if (distance > this.stats.miningRange) {
      return;
    }
    
    // Check line of sight from player center to target
    const steps = Math.ceil(distance);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const checkX = Math.floor(centerX + dx * t);
      const checkY = Math.floor(centerY + dy * t);
      
      if (checkX >= 0 && checkX < worldWidth && checkY >= 0 && checkY < worldHeight) {
        const material = worldMap[checkY][checkX];
        const matInfo = getMaterial(material);
        
        // If we hit a solid block before reaching target, mine that instead
        if (matInfo.solid && matInfo.destructible) {
          this.miningTarget = { x: checkX, y: checkY, actionType: 'mine' };
          this.miningProgress = 0;
          return;
        }
      }
    }
    
    // Target is clear or we reached it
    if (worldX >= 0 && worldX < worldWidth && worldY >= 0 && worldY < worldHeight) {
      const material = worldMap[Math.floor(worldY)][Math.floor(worldX)];
      const matInfo = getMaterial(material);
      
      // Check if material is destructible OR if our tool specifically targets this material
      const selectedItem = this.getSelectedItem();
      const toolInfo = selectedItem ? this.getToolInfo(selectedItem.material) : null;
      const toolTargetsMaterial = toolInfo && toolInfo.materials && toolInfo.materials.includes(material);
      
      if (matInfo.destructible || toolTargetsMaterial) {
        this.miningTarget = { x: worldX, y: worldY, actionType: 'mine' };
        this.miningProgress = 0;
      }
    }
  }
  
  updateMining(worldMap, worldWidth, worldHeight, getMaterial, deltaTime = 1) {
    if (!this.miningTarget) return null;
    
    const { x, y, actionType } = this.miningTarget;
    
    // Check if target is still in range
    const centerX = this.getCenterX();
    const centerY = this.getCenterY();
    const dx = x - centerX;
    const dy = y - centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > this.stats.miningRange) {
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
    
    const selectedItem = this.getSelectedItem();
    const toolInfo = selectedItem ? this.getToolInfo(selectedItem.material) : null;
    const toolTargetsMaterial = toolInfo && toolInfo.materials && toolInfo.materials.includes(materialId);
    
    // Only check destructibility if we're actually mining
    if (actionType === 'mine' && !material.destructible && !toolTargetsMaterial) {
      this.miningTarget = null;
      return null;
    }
    
    // Handle placement actions
    if (actionType === 'place' || actionType === 'brush' || actionType === 'place_material') {
      let placesBlock = null;
      let brushSize = 1;

      if (actionType === 'place_material') {
        placesBlock = selectedItem.material;
        brushSize = selectedItem.brushSize || 1;
      } else if (toolInfo && toolInfo.placesBlock) {
        placesBlock = toolInfo.placesBlock;
        brushSize = actionType === 'brush' ? (selectedItem.brushSize || toolInfo.brushSize || 1) : 1;
      }

      if (placesBlock) {
        const results = [];
        let itemsAvailable = selectedItem.count;
        
        // Place blocks in brush pattern
        const halfSize = Math.floor(brushSize / 2);
        for (let dy = -halfSize; dy < brushSize - halfSize; dy++) {
          for (let dx = -halfSize; dx < brushSize - halfSize; dx++) {
            if (itemsAvailable <= 0) break;
            const px = x + dx;
            const py = y + dy;
            
            if (px >= 0 && px < worldWidth && py >= 0 && py < worldHeight) {
              const targetMat = worldMap[py][px];
              if (targetMat === 'air' || !getMaterial(targetMat).solid) {
                results.push({ 
                  x: px, 
                  y: py, 
                  material: targetMat, 
                  placeBlock: placesBlock,
                  consumeItem: true
                });
                itemsAvailable--;
              }
            }
          }
        }
        
        if (results.length > 0) {
          this.miningProgress = 0;
          this.miningTarget = null;
          return results;
        }
      }
      return null;
    }
    
    // Check for tool bonus (empty hand mines at base speed)
    let speedMultiplier = 1;
    let miningRadius = 0;
    let statMultiplier = 1;
    
    if (selectedItem) {
      if (toolInfo && toolInfo.actionType === 'mine') {
        miningRadius = toolInfo.radius;
        if (toolInfo.materials.length === 0 || toolInfo.materials.includes(materialId)) {
          speedMultiplier = toolInfo.speedMultiplier;
        } else {
          // Tool doesn't work on this material - no bonus
          speedMultiplier = 0.5;
        }
        // Apply stat multiplier
        statMultiplier = this.stats[toolInfo.speedStat] || 1;
      }
    }
    
    // Progress mining based on hardness, tool, and stats
    const miningSpeed = (1 / (material.hardness || 1)) * speedMultiplier * statMultiplier;
    this.miningProgress += miningSpeed * deltaTime;
    
    // Block broken
    if (this.miningProgress >= 1) {
      this.miningProgress = 0;
      const targetPos = this.miningTarget;
      this.miningTarget = null;
      
      // Mine primary block and radius if tool has one
      const results = [];
      const centerX = Math.floor(targetPos.x);
      const centerY = Math.floor(targetPos.y);
      
      // Always mine the center block
      const centerMat = worldMap[centerY][centerX];
      const centerMatInfo = getMaterial(centerMat);
      if (centerMatInfo.destructible || (toolInfo && toolInfo.materials && toolInfo.materials.includes(centerMat))) {
        results.push({ x: centerX, y: centerY, material: centerMat });
      }
      
      // Mine radius if applicable
      if (miningRadius > 0) {
        for (let dy = -miningRadius; dy <= miningRadius; dy++) {
          for (let dx = -miningRadius; dx <= miningRadius; dx++) {
            if (dx === 0 && dy === 0) continue; // Skip center (already added)
            
            const nx = centerX + dx;
            const ny = centerY + dy;
            
            if (nx >= 0 && nx < worldWidth && ny >= 0 && ny < worldHeight) {
              const mat = worldMap[ny][nx];
              const matInfo = getMaterial(mat);
              
              if (matInfo.destructible || (toolInfo && toolInfo.materials && toolInfo.materials.includes(mat))) {
                results.push({ x: nx, y: ny, material: mat });
              }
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
    
    // Draw mining reach circle (subtle)
    const centerX = this.getCenterX() - camera.x;
    const centerY = this.getCenterY() - camera.y;
    const reachRadius = this.stats.miningRange;
    
    // Draw circle outline at reach distance (sparse points for performance)
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
      const px = Math.floor(centerX + Math.cos(angle) * reachRadius);
      const py = Math.floor(centerY + Math.sin(angle) * reachRadius);
      renderer.setPixel(px, py, 100, 100, 150); // Faint blue
    }
    
    // Draw mining indicator
    if (this.miningTarget) {
      const targetScreenX = Math.floor(this.miningTarget.x - camera.x);
      const targetScreenY = Math.floor(this.miningTarget.y - camera.y);
      
      // Draw crosshair
      const progress = this.miningProgress;
      const color = Math.floor(progress * 255);
      
      renderer.setPixel(targetScreenX, targetScreenY, 255, 255, 0);
      renderer.setPixel(targetScreenX + 1, targetScreenY, 255, color, 0);
      renderer.setPixel(targetScreenX - 1, targetScreenY, 255, color, 0);
      renderer.setPixel(targetScreenX, targetScreenY + 1, 255, color, 0);
      renderer.setPixel(targetScreenX, targetScreenY - 1, 255, color, 0);
      
      // Draw line from player to target
      const dx = targetScreenX - centerX;
      const dy = targetScreenY - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.floor(dist);
      
      for (let i = 0; i < steps; i += 3) {
        const t = i / dist;
        const lx = Math.floor(centerX + dx * t);
        const ly = Math.floor(centerY + dy * t);
        renderer.setPixel(lx, ly, 200, 200, 100);
      }
    }
  }
}