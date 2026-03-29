export class MagicBag {
  constructor() {
    this.materials = {}; // { materialId: count }
    this.temperature = 20; // Current bag temperature
    this.recipes = this.initializeRecipes();
  }
  
  initializeRecipes() {
    return [
      // Existing recipes
      {
        inputs: { wood: 1, leaves: 1, fire: 1 },
        output: { torch: 1 }
      },
      {
        inputs: { grass: 1, dirt: 1 },
        output: { grassSeed: 1 }
      },
      {
        inputs: { water: 1, dirt: 1 },
        output: { mud: 1 }
      },
      {
        inputs: { snow: 1, water: 1 },
        output: { ice: 1 }
      },
      {
        inputs: { sand: 1 },
        output: { glass: 1 },
        minTemp: 950
      },
      {
        inputs: { iron: 1 },
        output: { moltenIron: 1 },
        minTemp: 1400
      },
      {
        inputs: { gravel: 1 },
        output: { stone: 1 },
        minTemp: 1200
      },
      {
        inputs: { gold: 1 },
        output: { moltenGold: 1 },
        minTemp: 900
      },
      {
        inputs: { water: 1 },
        output: { ice: 1 },
        maxTemp: -10
      },
      {
        inputs: { ice: 1 },
        output: { water: 1 },
        minTemp: 10
      },
      {
        inputs: { moltenIron: 1 },
        output: { ironIngot: 1 },
        maxTemp: 800
      },
      {
        inputs: { moltenGold: 1 },
        output: { goldIngot: 1 },
        maxTemp: 500
      },
      {
        inputs: { uncutRuby: 1, ironIngot: 1 },
        output: { ruby: 1 }
      },
      {
        inputs: { uncutSapphire: 1, ironIngot: 1 },
        output: { sapphire: 1 }
      },
      {
        inputs: { uncutEmerald: 1, ironIngot: 1 },
        output: { emerald: 1 }
      },
      {
        inputs: { uncutAmethyst: 1, ironIngot: 1 },
        output: { amethyst: 1 }
      },
      {
        inputs: { uncutTopaz: 1, ironIngot: 1 },
        output: { topaz: 1 }
      },
      // Tool crafting recipes
      {
        inputs: { stone: 2, wood: 1, fern: 1 },
        output: { pickaxe: 1 }
      },
      {
        inputs: { stone: 2, wood: 1, grass: 1 },
        output: { axe: 1 }
      },
      {
        inputs: { stone: 1, wood: 1 },
        output: { shovel: 1 }
      },
      {
        inputs: { wood: 1 },
        output: { plank: 2 }
      },
      {
        inputs: { plank: 2, wood: 1 },
        output: { bucket: 1 }
      },
      {
        inputs: { coal: 1, wood: 1 },
        output: { torch: 3 }
      },
      {
        inputs: { ironIngot: 3, wood: 1 },
        output: { pickaxe: 1 }
      },
      {
        inputs: { ironIngot: 3, wood: 1, grass: 1 },
        output: { axe: 1 }
      },
      {
        inputs: { ironIngot: 2, wood: 1 },
        output: { shovel: 1 }
      }
    ];
  }
  
  addMaterial(materialId, amount = 1) {
    this.materials[materialId] = (this.materials[materialId] || 0) + amount;
  }
  
  removeMaterial(materialId, amount = 1) {
    if (!this.materials[materialId]) return false;
    
    if (this.materials[materialId] < amount) return false;
    
    this.materials[materialId] -= amount;
    if (this.materials[materialId] <= 0) {
      delete this.materials[materialId];
    }
    return true;
  }
  
  getMaterialCount(materialId) {
    return this.materials[materialId] || 0;
  }
  
  heat() {
    // Consume fuel from bag to generate heat
    if (this.materials['oil'] > 0) {
      this.materials['oil']--;
      this.temperature += 600;
    } else if (this.materials['coal'] > 0) {
      this.materials['coal']--;
      this.temperature += 400;
    } else if (this.materials['wood'] > 0) {
      this.materials['wood']--;
      this.temperature += 150;
    } else if (this.materials['grass'] > 0) {
      this.materials['grass']--;
      this.temperature += 15;
    } else {
      // Base manual heating if no fuel
      this.temperature += 5;
    }
    
    // Clean up empty stacks
    for (const mat in this.materials) {
      if (this.materials[mat] <= 0) delete this.materials[mat];
    }
    
    this.checkRecipes();
  }
  
  cool() {
    if (this.materials['ice'] > 0) {
      this.materials['ice']--;
      this.materials['water'] = (this.materials['water'] || 0) + 1;
      this.temperature -= 200;
    } else if (this.materials['water'] > 0) {
      this.materials['water']--;
      this.temperature -= 50;
    } else {
      this.temperature -= 50;
    }
    
    // Clean up empty stacks
    for (const mat in this.materials) {
      if (this.materials[mat] <= 0) delete this.materials[mat];
    }
    
    this.checkRecipes();
  }
  
  checkRecipes() {
    let crafted = false;
    let iterations = 0;
    let changed = true;
    
    while (changed && iterations < 100) {
      changed = false;
      iterations++;
      
      for (const recipe of this.recipes) {
        if (recipe.minTemp !== undefined && this.temperature < recipe.minTemp) continue;
        if (recipe.maxTemp !== undefined && this.temperature > recipe.maxTemp) continue;
        
        let canCraft = true;
        for (const [material, count] of Object.entries(recipe.inputs)) {
          if ((this.materials[material] || 0) < count) {
            canCraft = false;
            break;
          }
        }
        
        if (canCraft) {
          for (const [material, count] of Object.entries(recipe.inputs)) {
            this.materials[material] -= count;
            if (this.materials[material] <= 0) delete this.materials[material];
          }
          
          for (const [material, count] of Object.entries(recipe.output)) {
            this.materials[material] = (this.materials[material] || 0) + count;
          }
          
          changed = true;
          crafted = true;
          break;
        }
      }
    }
    
    return crafted;
  }
  
  pour(materialId, amount) {
    // Pour out material (returns amount poured)
    const available = this.materials[materialId] || 0;
    const toPour = Math.min(amount, available);
    
    if (toPour > 0) {
      this.materials[materialId] -= toPour;
      if (this.materials[materialId] <= 0) {
        delete this.materials[materialId];
      }
    }
    
    return toPour;
  }
  
  clear() {
    this.materials = {};
    this.temperature = 20;
  }
}