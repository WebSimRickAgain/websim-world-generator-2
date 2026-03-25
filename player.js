export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 16;
    this.height = 32;
    
    this.vx = 0;
    this.vy = 0;
    
    this.speed = 3;
    this.jumpPower = 8;
    this.gravity = 0.4;
    this.maxFallSpeed = 12;
    
    this.onGround = false;
    
    this.keys = {
      left: false,
      right: false,
      jump: false
    };
  }
  
  update(worldMap, worldWidth, worldHeight) {
    // Horizontal movement
    if (this.keys.left) {
      this.vx = -this.speed;
    } else if (this.keys.right) {
      this.vx = this.speed;
    } else {
      this.vx *= 0.8; // Friction
    }
    
    // Apply gravity
    this.vy += this.gravity;
    if (this.vy > this.maxFallSpeed) {
      this.vy = this.maxFallSpeed;
    }
    
    // Jumping
    if (this.keys.jump && this.onGround) {
      this.vy = -this.jumpPower;
      this.onGround = false;
    }
    
    // Move and collide
    this.x += this.vx;
    this.checkCollisionX(worldMap, worldWidth, worldHeight);
    
    this.y += this.vy;
    this.checkCollisionY(worldMap, worldWidth, worldHeight);
  }
  
  checkCollisionX(worldMap, worldWidth, worldHeight) {
    const left = Math.floor(this.x);
    const right = Math.floor(this.x + this.width);
    const top = Math.floor(this.y);
    const bottom = Math.floor(this.y + this.height);
    
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (this.isSolid(worldMap, x, y, worldWidth, worldHeight)) {
          if (this.vx > 0) {
            // Moving right
            this.x = x - this.width - 1;
          } else if (this.vx < 0) {
            // Moving left
            this.x = x + 1;
          }
          this.vx = 0;
          return;
        }
      }
    }
  }
  
  checkCollisionY(worldMap, worldWidth, worldHeight) {
    const left = Math.floor(this.x);
    const right = Math.floor(this.x + this.width);
    const top = Math.floor(this.y);
    const bottom = Math.floor(this.y + this.height);
    
    this.onGround = false;
    
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (this.isSolid(worldMap, x, y, worldWidth, worldHeight)) {
          if (this.vy > 0) {
            // Falling down
            this.y = y - this.height - 1;
            this.onGround = true;
          } else if (this.vy < 0) {
            // Moving up
            this.y = y + 1;
          }
          this.vy = 0;
          return;
        }
      }
    }
  }
  
  isSolid(worldMap, x, y, worldWidth, worldHeight) {
    if (x < 0 || x >= worldWidth || y < 0 || y >= worldHeight) {
      return true; // World boundaries are solid
    }
    
    const material = worldMap[Math.floor(y)][Math.floor(x)];
    
    // Air and water are not solid
    return material !== 'air' && material !== 'water';
  }
  
  render(renderer, camera) {
    const screenX = this.x - camera.x;
    const screenY = this.y - camera.y;
    
    // Draw player as a simple colored rectangle
    for (let py = 0; py < this.height; py++) {
      for (let px = 0; px < this.width; px++) {
        renderer.setPixel(
          Math.floor(screenX + px),
          Math.floor(screenY + py),
          255, 100, 100 // Red player
        );
      }
    }
  }
}