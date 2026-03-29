export class InputManager {
  constructor(worldManager) {
    this.wm = worldManager;
    this.setupControls();
  }
  
  setupControls() {
    document.getElementById('regenerate').addEventListener('click', () => {
      this.wm.stopGame();
      this.wm.generateWorld();
    });
    
    document.getElementById('accept').addEventListener('click', () => {
      this.wm.startGame();
    });
    
    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (!this.wm.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.wm.player.keys.jump = true;
        e.preventDefault();
      }
      if (e.key === 'a' || e.key === 'A') {
        this.wm.player.keys.left = true;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.wm.player.keys.right = true;
      }
      
      // Shift toggles place mode
      if (e.key === 'Shift') {
        // Cycle brush size if using a brush tool
        if (this.wm.player) {
          this.wm.player.cycleBrushSize();
        }
      }
      
      // Hotbar and inventory
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        this.wm.player.selectHotbarSlot(num - 1);
      } else if (e.key === '0') {
        this.wm.player.selectHotbarSlot(9);
      }
      
      if (e.key === 'Tab') {
        e.preventDefault();
        this.wm.uiManager.toggleInventory();
      }
      
      if (e.key === 'Escape') {
        if (this.wm.uiManager.inventoryOpen) {
          this.wm.uiManager.closeInventory();
        }
      }
    });
    
    window.addEventListener('keyup', (e) => {
      if (!this.wm.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.wm.player.keys.jump = false;
      }
      if (e.key === 'a' || e.key === 'A') {
        this.wm.player.keys.left = false;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.wm.player.keys.right = false;
      }
    });
    
    // Unified pointer controls for UI and mining
    const handlePointerDown = (e, clientX, clientY, isRightClick = false) => {
      if (!this.wm.gameMode) return;
      
      const rect = this.wm.canvas.getBoundingClientRect();
      const scaleX = this.wm.canvas.width / rect.width;
      const scaleY = this.wm.canvas.height / rect.height;
      const px = (clientX - rect.left) * scaleX;
      const py = (clientY - rect.top) * scaleY;
      
      // Check UI first
      if (this.wm.uiManager.checkUIClick(px, py)) {
        return; // Handled by UI
      }
      
      // Start mining if no UI was clicked
      this.handleMiningStart(clientX, clientY, isRightClick);
    };

    this.wm.canvas.addEventListener('contextmenu', e => e.preventDefault());

    this.wm.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        handlePointerDown(e, e.clientX, e.clientY, true);
      } else if (e.button === 0) {
        handlePointerDown(e, e.clientX, e.clientY, false);
      }
    });
    this.wm.canvas.addEventListener('mousemove', (e) => this.handleMiningMove(e.clientX, e.clientY));
    this.wm.canvas.addEventListener('mouseup', () => this.handleMiningEnd());
    this.wm.canvas.addEventListener('mouseleave', () => this.handleMiningEnd());
    
    this.wm.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const isRightClick = e.touches.length > 1; // Two-finger tap
      handlePointerDown(e, e.touches[0].clientX, e.touches[0].clientY, isRightClick);
    }, { passive: false });
    
    this.wm.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.handleMiningMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    
    this.wm.canvas.addEventListener('touchend', () => this.handleMiningEnd());
  }
  
  handleMiningStart(clientX, clientY, isRightClick = false) {
    this.isRightClicking = isRightClick;
    // Check if we're throwing
    const selectedItem = this.wm.player ? this.wm.player.getSelectedItem() : null;
    const toolInfo = selectedItem ? this.wm.player.getToolInfo(selectedItem.material) : null;
    
    if (!isRightClick && toolInfo && toolInfo.actionType === 'throw') {
      this.wm.projectileManager.throwProjectile(clientX, clientY);
      return;
    }
    
    this.wm.mining = true;
    this.updateMiningTarget(clientX, clientY);
  }
  
  handleMiningMove(clientX, clientY) {
    if (!this.wm.mining) return;
    this.updateMiningTarget(clientX, clientY);
  }
  
  handleMiningEnd() {
    this.wm.mining = false;
    this.isRightClicking = false;
    if (this.wm.player) {
      this.wm.player.stopMining();
    }
  }
  
  updateMiningTarget(clientX, clientY) {
    if (!this.wm.player) return;
    
    const rect = this.wm.canvas.getBoundingClientRect();
    const scaleX = this.wm.renderer.viewWidth / rect.width;
    const scaleY = this.wm.renderer.viewHeight / rect.height;
    
    const screenX = (clientX - rect.left) * scaleX;
    const screenY = (clientY - rect.top) * scaleY;
    
    const worldX = Math.floor(screenX + this.wm.camera.x);
    const worldY = Math.floor(screenY + this.wm.camera.y);
    
    this.wm.player.startMining(worldX, worldY, this.wm.getMaterial, this.wm.materialMap, this.wm.worldWidth, this.wm.worldHeight, this.isRightClicking);
  }
  
  async setupMobileControls() {
    const nipplejs = await import('https://esm.sh/nipplejs@0.10.1');
    
    const mobileControls = document.getElementById('mobile-controls');
    mobileControls.style.display = 'block';
    
    const joystick = nipplejs.create({
      zone: mobileControls,
      mode: 'static',
      position: { left: '50%', top: '50%' },
      color: 'white',
      size: 120
    });
    
    joystick.on('move', (evt, data) => {
      const angle = data.angle.degree;
      const force = Math.min(data.force, 2) / 2;
      
      this.wm.player.keys.left = false;
      this.wm.player.keys.right = false;
      
      if (force > 0.3) {
        if (angle > 135 || angle < 45) {
          this.wm.player.keys.right = true;
        }
        if (angle > 45 && angle < 135) {
          this.wm.player.keys.jump = true;
        }
        if (angle > 135 && angle < 225) {
          this.wm.player.keys.left = true;
        }
      }
    });
    
    joystick.on('end', () => {
      this.wm.player.keys.left = false;
      this.wm.player.keys.right = false;
      this.wm.player.keys.jump = false;
    });
  }
}