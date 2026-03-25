export class Renderer {
  constructor(canvas, worldWidth, worldHeight) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    
    // Default to map view
    this.mode = 'map';
    this.viewWidth = 240;
    this.viewHeight = 140;
    
    this.pixelSize = this.calculatePixelSize();
    this.canvas.width = this.viewWidth * this.pixelSize;
    this.canvas.height = this.viewHeight * this.pixelSize;
    
    this.imageData = this.ctx.createImageData(this.viewWidth, this.viewHeight);
  }
  
  switchToGameView() {
    this.mode = 'game';
    this.viewWidth = 320;
    this.viewHeight = 180;
    
    this.pixelSize = this.calculatePixelSize();
    this.canvas.width = this.viewWidth * this.pixelSize;
    this.canvas.height = this.viewHeight * this.pixelSize;
    
    this.imageData = this.ctx.createImageData(this.viewWidth, this.viewHeight);
  }
  
  calculatePixelSize() {
    // For map view, always render at a fixed resolution regardless of world size
    const targetWidth = 240;
    const targetHeight = 140;
    
    const maxWidth = window.innerWidth * 0.9;
    const maxHeight = window.innerHeight * 0.8;
    
    const scaleX = Math.floor(maxWidth / targetWidth);
    const scaleY = Math.floor(maxHeight / targetHeight);
    
    return Math.max(1, Math.min(scaleX, scaleY, 4));
  }
  
  setPixel(x, y, r, g, b) {
    let viewX, viewY;
    
    if (this.mode === 'map') {
      // Map world coordinates to view coordinates
      viewX = Math.floor((x / this.worldWidth) * this.viewWidth);
      viewY = Math.floor((y / this.worldHeight) * this.viewHeight);
    } else {
      // In game mode, x and y are already screen coordinates
      viewX = Math.floor(x);
      viewY = Math.floor(y);
    }
    
    // Bounds check
    if (viewX < 0 || viewX >= this.viewWidth || viewY < 0 || viewY >= this.viewHeight) {
      return;
    }
    
    const index = (viewY * this.viewWidth + viewX) * 4;
    this.imageData.data[index] = r;
    this.imageData.data[index + 1] = g;
    this.imageData.data[index + 2] = b;
    this.imageData.data[index + 3] = 255;
  }
  
  render() {
    // Create a temporary canvas at view resolution
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = this.viewWidth;
    tempCanvas.height = this.viewHeight;
    const tempCtx = tempCanvas.getContext('2d');
    
    // Put the image data on the temp canvas
    tempCtx.putImageData(this.imageData, 0, 0);
    
    // Scale it up to the main canvas
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(
      tempCanvas,
      0, 0, this.viewWidth, this.viewHeight,
      0, 0, this.canvas.width, this.canvas.height
    );
  }
  
  clear() {
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}