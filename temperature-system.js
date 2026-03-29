import { getMaterial, MATERIAL_TEMPERATURES, FLAMMABLE_MATERIALS } from './biome-system.js';

export class TemperatureSystem {
  constructor(worldManager) {
    this.wm = worldManager;
    this.mudWaterContent = new Map();
  }

  update() {
    const startX = Math.max(0, this.wm.camera.x - 20);
    const endX = Math.min(this.wm.worldWidth, this.wm.camera.x + this.wm.renderer.viewWidth + 20);
    const startY = Math.max(0, this.wm.camera.y - 20);
    const endY = Math.min(this.wm.worldHeight, this.wm.camera.y + this.wm.renderer.viewHeight + 20);
    
    const newTemps = this.wm.temperatureMap.map(row => [...row]);
    
    // Heat dissipation and spreading
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.wm.materialMap[y][x];
        const material = getMaterial(materialId);
        const currentTemp = this.wm.temperatureMap[y][x];
        
        // Cellular Automata Heat Transfer
        const isActiveHeatSource = materialId === 'fire' || materialId === 'lava';
        
        if (isActiveHeatSource) {
          // Active heat sources maintain their temperature
          newTemps[y][x] = material.temperature;
        } else {
          // Calculate heat transfer from all neighbors
          let heatReceived = 0;
          
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
                const neighborTemp = this.wm.temperatureMap[ny][nx];
                // Diagonal neighbors transfer slightly less heat
                const distanceFactor = (dx !== 0 && dy !== 0) ? 0.707 : 1.0;
                // Base conductivity
                const conductivity = 0.08 * distanceFactor; 
                
                heatReceived += (neighborTemp - currentTemp) * conductivity;
              }
            }
          }
          
          let conductedTemp = currentTemp + heatReceived;
          // Cool down toward ambient (20C)
          const coolingRate = 0.95; 
          newTemps[y][x] = 20 + (conductedTemp - 20) * coolingRate;
        }
        
        // Material transformations
        this.handleMaterialTransformations(x, y, materialId, newTemps[y][x]);
        
        // Special material interactions
        this.handleFluidInteractions(x, y, materialId, newTemps);
        this.handleWaterDirtMudInteraction(x, y, materialId);
        this.handleMudDrying(x, y, materialId, newTemps[y][x]);
        this.handleSnowCooling(x, y, materialId, newTemps);
        this.handleWaterFreezing(x, y, materialId, newTemps);
        
        // Check for ignition
        this.handleIgnition(x, y, materialId, newTemps[y][x]);
      }
    }
    
    this.wm.temperatureMap = newTemps;
  }

  handleMaterialTransformations(x, y, materialId, currentTemp) {
    const tempInfo = MATERIAL_TEMPERATURES[materialId];
    if (!tempInfo) return;

    const material = getMaterial(materialId);
    
    if (tempInfo.meltPoint && currentTemp >= tempInfo.meltPoint) {
      // Melt the material
      this.wm.materialMap[y][x] = tempInfo.meltsTo;
      this.wm.gameLoop.physics.markForPhysics(x, y);
      
      // Chance for byproduct
      if (tempInfo.byproduct && Math.random() < tempInfo.byproductChance) {
        this.tryPlaceByproduct(x, y, tempInfo.byproduct);
      }
    } else if (tempInfo.boilPoint && currentTemp >= tempInfo.boilPoint) {
      // Boil the material
      this.wm.materialMap[y][x] = tempInfo.boilsTo;
      if (tempInfo.boilsTo === 'steam') {
        this.wm.fireSystem.smokeBlocks.set(`${x},${y}`, 80 + Math.floor(Math.random() * 40));
      }
    } else if (tempInfo.freezePoint !== undefined && currentTemp <= tempInfo.freezePoint) {
      // Freeze the material
      this.wm.materialMap[y][x] = tempInfo.freezesTo;
      this.wm.gameLoop.physics.markForPhysics(x, y);
    } else if (tempInfo.burnPoint && currentTemp >= tempInfo.burnPoint) {
      // Burn the material
      this.wm.materialMap[y][x] = tempInfo.burnsTo;
    } else if (tempInfo.bakePoint && currentTemp >= tempInfo.bakePoint) {
      // Bake mud into mudstone
      this.wm.materialMap[y][x] = tempInfo.bakesTo;
      this.mudWaterContent.delete(`${x},${y}`);
    }
    
    // Check for cooling molten materials
    if (material.coolsTo && currentTemp < material.temperature - 200) {
      this.wm.materialMap[y][x] = material.coolsTo;
      this.wm.gameLoop.physics.markForPhysics(x, y);
    }
  }

  tryPlaceByproduct(x, y, byproduct) {
    for (let attempts = 0; attempts < 5; attempts++) {
      const bx = x + Math.floor((Math.random() - 0.5) * 4);
      const by = y + Math.floor((Math.random() - 0.5) * 4);
      
      if (bx >= 0 && bx < this.wm.worldWidth && by >= 0 && by < this.wm.worldHeight) {
        if (this.wm.materialMap[by][bx] === 'air') {
          this.wm.materialMap[by][bx] = byproduct;
          this.wm.gameLoop.physics.markForPhysics(bx, by);
          break;
        }
      }
    }
  }

  handleFluidInteractions(x, y, materialId, newTemps) {
    if (materialId === 'water') {
      let interacted = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const nx = x + dx;
          const ny = y + dy;
          
          if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
            const neighbor = this.wm.materialMap[ny][nx];
            if (neighbor === 'lava') {
              this.wm.materialMap[ny][nx] = 'obsidian';
              this.wm.temperatureMap[ny][nx] = 100;
              this.wm.gameLoop.physics.markForPhysics(nx, ny);
              interacted = true;
            } else if (neighbor === 'fire') {
              this.wm.materialMap[ny][nx] = 'air';
              this.wm.temperatureMap[ny][nx] = 20;
              this.wm.fireSystem.fireBlocks.delete(`${nx},${ny}`);
              interacted = true;
            }
          }
        }
      }
      
      if (interacted) {
        if (Math.random() < 0.5) {
          this.wm.materialMap[y][x] = 'steam';
          this.wm.temperatureMap[y][x] = 100;
          this.wm.fireSystem.smokeBlocks.set(`${x},${y}`, 60 + Math.floor(Math.random() * 40));
        } else {
          this.wm.materialMap[y][x] = 'air';
        }
      }
    }
  }

  handleWaterDirtMudInteraction(x, y, materialId) {
    if (materialId !== 'dirt') return;

    let adjacentWater = 0;
    const waterPositions = [];
    
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          if (this.wm.materialMap[ny][nx] === 'water') {
            adjacentWater++;
            waterPositions.push({ x: nx, y: ny });
          }
        }
      }
    }
    
    if (adjacentWater >= 3) {
      // Convert to mud
      this.wm.materialMap[y][x] = 'mud';
      this.mudWaterContent.set(`${x},${y}`, 3);
      this.wm.gameLoop.physics.markForPhysics(x, y);
      
      // Remove 3 water blocks
      for (let i = 0; i < Math.min(3, waterPositions.length); i++) {
        const wp = waterPositions[i];
        this.wm.materialMap[wp.y][wp.x] = 'air';
        this.wm.gameLoop.physics.markForPhysics(wp.x, wp.y);
      }
    }
  }

  handleMudDrying(x, y, materialId, currentTemp) {
    if (materialId !== 'mud') return;

    const waterContent = this.mudWaterContent.get(`${x},${y}`) || 0;
    
    if (currentTemp > 40) {
      // Dry out over time
      if (Math.random() < 0.02) {
        if (waterContent > 0) {
          this.mudWaterContent.set(`${x},${y}`, waterContent - 1);
        } else {
          this.wm.materialMap[y][x] = 'dirt';
          this.mudWaterContent.delete(`${x},${y}`);
        }
      }
    }
  }

  handleSnowCooling(x, y, materialId, newTemps) {
    if (materialId !== 'snow' && materialId !== 'packedSnow') return;

    let adjacentCold = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          const neighborMat = this.wm.materialMap[ny][nx];
          if (neighborMat === 'snow' || neighborMat === 'packedSnow' || neighborMat === 'ice') {
            adjacentCold = true;
            break;
          }
        }
      }
      if (adjacentCold) break;
    }
    
    // Snow near other snow/ice stays cold
    if (adjacentCold) {
      newTemps[y][x] = Math.min(newTemps[y][x], -5);
    }
  }

  handleWaterFreezing(x, y, materialId, newTemps) {
    if (materialId !== 'water') return;

    let adjacentIce = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          const neighborMat = this.wm.materialMap[ny][nx];
          if (neighborMat === 'snow' || neighborMat === 'packedSnow' || neighborMat === 'ice') {
            adjacentIce++;
          }
        }
      }
    }
    
    if (adjacentIce >= 3) {
      newTemps[y][x] = Math.min(newTemps[y][x], -2);
    }
  }

  handleIgnition(x, y, materialId, currentTemp) {
    const flammable = FLAMMABLE_MATERIALS[materialId];
    if (!flammable || currentTemp < flammable.ignitionTemp) return;

    // Check if there's air nearby for fire to spread
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        
        if (nx >= 0 && nx < this.wm.worldWidth && ny >= 0 && ny < this.wm.worldHeight) {
          if (this.wm.materialMap[ny][nx] === 'air') {
            this.wm.materialMap[ny][nx] = 'fire';
            this.wm.fireSystem.fireBlocks.set(`${nx},${ny}`, flammable.burnTime);
            this.wm.gameLoop.physics.markForPhysics(nx, ny);
            return; // Only ignite once per update
          }
        }
      }
    }
  }
}