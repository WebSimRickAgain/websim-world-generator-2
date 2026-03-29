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
        requiresTemp: 1600
      },
      {
        inputs: { iron: 1 },
        output: { moltenIron: 1 },
        requiresTemp: 1400
      },
      {
        inputs: { gravel: 1 },
        output: { stone: 1 },
        requiresTemp: 1200
      },
      {
        inputs: { gold: 1 },
        output: { moltenGold: 1 },
        requiresTemp: 900
      },
      {
        inputs: { water: 1 },
        output: { ice: 1 },
        requiresTemp: -10
      },
      {
        inputs: { ice: 1 },
        output: { water: 1 },
        requiresTemp: 10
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
  
  heat(amount = 100) {
    this.temperature += amount;
    this.checkRecipes();
  }
  
  cool(amount = 100) {
    this.temperature -= amount;
    this.checkRecipes();
  }
  
  checkRecipes() {
    for (const recipe of this.recipes) {
      // Check temperature requirement
      if (recipe.requiresTemp !== undefined) {
        if (recipe.requiresTemp > 0 && this.temperature < recipe.requiresTemp) continue;
        if (recipe.requiresTemp < 0 && this.temperature > recipe.requiresTemp) continue;
      }
      
      // Check if we have all inputs
      let canCraft = true;
      for (const [material, count] of Object.entries(recipe.inputs)) {
        if ((this.materials[material] || 0) < count) {
          canCraft = false;
          break;
        }
      }
      
      if (canCraft) {
        // Consume inputs
        for (const [material, count] of Object.entries(recipe.inputs)) {
          this.materials[material] -= count;
          if (this.materials[material] <= 0) {
            delete this.materials[material];
          }
        }
        
        // Add outputs
        for (const [material, count] of Object.entries(recipe.output)) {
          this.materials[material] = (this.materials[material] || 0) + count;
        }
        
        // Only craft one recipe per check
        return true;
      }
    }
    
    return false;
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