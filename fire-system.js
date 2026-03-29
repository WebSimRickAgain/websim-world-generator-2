import { getMaterial, FLAMMABLE_MATERIALS } from './biome-system.js';

export class FireSystem {
  constructor(worldManager) {
    this.wm = worldManager;
    this.fireBlocks = new Map();
    this.smokeBlocks = new Map();
  }

  update() {
    this.updateFire();
    this.updateSmoke();
  }

  updateFire() {
    const toRemove = [];
    const toAdd = new Map();
    
    for (const [key, burnTime] of this.fireBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      let cx = x;
      let cy = y;
      
      // Check if fire still exists
      if (this.wm.materialMap[cy][cx] !== 'fire') {
        // Displaced upward by falling solids?
        if (cy > 0 && this.wm.materialMap[cy - 1][cx] === 'fire' && !this.fireBlocks.has(`${cx},${cy - 1}`)) {
          cy = cy - 1;
          toRemove.push(key);
          toAdd.set(`${cx},${cy}`, burnTime);
        } else {
          toRemove.push(key);
          continue;
        }
      }
      
      // Produce smoke
      this.tryProduceSmoke(cx, cy);
      
      // Decrease burn time
      const newBurnTime = burnTime - 1;
      
      if (newBurnTime <= 0) {
        // Fire burns out, leave ash or charcoal based on what was burning
        const wasWood = Math.random() < 0.3; // Chance it was wood
        const byproduct = wasWood ? 'charcoal' : (Math.random() < 0.5 ? 'ash' : 'air');
        this.wm.materialMap[cy][cx] = byproduct;
        this.wm.temperatureMap[cy][cx] = 20;
        if (byproduct !== 'air') {
          this.wm.gameLoop.physics.markForPhysics(cx, cy);
          this.wm.gameLoop.physics.markForPhysics(cx, cy + 1);
          this.wm.gameLoop.physics.markForPhysics(cx - 1, cy + 1);
          this.wm.gameLoop.physics.markForPhysics(cx + 1, cy + 1);
        }
        toRemove.push(cy === y ? key : `${cx},${cy}`);
      } else {
        if (cy === y) {
          this.fireBlocks.set(key, newBurnTime);
        } else {
          toAdd.set(`${cx},${cy}`, newBurnTime);
        }
        
        // Try to spread fire to adjacent flammables
        if (Math.random() < 0.15) {
          this.trySpreadFire(cx, cy);
        }
      }
    }
    
    for (const key of toRemove) {
      this.fireBlocks.delete(key);
    }
    for (const [key, val] of toAdd.entries()) {
      this.fireBlocks.set(key, val);
    }
  }

  tryProduceSmoke(x, y) {
    if (Math.random() >= 0.5) return; // Increased smoke frequency slightly

    for (let attempts = 0; attempts < 3; attempts++) {
      const sx = x + Math.floor((Math.random() - 0.5) * 3);
      const sy = y - 1 - Math.floor(Math.random() * 2);
      
      if (sx >= 0 && sx < this.wm.worldWidth && sy >= 0 && sy < this.wm.worldHeight) {
        if (this.wm.materialMap[sy][sx] === 'air') {
          this.wm.materialMap[sy][sx] = 'smoke';
          const smokeInfo = getMaterial('smoke');
          // Vary lifetime slightly for more organic look
          const lifetime = smokeInfo.lifetime + Math.floor((Math.random() - 0.5) * 20);
          this.smokeBlocks.set(`${sx},${sy}`, lifetime);
          break;
        }
      }
    }
  }

