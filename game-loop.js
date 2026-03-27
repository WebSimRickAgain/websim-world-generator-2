<<<<<<< SEARCH
  updateFallingBlocks() {
    const toProcess = Array.from(this.physicsQueue).slice(0, 300);
    const processed = new Set();
    
    for (const key of toProcess) {
      if (processed.has(key)) continue;
      processed.add(key);
      
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.wm.worldHeight - 1) continue;
      
      const materialId = this.wm.materialMap[y][x];
      const material = getMaterial(materialId);
      
      // Water cellular automata (Terraria-style)
      if (materialId === 'water') {
        const below = this.wm.materialMap[y + 1][x];
        const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
        const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
        
        // Fall down first
        if (below === 'air') {
          this.wm.materialMap[y + 1][x] = 'water';
          this.wm.materialMap[y][x] = 'air';
          this.markForPhysics(x, y + 1);
          this.markForPhysics(x, y);
          continue;
        }
        
        // Spread horizontally if can't fall
        if (below !== 'air') {
          const canFlowLeft = left === 'air';
          const canFlowRight = right === 'air';
          
          if (canFlowLeft && canFlowRight) {
            if (Math.random() < 0.5) {
              this.wm.materialMap[y][x - 1] = 'water';
              this.markForPhysics(x - 1, y);
            } else {
              this.wm.materialMap[y][x + 1] = 'water';
              this.markForPhysics(x + 1, y);
            }
          } else if (canFlowLeft) {
            this.wm.materialMap[y][x - 1] = 'water';
            this.markForPhysics(x - 1, y);
          } else if (canFlowRight) {
            this.wm.materialMap[y][x + 1] = 'water';
            this.markForPhysics(x + 1, y);
          }
        }
        continue;
      }
      
      // Falling blocks (sand, snow, dirt, grass)
      if (material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow') {
        const below = this.wm.materialMap[y + 1][x];
        
        // First try to fall straight down
        if (below === 'air' || below === 'water') {
          this.wm.materialMap[y + 1][x] = materialId;
          this.wm.materialMap[y][x] = below;
          this.markForPhysics(x, y + 1);
          this.markForPhysics(x, y);
          continue;
        }
        
        // Try diagonal falling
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
    }
  }
