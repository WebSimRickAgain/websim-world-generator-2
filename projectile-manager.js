import { getMaterial } from './biome-system.js';

export class ProjectileManager {
  constructor(worldManager) {
    this.wm = worldManager;
    this.projectiles = [];
  }
  
  throwProjectile(clientX, clientY) {
    if (!this.wm.player) return;
    
    const selectedItem = this.wm.player.getSelectedItem();
    if (!selectedItem || selectedItem.count <= 0) return;
    
    const toolInfo = this.wm.player.getToolInfo(selectedItem.material);
    if (!toolInfo || toolInfo.actionType !== 'throw') return;
    
    // Calculate throw direction
    const rect = this.wm.canvas.getBoundingClientRect();
    const scaleX = this.wm.renderer.viewWidth / rect.width;
    const scaleY = this.wm.renderer.viewHeight / rect.height;
    
    const screenX = (clientX - rect.left) * scaleX;
    const screenY = (clientY - rect.top) * scaleY;
    
    const worldX = screenX + this.wm.camera.x;
    const worldY = screenY + this.wm.camera.y;
    
    const playerCenterX = this.wm.player.getCenterX();
    const playerCenterY = this.wm.player.getCenterY();
    
    const dx = worldX - playerCenterX;
    const dy = worldY - playerCenterY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist > 0) {
      const vx = (dx / dist) * toolInfo.throwSpeed;
      const vy = (dy / dist) * toolInfo.throwSpeed;
      
      // Create projectile
      this.projectiles.push({
        x: playerCenterX,
        y: playerCenterY,
        vx: vx,
        vy: vy,
        type: selectedItem.material,
        toolInfo: toolInfo
      });
      
      // Consume item
      selectedItem.count--;
      if (selectedItem.count <= 0) {
        this.wm.player.hotbar[this.wm.player.selectedSlot] = null;
      }
    }
  }
  
  update(deltaTime) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      
      // Apply gravity
      proj.vy += 0.3 * deltaTime;
      
      // Move
      proj.x += proj.vx * deltaTime;
      proj.y += proj.vy * deltaTime;
      
      // Check collision
      const px = Math.floor(proj.x);
      const py = Math.floor(proj.y);
      
      if (px < 0 || px >= this.wm.worldWidth || py < 0 || py >= this.wm.worldHeight) {
        this.projectiles.splice(i, 1);
        continue;
      }
      
      const material = this.wm.materialMap[py][px];
      const matInfo = getMaterial(material);
      
      if (matInfo.solid) {
        // Explode
        if (proj.type === 'bomb' && proj.toolInfo.explosionRadius) {
          const radius = proj.toolInfo.explosionRadius;
          
          for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
              const dist = Math.sqrt(dx * dx + dy * dy);
              if (dist <= radius) {
                const ex = px + dx;
                const ey = py + dy;
                
                if (ex >= 0 && ex < this.wm.worldWidth && ey >= 0 && ey < this.wm.worldHeight) {
                  const explosionMat = this.wm.materialMap[ey][ex];
                  const explosionMatInfo = getMaterial(explosionMat);
                  
                  if (explosionMatInfo.destructible) {
                    this.wm.materialMap[ey][ex] = 'air';
                    this.wm.temperatureMap[ey][ex] = 20;
                    this.wm.gameLoop.physics.markForPhysics(ex, ey);
                  }
                }
              }
            }
          }
        }
        
        this.projectiles.splice(i, 1);
      }
    }
  }
}