  trySpreadFire(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          const neighborMat = this.wm.materialMap[ny][nx];
          const flammable = FLAMMABLE_MATERIALS[neighborMat];
          
          if (flammable && Math.random() < 0.2) {
            // Replace flammable material with fire
            this.wm.materialMap[ny][nx] = 'fire';
            this.fireBlocks.set(`${nx},${ny}`, flammable.burnTime);
            this.wm.temperatureMap[ny][nx] = 1000;
            this.wm.gameLoop.physics.markForPhysics(nx, ny);
            return;
          }
        }
      }
    }
  }

  tryPlaceFireNearby(x, y, burnTime) {
    for (let sdy = -1; sdy <= 1; sdy++) {
      for (let sdx = -1; sdx <= 1; sdx++) {
        const sx = x + sdx;
        const sy = y + sdy;
        
        if (sx >= 0 && sx < this.wm.worldWidth && sy >= 0 && sy < this.wm.worldHeight) {
          if (this.wm.materialMap[sy][sx] === 'air') {
            this.wm.materialMap[sy][sx] = 'fire';
            this.fireBlocks.set(`${sx},${sy}`, burnTime);
            this.wm.temperatureMap[sy][sx] = 1000;
            return true;
          }
        }
      }
    }
    return false;
  }

  updateSmoke() {
    const toRemove = [];
    const toAdd = new Map();
    
    for (const [key, lifetime] of this.smokeBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      let cx = x;
      let cy = y;
      
      // Check if gas still exists
      const currentMat = this.wm.materialMap[cy][cx];
      if (currentMat !== 'smoke' && currentMat !== 'steam') {
        const aboveMat = cy > 0 ? this.wm.materialMap[cy - 1][cx] : 'air';
        if (cy > 0 && (aboveMat === 'smoke' || aboveMat === 'steam') && !this.smokeBlocks.has(`${cx},${cy - 1}`)) {
          cy = cy - 1;
          toRemove.push(key);
          toAdd.set(`${cx},${cy}`, lifetime);
        } else {
          toRemove.push(key);
          continue;
        }
      }
      
      const matToMove = this.wm.materialMap[cy][cx];
      
      // Decrease lifetime
      const newLifetime = lifetime - 1;
      
      if (newLifetime <= 0) {
        // Gas dissipates
        if (matToMove === 'steam' && Math.random() < 0.2) {
          this.wm.materialMap[cy][cx] = 'water'; // sometimes condenses back
          this.wm.temperatureMap[cy][cx] = 90;
          this.wm.gameLoop.physics.markForPhysics(cx, cy);
        } else {
          this.wm.materialMap[cy][cx] = 'air';
        }
        toRemove.push(cy === y ? key : `${cx},${cy}`);
      } else {
        if (cy === y) {
          this.smokeBlocks.set(key, newLifetime);
        } else {
          toAdd.set(`${cx},${cy}`, newLifetime);
        }
        
        // Try to rise
        this.trySmokeMovement(cx, cy, newLifetime, toRemove, toAdd, matToMove);
      }
    }
    
    for (const key of toRemove) {
      this.smokeBlocks.delete(key);
    }
    for (const [key, val] of toAdd.entries()) {
      this.smokeBlocks.set(key, val);
    }
  }

  trySmokeMovement(x, y, lifetime, toRemove, toAdd, materialId) {
    if (y <= 0) return;

    // Fast rising gas
    const speed = Math.random() < 0.8 ? 1 : 2; 
    
    let targetY = y - 1;
    let targetX = x;
    
    // Check if blocked above
    if (this.wm.materialMap[y - 1][x] !== 'air') {
      // Try to go around obstacles
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < this.wm.worldWidth && this.wm.materialMap[y][x + dir] === 'air') {
        targetX = x + dir;
        targetY = y;
      } else if (x - dir >= 0 && x - dir < this.wm.worldWidth && this.wm.materialMap[y][x - dir] === 'air') {
        targetX = x - dir;
        targetY = y;
      } else {
        // Stuck, dissipate early
        if (Math.random() < 0.1) {
          this.wm.materialMap[y][x] = 'air';
          toRemove.push(`${x},${y}`);
        }
        return;
      }
    } else if (speed === 2 && y - 2 > 0 && this.wm.materialMap[y - 2][x] === 'air') {
      // Move up faster
      targetY = y - 2;
    }
    
    // Wind/drift
    if (targetY < y && Math.random() < 0.3) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (targetX + dir >= 0 && targetX + dir < this.wm.worldWidth && this.wm.materialMap[targetY][targetX + dir] === 'air') {
        targetX += dir;
      }
    }
    
    if (targetX !== x || targetY !== y) {
      this.wm.materialMap[targetY][targetX] = materialId;
      this.wm.materialMap[y][x] = 'air';
      // carry temp
      const temp = this.wm.temperatureMap[y][x];
      this.wm.temperatureMap[targetY][targetX] = temp;
      this.wm.temperatureMap[y][x] = 20;
      toAdd.set(`${targetX},${targetY}`, lifetime);
      toRemove.push(`${x},${y}`);
    }
  }
}