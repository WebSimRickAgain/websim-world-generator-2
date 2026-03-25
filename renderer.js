export class Renderer {
  constructor(canvas, worldWidth, worldHeight) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    
    this.pixelSize = this.calculatePixelSize();
    this.canvas.width = worldWidth * this.pixelSize;
    this.canvas.height = worldHeight * this.pixelSize;
    
    this.imageData = this.ctx.createImageData(worldWidth, worldHeight);
  }
  
  calculatePixelSize() {
    const maxWidth = window.innerWidth * 0.9;
    const maxHeight = window.innerHeight * 0.8;
    
    const scaleX = Math.floor(maxWidth / this.worldWidth);
    const scaleY = Math.floor(maxHeight / this.worldHeight);
    
    return Math.max(1, Math.min(scaleX, scaleY, 4));
  }
  
  setPixel(x, y, r, g, b) {
    const index = (y * this.worldWidth + x) * 4;
    this.imageData.data[index] = r;
    this.imageData.data[index + 1] = g;
    this.imageData.data[index + 2] = b;
    this.imageData.data[index + 3] = 255;
  }
  
  render() {
    // Create a temporary canvas at 1:1 scale
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = this.worldWidth;
    tempCanvas.height = this.worldHeight;
    const tempCtx = tempCanvas.getContext('2d');
    
    // Put the image data on the temp canvas
    tempCtx.putImageData(this.imageData, 0, 0);
    
    // Scale it up to the main canvas
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(
      tempCanvas,
      0, 0, this.worldWidth, this.worldHeight,
      0, 0, this.canvas.width, this.canvas.height
    );
  }
  
  clear() {
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}