=======
  updateFallingBlocks() {
    // Process water first, then solids
    const waterUpdates = [];
    const solidUpdates = [];
    
    const toProcess = Array.from(this.physicsQueue).slice(0, 500);
    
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
    
    // Process water with pressure-based flow
    const processed = new Set();
    for (const { x, y } of waterUpdates) {
      if (processed.has(`${x},${y}`)) continue;
      processed.add(`${x},${y}`);
      
      if (this.wm.materialMap[y][x] !== 'water') continue;
      
      const below = y < this.wm.worldHeight - 1 ? this.wm.materialMap[y + 1][x] : 'stone';
      
      // Priority 1: Fall down
      if (below === 'air') {
        this.wm.materialMap[y + 1][x] = 'water';
        this.wm.materialMap[y][x] = 'air';
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        processed.add(`${x},${y + 1}`);
        continue;
      }
      
      // Priority 2: Spread horizontally with pressure
      const left = x > 0 ? this.wm.materialMap[y][x - 1] : 'stone';
      const right = x < this.wm.worldWidth - 1 ? this.wm.materialMap[y][x + 1] : 'stone';
      
      // Count water above to simulate pressure
      let pressure = 0;
      for (let checkY = y - 1; checkY >= Math.max(0, y - 5); checkY--) {
        if (this.wm.materialMap[checkY][x] === 'water') {
          pressure++;
        } else {
          break;
        }
      }
      
      // Higher pressure = more spreading distance
      const spreadRange = Math.min(3 + pressure, 8);
      
      // Check left and right directions for available air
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
        if (leftDist > 0 && rightDist > 0) {
          // Both sides available, choose randomly or based on distance
          if (leftDist === rightDist) {
            // Same distance, random
            if (Math.random() < 0.5 && left === 'air') {
              this.wm.materialMap[y][x - 1] = 'water';
              this.wm.materialMap[y][x] = 'air';
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = 'water';
              this.wm.materialMap[y][x] = 'air';
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          } else {
            // Flow toward closer air
            if (leftDist < rightDist && left === 'air') {
              this.wm.materialMap[y][x - 1] = 'water';
              this.wm.materialMap[y][x] = 'air';
              this.markForPhysics(x - 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x - 1},${y}`);
            } else if (right === 'air') {
              this.wm.materialMap[y][x + 1] = 'water';
              this.wm.materialMap[y][x] = 'air';
              this.markForPhysics(x + 1, y);
              this.markForPhysics(x, y);
              processed.add(`${x + 1},${y}`);
            }
          }
        } else if (leftDist > 0 && left === 'air') {
          this.wm.materialMap[y][x - 1] = 'water';
          this.wm.materialMap[y][x] = 'air';
          this.markForPhysics(x - 1, y);
          this.markForPhysics(x, y);
          processed.add(`${x - 1},${y}`);
        } else if (rightDist > 0 && right === 'air') {
          this.wm.materialMap[y][x + 1] = 'water';
          this.wm.materialMap[y][x] = 'air';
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
      
      // First try to fall straight down
      if (below === 'air' || below === 'water') {
        this.wm.materialMap[y + 1][x] = materialId;
        this.wm.materialMap[y][x] = below;
        this.markForPhysics(x, y + 1);
        this.markForPhysics(x, y);
        continue;
      }
      
      // Try diagonal falling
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
=======

<<<<<<< SEARCH
      // Physics updates for falling blocks
      this.physicsAccumulator += deltaTime;
      if (this.physicsAccumulator >= 3) {
        this.physicsAccumulator = 0;
        this.updateFallingBlocks();
      }
=======
      // Physics updates for falling blocks - faster for water
      this.physicsAccumulator += deltaTime;
      if (this.physicsAccumulator >= 1.5) {
        this.physicsAccumulator = 0;
        this.updateFallingBlocks();
      }
=======

<<<<<<< SEARCH
  checkFloatingBlocks() {
    this.floatingCheckCounter++;
    
    if (this.floatingCheckCounter < 15) return;
    this.floatingCheckCounter = 0;
    
    // Sample random positions to check for floating blocks
    const samples = 100;
    for (let i = 0; i < samples; i++) {
      const x = Math.floor(Math.random() * this.wm.worldWidth);
      const y = Math.floor(Math.random() * (this.wm.worldHeight - 1));
      
      const materialId = this.wm.materialMap[y][x];
      const material = getMaterial(materialId);
      
      // Check for falling materials + dirt, grass, snow, and water
      if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water') && y < this.wm.worldHeight - 1) {
        const below = this.wm.materialMap[y + 1][x];
        if (below === 'air' || (materialId === 'water' && below !== 'water')) {
          this.physicsQueue.add(`${x},${y}`);
        }
      }
    }
  }
=======
  checkFloatingBlocks() {
    this.floatingCheckCounter++;
    
    if (this.floatingCheckCounter < 10) return;
    this.floatingCheckCounter = 0;
    
    // Sample random positions to check for floating blocks
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const x = Math.floor(Math.random() * this.wm.worldWidth);
      const y = Math.floor(Math.random() * (this.wm.worldHeight - 1));
      
      const materialId = this.wm.materialMap[y][x];
      const material = getMaterial(materialId);
      
      // Check for falling materials + dirt, grass, snow, and water
      if ((material.falling || materialId === 'dirt' || materialId === 'grass' || materialId === 'snow' || materialId === 'water') && y < this.wm.worldHeight - 1) {
        const below = this.wm.materialMap[y + 1][x];
        if (below === 'air' || (materialId === 'water' && below !== 'water')) {
          this.physicsQueue.add(`${x},${y}`);
        }
        
        // For water, also check horizontal spreading opportunities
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
=======