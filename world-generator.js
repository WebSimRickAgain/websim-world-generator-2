import { createNoise2D } from 'https://esm.sh/simplex-noise@4.0.1';
import { CaveGenerator } from './cave-generator.js';
import { TerrainGenerator } from './terrain-generator.js';
import { FeatureGenerator } from './feature-generator.js';

// Seeded random number generator
class SeededRandom {
  constructor(seed) {
    this.seed = seed;
  }
  
  next() {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
}

export class WorldGenerator {
  constructor(width, height, seed = Math.random()) {
    this.width = width;
    this.height = height;
    this.seed = seed;
    this.random = new SeededRandom(Math.floor(seed * 1000000));
    
    // Create multiple noise functions with different seeds
    this.surfaceNoise = createNoise2D(() => this.random.next());
    this.caveNoise1 = createNoise2D(() => this.random.next());
    this.caveNoise2 = createNoise2D(() => this.random.next());
    this.biomeNoise = createNoise2D(() => this.random.next());
    this.detailNoise = createNoise2D(() => this.random.next());
    this.oreNoise = createNoise2D(() => this.random.next());
    this.glacierNoise = createNoise2D(() => this.random.next());
    
    this.caveGenerator = new CaveGenerator(
      width, 
      height, 
      this.detailNoise, 
      this.caveNoise1, 
      this.caveNoise2
    );
    
    this.terrainGenerator = new TerrainGenerator(
      width,
      height,
      this.random,
      this.surfaceNoise,
      this.biomeNoise,
      this.detailNoise
    );
    
    this.featureGenerator = new FeatureGenerator(
      width,
      height,
      this.random,
      this.detailNoise,
      this.glacierNoise,
      this.caveNoise1,
      this.caveNoise2
    );
  }
  
  // removed getBiomeAtX() - moved to TerrainGenerator
  getBiomeAtX(x) {
    return this.terrainGenerator.getBiomeAtX(x);
  }
  
  // removed generateSurfaceHeights() - moved to TerrainGenerator
  generateSurfaceHeights() {
    return this.terrainGenerator.generateSurfaceHeights();
  }
  
  // removed generateBaseLayer() - moved to TerrainGenerator
  generateBaseLayer(surfaceHeights) {
    return this.terrainGenerator.generateBaseLayer(surfaceHeights);
  }
  
  // Generate cave systems using worm-like tunnels
  generateCaves(baseLayer, surfaceHeights) {
    return this.caveGenerator.generateCaves(baseLayer, surfaceHeights);
  }
  
  // removed carveCaveWorm() - moved to CaveGenerator
  
  // removed generateMaterialMap() - moved to TerrainGenerator
  generateMaterialMap(solidMap, surfaceHeights) {
    return this.terrainGenerator.generateMaterialMap(solidMap, surfaceHeights);
  }

  // removed refineOceanEdges() - moved to TerrainGenerator
  refineOceanEdges(materialMap, surfaceHeights) {
    return this.terrainGenerator.refineOceanEdges(materialMap, surfaceHeights);
  }

  // removed refineSurfaceTransitions() - moved to TerrainGenerator
  refineSurfaceTransitions(materialMap, surfaceHeights) {
    return this.terrainGenerator.refineSurfaceTransitions(materialMap, surfaceHeights);
  }
  
  // removed addGlaciers() - moved to FeatureGenerator
  addGlaciers(materialMap, surfaceHeights) {
    return this.featureGenerator.addGlaciers(materialMap, surfaceHeights);
  }

  // removed addHellBiome() - moved to FeatureGenerator
  addHellBiome(materialMap) {
    return this.featureGenerator.addHellBiome(materialMap);
  }

  // removed addConvexBiome() - moved to FeatureGenerator
  addConvexBiome(materialMap, surfaceHeights) {
    return this.featureGenerator.addConvexBiome(materialMap, surfaceHeights);
  }

  // removed addGemstoneCaves() - moved to FeatureGenerator
  addGemstoneCaves(materialMap, surfaceHeights) {
    return this.featureGenerator.addGemstoneCaves(materialMap, surfaceHeights);
  }

  // removed addOres() - moved to FeatureGenerator
  addOres(materialMap) {
    return this.featureGenerator.addOres(materialMap);
  }

  // removed generatePlants() - moved to FeatureGenerator
  generatePlants(materialMap, surfaceHeights) {
    return this.featureGenerator.generatePlants(materialMap, surfaceHeights);
  }

  // removed placeTree() - moved to FeatureGenerator
  // removed placeFern() - moved to FeatureGenerator
  // removed placeOreVein() - moved to FeatureGenerator
}