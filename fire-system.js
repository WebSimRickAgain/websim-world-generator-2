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
    
    for (const [key, burnTime] of this.fireBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      // Check if fire still exists
      if (this.wm.materialMap[y][x] !== 'fire') {
        toRemove.push(key);
        continue;
      }
      
      // Produce smoke
      this.tryProduceSmoke(x, y);
      
      // Decrease burn time
      const newBurnTime = burnTime - 1;
      
      if (newBurnTime <= 0) {
        // Fire burns out
        this.wm.materialMap[y][x] = 'air';
        this.wm.temperatureMap[y][x] = 20;
        toRemove.push(key);
      } else {
        this.fireBlocks.set(key, newBurnTime);
        
        // Try to spread fire and burn adjacent flammables
        if (Math.random() < 0.15) {
          this.trySpreadFire(x, y);
        }
      }
    }
    
    // Remove expired fires
    for (const key of toRemove) {
      this.fireBlocks.delete(key);
    }
  }

  tryProduceSmoke(x, y) {
    if (Math.random() >= 0.3) return;

    for (let attempts = 0; attempts < 3; attempts++) {
      const sx = x + Math.floor((Math.random() - 0.5) * 3);
      const sy = y - 1 - Math.floor(Math.random() * 2);
      
      if (sx >= 0 && sx < this.wm.worldWidth && sy >= 0 && sy < this.wm.worldHeight) {
        if (this.wm.materialMap[sy][sx] === 'air') {
          this.wm.materialMap[sy][sx] = 'smoke';
          const smokeInfo = getMaterial('smoke');
          this.smokeBlocks.set(`${sx},${sy}`, smokeInfo.lifetime);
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
          
          if (flammable && Math.random() < 0.3) {
            // Burn the material to ash/charcoal
            if (neighborMat === 'wood') {
              this.wm.materialMap[ny][nx] = 'charcoal';
            } else if (flammable.producesAsh) {
              this.wm.materialMap[ny][nx] = Math.random() < 0.7 ? 'ash' : 'air';
              this.wm.gameLoop.physics.markForPhysics(nx, ny);
            }
            
            // Check for air nearby to place fire
            if (this.tryPlaceFireNearby(nx, ny, flammable.burnTime)) {
              return;
            }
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
    
    for (const [key, lifetime] of this.smokeBlocks.entries()) {
      const [x, y] = key.split(',').map(Number);
      
      // Check if smoke still exists
      if (this.wm.materialMap[y][x] !== 'smoke') {
        toRemove.push(key);
        continue;
      }
      
      // Decrease lifetime
      const newLifetime = lifetime - 1;
      
      if (newLifetime <= 0) {
        // Smoke dissipates
        this.wm.materialMap[y][x] = 'air';
        toRemove.push(key);
      } else {
        this.smokeBlocks.set(key, newLifetime);
        
        // Try to rise
        this.trySmokeMovement(x, y, newLifetime, toRemove);
      }
    }
    
    // Remove expired smoke
    for (const key of toRemove) {
      this.smokeBlocks.delete(key);
    }
  }

  trySmokeMovement(x, y, lifetime, toRemove) {
    if (y <= 0 || Math.random() >= 0.7) return;

    const above = this.wm.materialMap[y - 1][x];
    if (above === 'air') {
      this.wm.materialMap[y - 1][x] = 'smoke';
      this.wm.materialMap[y][x] = 'air';
      this.smokeBlocks.set(`${x},${y - 1}`, lifetime);
      toRemove.push(`${x},${y}`);
    } else {
      // Try to spread sideways
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (x + dir >= 0 && x + dir < this.wm.worldWidth) {
        const side = this.wm.materialMap[y][x + dir];
        if (side === 'air') {
          this.wm.materialMap[y][x + dir] = 'smoke';
          this.wm.materialMap[y][x] = 'air';
          this.smokeBlocks.set(`${x + dir},${y}`, lifetime);
          toRemove.push(`${x},${y}`);
        }
      }
    }
  }
}