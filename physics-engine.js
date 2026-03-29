import { getMaterial } from './biome-system.js';

export class PhysicsEngine {
  constructor(worldManager) {
    this.wm = worldManager;
    this.physicsQueue = new Set();
    this.floatingCheckCounter = 0;
  }

  markForPhysics(x, y) {
    if (x >= 0 && x < this.wm.worldWidth && y >= 0 && y < this.wm.worldHeight) {
      this.physicsQueue.add(`${x},${y}`);
    }
  }

  checkFloatingBlocks() {
    this.floatingCheckCounter++;
    
    if (this.floatingCheckCounter < 5) return;
    this.floatingCheckCounter = 0;
    
    const startX = Math.max(0, this.wm.camera.x - 50);
    const endX = Math.min(this.wm.worldWidth, this.wm.camera.x + this.wm.renderer.viewWidth + 50);
    const startY = Math.max(0, this.wm.camera.y - 50);
    const endY = Math.min(this.wm.worldHeight, this.wm.camera.y + this.wm.renderer.viewHeight + 50);
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.wm.materialMap[y][x];
        const material = getMaterial(materialId);
        
        if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water' || materialId === 'lava' || materialId === 'moltenIron' || materialId === 'moltenGold' || materialId === 'oil') && y < this.wm.worldHeight - 1) {
          const below = this.wm.materialMap[y + 1][x];
          const belowMat = getMaterial(below);
          
          if (!belowMat.solid || (materialId === 'water' && below !== 'water' && !belowMat.solid)) {
            this.physicsQueue.add(`${x},${y}`);
          }
          
          // Fluids check for spreading
          if (materialId === 'water' || materialId === 'lava' || materialId === 'moltenIron' || materialId === 'moltenGold' || materialId === 'oil') {
            const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
            const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
            const lMat = getMaterial(left);
            const rMat = getMaterial(right);
            if (!lMat.solid || !rMat.solid) {
              this.physicsQueue.add(`${x},${y}`);
            }
          }
        }
      }
    }
  }

  updateFallingBlocks() {
    const fluidUpdates = [];
    const solidUpdates = [];
    
    const toProcess = Array.from(this.physicsQueue).slice(0, 2000);
    
    for (const key of toProcess) {
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.wm.worldHeight - 1) continue;
      
      const materialId = this.wm.materialMap[y][x];
      
      if (materialId === 'water' || materialId === 'lava' || materialId === 'moltenIron' || materialId === 'moltenGold' || materialId === 'oil') {
        fluidUpdates.push({ x, y, materialId });
      } else {
        solidUpdates.push({ x, y, materialId });
      }
    }
    
    // Process fluids with cellular automata
    const processed = new Set();
    for (const { x, y, materialId } of fluidUpdates) {
      if (this.wm.materialMap[y][x] !== materialId) {
        continue;
      }
      
      if (processed.has(`${x},${y}`)) continue;
      processed.add(`${x},${y}`);
      
      const below = y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x] : 'stone';
      const belowMat = getMaterial(below);
      
      // Priority 1: Fall down
      if (!belowMat.solid && below !== materialId) {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below;
        
        const temp = this.wm.temperatureMap[y][x];
        this.wm.temperatureMap[y + 1][x] = temp;
        this.wm.temperatureMap[y][x] = below === 'air' ? 20 : temp;
        
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        processed.add(`${x},${y + 1}`);
        continue;
      }
      
      // Priority 2: Cellular automata horizontal spreading
      // Count fluid levels to determine flow direction
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      // Calculate pressure (fluid height above)
      let pressure = 0;
      for (let checkY = y - 1; checkY >= Math.max(0, y - 8); checkY--) {
        if (this.wm.materialMap[checkY][x] === materialId) {
          pressure++;
        } else {
          break;
        }
      }
      
      // Calculate left and right fluid levels
      let leftLevel = 0;
      let rightLevel = 0;
      
      if (x > 0) {
        for (let checkY = y; checkY < this.wm.worldHeight && checkY < y + 10; checkY++) {
          if (this.wm.materialMap[checkY][x - 1] === materialId) {
            leftLevel++;
          } else {
            break;
          }
        }
      }
      
      if (x < this.wm.worldWidth - 1) {
        for (let checkY = y; checkY < this.wm.worldHeight && checkY < y + 10; checkY++) {
          if (this.wm.materialMap[checkY][x + 1] === materialId) {
            rightLevel++;
          } else {
            break;
          }
        }
      }
      
      const lMat = getMaterial(left);
      const rMat = getMaterial(right);
      
      // Flow to lower level or spread if equal
      const canFlowLeft = !lMat.solid && left !== materialId && (leftLevel < pressure || leftLevel === 0);
      const canFlowRight = !rMat.solid && right !== materialId && (rightLevel < pressure || rightLevel === 0);
      
      if (canFlowLeft && canFlowRight) {
        // Flow to the side with less fluid, or randomly if equal
        const flowLeft = leftLevel < rightLevel || (leftLevel === rightLevel && Math.random() < 0.5);
        
        if (flowLeft) {
          this.wm.materialMap[y][x - 1] = materialId;
          this.wm.materialMap[y][x] = left;
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x - 1] = temp;
          this.wm.temperatureMap[y][x] = left === 'air' ? 20 : temp;
          this.markForPhysics(x - 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x - 1},${y}`);
        } else {
          this.wm.materialMap[y][x + 1] = materialId;
          this.wm.materialMap[y][x] = right;
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x + 1] = temp;
          this.wm.temperatureMap[y][x] = right === 'air' ? 20 : temp;
          this.markForPhysics(x + 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x + 1},${y}`);
        }
      } else if (canFlowLeft) {
        this.wm.materialMap[y][x - 1] = materialId;
        this.wm.materialMap[y][x] = left;
        const temp = this.wm.temperatureMap[y][x];
        this.wm.temperatureMap[y][x - 1] = temp;
        this.wm.temperatureMap[y][x] = left === 'air' ? 20 : temp;
        this.markForPhysics(x - 1, y);
        this.markForPhysics(x, y);
        processed.add(`${x - 1},${y}`);
      } else if (canFlowRight) {
        this.wm.materialMap[y][x + 1] = materialId;
        this.wm.materialMap[y][x] = right;
        const temp = this.wm.temperatureMap[y][x];
        this.wm.temperatureMap[y][x + 1] = temp;
        this.wm.temperatureMap[y][x] = right === 'air' ? 20 : temp;
        this.markForPhysics(x + 1, y);
        this.markForPhysics(x, y);
        processed.add(`${x + 1},${y}`);
      }
    }
    
    // Process solid falling blocks
    for (const { x, y, materialId } of solidUpdates) {
      if (processed.has(`${x},${y}`)) continue;
      
      const material = getMaterial(materialId);
      
      // Infection logic for static/noise
      if (materialId === 'static' || materialId === 'noise') {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
              const nMat = this.wm.materialMap[ny][nx];
              if (nMat !== 'air' && nMat !== 'static' && nMat !== 'noise') {
                if (Math.random() < 0.2) { // 20% chance to infect neighbor when disturbed
                  this.wm.materialMap[ny][nx] = Math.random() > 0.5 ? 'static' : 'noise';
                  this.markForPhysics(nx, ny);
                }
              }
            }
          }
        }
      }
      
      if (!material.falling && materialId !== 'dirt' && materialId !== 'grass' && materialId !== 'snow') {
        continue;
      }
      
      if (this.wm.materialMap[y][x] !== materialId) continue;
      
      const below = this.wm.materialMap[y + 1][x];
      const belowMat = getMaterial(below);
      
      // Helper to wake up surrounding blocks when something moves
      const wakeNeighbors = (ox, oy) => {
        this.markForPhysics(ox - 1, oy);
        this.markForPhysics(ox + 1, oy);
        this.markForPhysics(ox, oy - 1);
      };
      
      // Special interaction: Gravel crushing ash into oil
      if (materialId === 'gravel' && below === 'ash') {
        this.wm.materialMap[y + 1][x] = 'oil';
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        wakeNeighbors(x, y);
        processed.add(`${x},${y}`);
        continue;
      }
      
      if (!belowMat.solid && below !== materialId) {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below;
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        wakeNeighbors(x, y);
        continue;
      }
      
      const leftBelow = x > 0 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x - 1] : 'stone';
      const rightBelow = x < this.wm.worldWidth - 1 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x + 1] : 'stone';
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      const lbMat = getMaterial(leftBelow);
      const rbMat = getMaterial(rightBelow);
      const lMat = getMaterial(left);
      const rMat = getMaterial(right);
      
      const canSlideLeft = !lbMat.solid && !lMat.solid && leftBelow !== materialId;
      const canSlideRight = !rbMat.solid && !rMat.solid && rightBelow !== materialId;
      
      if (canSlideLeft && canSlideRight) {
        if (Math.random() < 0.5) {
          this.wm.materialMap[y + 1][x - 1] = materialId;
          this.wm.materialMap[y][x] = leftBelow;
          this.markForPhysics(x - 1, y + 1);
          this.markForPhysics(x, y);
          wakeNeighbors(x, y);
        } else {
          this.wm.materialMap[y + 1][x + 1] = materialId;
          this.wm.materialMap[y][x] = rightBelow;
          this.markForPhysics(x + 1, y + 1);
          this.markForPhysics(x, y);
          wakeNeighbors(x, y);
        }
      } else if (canSlideLeft) {
        this.wm.materialMap[y + 1][x - 1] = materialId;
        this.wm.materialMap[y][x] = leftBelow;
        this.markForPhysics(x - 1, y + 1);
        this.markForPhysics(x, y);
        wakeNeighbors(x, y);
      } else if (canSlideRight) {
        this.wm.materialMap[y + 1][x + 1] = materialId;
        this.wm.materialMap[y][x] = rightBelow;
        this.markForPhysics(x + 1, y + 1);
        this.markForPhysics(x, y);
        wakeNeighbors(x, y);
      }
    }
    
    this.physicsQueue.clear();
  }
}