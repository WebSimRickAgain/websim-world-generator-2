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
        
        if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water') && y < this.wm.worldHeight - 1) {
          const below = this.wm.materialMap[y + 1][x];
          if (below === 'air' || (materialId === 'water' && below !== 'water')) {
            this.physicsQueue.add(`${x},${y}`);
          }
          
          if (materialId === 'water') {
            const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
            const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
            if (left === 'air' || right === 'air') {
              this.physicsQueue.add(`${x},${y}`);
            }
          }
        }
      }
    }
  }

  updateFallingBlocks() {
    const waterUpdates = [];
    const solidUpdates = [];
    
    const toProcess = Array.from(this.physicsQueue).slice(0, 2000);
    
    for (const key of toProcess) {
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.wm.worldHeight - 1) continue;
      
      const materialId = this.wm.materialMap[y][x];
      
      if (materialId === 'water') {
        waterUpdates.push({ x, y });
      } else {
        solidUpdates.push({ x, y, materialId });
      }
    }
    
    // Process fluids with pressure-based flow
    const processed = new Set();
    for (const { x, y } of waterUpdates) {
      const materialId = this.wm.materialMap[y][x];
      if (materialId !== 'water' && materialId !== 'lava' && materialId !== 'moltenIron' && materialId !== 'moltenGold') {
        continue;
      }
      
      if (processed.has(`${x},${y}`)) continue;
      processed.add(`${x},${y}`);
      
      const below = y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x] : 'stone';
      const belowMat = getMaterial(below);
      
      // Priority 1: Fall down
      if (below === 'air' || (!belowMat.solid && below !== materialId)) {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below === 'air' ? 'air' : below;
        
        const temp = this.wm.temperatureMap[y][x];
        this.wm.temperatureMap[y + 1][x] = temp;
        this.wm.temperatureMap[y][x] = below === 'air' ? 20 : this.wm.temperatureMap[y + 1][x];
        
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        processed.add(`${x},${y + 1}`);
        continue;
      }
      
      // Priority 2: Spread horizontally with pressure
      let pressure = 0;
      for (let checkY = y - 1; checkY >= Math.max(0, y - 5); checkY--) {
        if (this.wm.materialMap[checkY][x] === 'water') {
          pressure++;
        } else {
          break;
        }
      }
      
      const spreadRange = Math.min(3 + pressure, 8);
      
      let leftDist = 0;
      let rightDist = 0;
      
      // Check left
      for (let dx = 1; dx <= spreadRange; dx++) {
        if (x - dx < 0) break;
        const checkMat = this.wm.materialMap[y][x - dx];
        if (checkMat === 'air') {
          leftDist = dx;
          break;
        } else if (checkMat !== 'water') {
          break;
        }
      }
      
      // Check right
      for (let dx = 1; dx <= spreadRange; dx++) {
        if (x + dx >= this.wm.worldWidth) break;
        const checkMat = this.wm.materialMap[y][x + dx];
        if (checkMat === 'air') {
          rightDist = dx;
          break;
        } else if (checkMat !== 'water') {
          break;
        }
      }
      
      // Flow toward nearest air gap
      if (leftDist > 0 || rightDist > 0) {
        const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
        const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
        
        if (leftDist > 0 && rightDist > 0) {
          if (leftDist === rightDist) {
            if (Math.random() < 0.5 && left === 'air') {
              this.wm.materialMap[y][x - 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x - 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x + 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          } else {
            if (leftDist < rightDist && left === 'air') {
              this.wm.materialMap[y][x - 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x - 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = materialId;
              this.wm.materialMap[y][x] = 'air';
              const temp = this.wm.temperatureMap[y][x];
              this.wm.temperatureMap[y][x + 1] = temp;
              this.wm.temperatureMap[y][x] = 20;
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          }
        } else if (leftDist > 0 && left === 'air') {
          this.wm.materialMap[y][x - 1] = materialId;
          this.wm.materialMap[y][x] = 'air';
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x - 1] = temp;
          this.wm.temperatureMap[y][x] = 20;
          this.markForPhysics(x - 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x - 1},${y}`);
        } else if (rightDist > 0 && right === 'air') {
          this.wm.materialMap[y][x + 1] = materialId;
          this.wm.materialMap[y][x] = 'air';
          const temp = this.wm.temperatureMap[y][x];
          this.wm.temperatureMap[y][x + 1] = temp;
          this.wm.temperatureMap[y][x] = 20;
          this.markForPhysics(x + 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x + 1},${y}`);
        }
      }
    }
    
    // Process solid falling blocks
    for (const { x, y, materialId } of solidUpdates) {
      if (processed.has(`${x},${y}`)) continue;
      
      const material = getMaterial(materialId);
      
      if (!material.falling && materialId !== 'dirt' && materialId !== 'grass' && materialId !== 'snow') {
        continue;
      }
      
      if (this.wm.materialMap[y][x] !== materialId) continue;
      
      const below = this.wm.materialMap[y + 1][x];
      
      if (below === 'air' || below === 'water') {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below;
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        continue;
      }
      
      const leftBelow = x > 0 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x - 1] : 'stone';
      const rightBelow = x < this.wm.worldWidth - 1 && y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x + 1] : 'stone';
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      const canSlideLeft = (leftBelow === 'air' || leftBelow === 'water') && (left === 'air' || left === 'water');
      const canSlideRight = (rightBelow === 'air' || rightBelow === 'water') && (right === 'air' || right === 'water');
      
      if (canSlideLeft && canSlideRight) {
        if (Math.random() < 0.5) {
          this.wm.materialMap[y + 1][x - 1] = materialId;
          this.wm.materialMap[y][x] = left;
          this.markForPhysics(x - 1, y + 1);
          this.markForPhysics(x, y);
        } else {
          this.wm.materialMap[y + 1][x + 1] = materialId;
          this.wm.materialMap[y][x] = right;
          this.markForPhysics(x + 1, y + 1);
          this.markForPhysics(x, y);
        }
      } else if (canSlideLeft) {
        this.wm.materialMap[y + 1][x - 1] = materialId;
        this.wm.materialMap[y][x] = left;
        this.markForPhysics(x - 1, y + 1);
        this.markForPhysics(x, y);
      } else if (canSlideRight) {
        this.wm.materialMap[y + 1][x + 1] = materialId;
        this.wm.materialMap[y][x] = right;
        this.markForPhysics(x + 1, y + 1);
        this.markForPhysics(x, y);
      }
    }
    
    this.physicsQueue.clear();
  }
}