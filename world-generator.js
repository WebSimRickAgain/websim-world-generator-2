import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';

export class WorldGenerator {
  constructor(width, height, seed = Math.random()) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    
    // Create multiple noise layers
    this.heightNoise = createNoise2D(() => this.seed);
    this.moistureNoise = createNoise2D(() => this.seed * 2);
    this.temperatureNoise = createNoise2D(() => this.seed * 3);
    this.detailNoise = createNoise2D(() => this.seed * 4);
  }
  
  generateHeightMap() {
    const heightMap = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        // Multiple octaves for terrain
        let value = 0;
        let amplitude = 1;
        let frequency = 1;
        let maxValue = 0;
        
        // 5 octaves
        for (let i = 0; i < 5; i++) {
          const sampleX = (x / this.width) * frequency * 4;
          const sampleY = (y / this.height) * frequency * 4;
          
          value += this.heightNoise(sampleX, sampleY) * amplitude;
          maxValue += amplitude;
          
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        // Normalize to 0-1
        value = (value / maxValue + 1) / 2;
        
        // Add some island-like falloff from edges
        const edgeX = Math.abs(x - this.width / 2) / (this.width / 2);
        const edgeY = Math.abs(y - this.height / 2) / (this.height / 2);
        const edgeFactor = Math.max(edgeX, edgeY);
        const falloff = Math.pow(1 - edgeFactor, 2);
        
        value = value * 0.7 + value * falloff * 0.3;
        
        row.push(value);
      }
      heightMap.push(row);
    }
    
    return heightMap;
  }
  
  generateMoistureMap() {
    const moistureMap = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        let value = 0;
        let amplitude = 1;
        let frequency = 1;
        let maxValue = 0;
        
        // 3 octaves
        for (let i = 0; i < 3; i++) {
          const sampleX = (x / this.width) * frequency * 3;
          const sampleY = (y / this.height) * frequency * 3;
          
          value += this.moistureNoise(sampleX, sampleY) * amplitude;
          maxValue += amplitude;
          
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        value = (value / maxValue + 1) / 2;
        row.push(value);
      }
      moistureMap.push(row);
    }
    
    return moistureMap;
  }
  
  generateTemperatureMap() {
    const temperatureMap = [];
    
    for (let y = 0; y < this.height; y++) {
      const row = [];
      for (let x = 0; x < this.width; x++) {
        // Base temperature on latitude (y position)
        const latitudeFactor = 1 - Math.abs(y - this.height / 2) / (this.height / 2);
        
        // Add noise variation
        let noise = 0;
        let amplitude = 1;
        let frequency = 1;
        let maxValue = 0;
        
        for (let i = 0; i < 3; i++) {
          const sampleX = (x / this.width) * frequency * 2;
          const sampleY = (y / this.height) * frequency * 2;
          
          noise += this.temperatureNoise(sampleX, sampleY) * amplitude;
          maxValue += amplitude;
          
          amplitude *= 0.5;
          frequency *= 2;
        }
        
        noise = (noise / maxValue + 1) / 2;
        
        // Combine latitude and noise
        const value = latitudeFactor * 0.7 + noise * 0.3;
        row.push(value);
      }
      temperatureMap.push(row);
    }
    
    return temperatureMap;
  }
}