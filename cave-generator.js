export class CaveGenerator {
  constructor(width, height, detailNoise, caveNoise1, caveNoise2) {
    this.width = width;
    this.height = height;
    this.detailNoise = detailNoise;
    this.caveNoise1 = caveNoise1;
    this.caveNoise2 = caveNoise2;
  }

  generateCaves(baseLayer, surfaceHeights) {
    const caveLayer = baseLayer.map(row => [...row]);
    
    // Generate cave worms
    const numWorms = Math.floor(this.width / 100);
    
    for (let w = 0; w < numWorms; w++) {
      const startX = Math.floor(Math.random() * this.width);
      const startY = Math.floor(this.height * 0.4 + Math.random() * this.height * 0.3);
      
      this.carveCaveWorm(caveLayer, startX, startY, surfaceHeights);
    }
    
    // Add small cave pockets using noise
    for (let y = Math.floor(this.height * 0.4); y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!caveLayer[y][x]) continue;
        
        const v1 = this.caveNoise1(x * 0.02, y * 0.02);
        const v2 = this.caveNoise2(x * 0.03, y * 0.03);
        
        if (v1 > 0.6 && v2 > 0.65) {
          caveLayer[y][x] = 0;
        }
      }
    }
    
    return caveLayer;
  }

  carveCaveWorm(layer, startX, startY, surfaceHeights) {
    let x = startX;
    let y = startY;
    let angle = Math.random() * Math.PI * 2;
    const length = 200 + Math.random() * 300;
    const radiusBase = 2 + Math.random() * 3;
    
    for (let i = 0; i < length; i++) {
      angle += (Math.random() - 0.5) * 0.5;
      
      const radiusNoise = this.detailNoise(x * 0.1, y * 0.1);
      const radius = radiusBase + Math.sin(i * 0.1) * 1.5 + radiusNoise * 2;
      
      for (let dy = -radius - 2; dy <= radius + 2; dy++) {
        for (let dx = -radius - 2; dx <= radius + 2; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          const edgeNoise = this.detailNoise((x + dx) * 0.2, (y + dy) * 0.2);
          const effectiveRadius = radius + edgeNoise * 1.5;
          
          if (dist <= effectiveRadius) {
            const nx = Math.floor(x + dx);
            const ny = Math.floor(y + dy);
            
            if (nx >= 0 && nx < this.width && ny >= 0 && ny < this.height) {
              const surfaceY = surfaceHeights[nx].y;
              if (ny > surfaceY + 15) {
                layer[ny][nx] = 0;
              }
            }
          }
        }
      }
      
      x += Math.cos(angle) * 2;
      y += Math.sin(angle) * 2;
      
      if (x < 0 || x >= this.width || y < 0 || y >= this.height) break;
    }
  }
}