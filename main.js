import { WorldGenerator } from './world-generator.js';
import { Renderer } from './renderer.js';
import { getMaterial, validateWorld, BIOME_REQUIREMENTS } from './biome-system.js';
import { Player } from './player.js';

class WorldManager {
  constructor() {
    this.worldWidth = 2000;
    this.worldHeight = 600;
    
    this.canvas = document.getElementById('canvas');
    this.statusEl = document.getElementById('status');
    this.biomeCountsEl = document.getElementById('biome-counts');
    
    this.renderer = new Renderer(this.canvas, this.worldWidth, this.worldHeight);
    
    this.gameMode = false;
    this.player = null;
    this.camera = { x: 0, y: 0 };
    
    // Inventory panel state
    this.inventoryOpen = false;
    
    this.setupControls();
    this.generateWorld();
  }
  
  setupControls() {
    document.getElementById('regenerate').addEventListener('click', () => {
      this.stopGame();
      this.generateWorld();
    });
    
    document.getElementById('accept').addEventListener('click', () => {
      this.startGame();
    });
    
    // Keyboard controls
    this.keys = {};
    window.addEventListener('keydown', (e) => {
      if (!this.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.player.keys.jump = true;
        e.preventDefault();
      }
      if (e.key === 'a' || e.key === 'A') {
        this.player.keys.left = true;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.player.keys.right = true;
      }
    });
    
    window.addEventListener('keyup', (e) => {
      if (!this.gameMode) return;
      
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') {
        this.player.keys.jump = false;
      }
      if (e.key === 'a' || e.key === 'A') {
        this.player.keys.left = false;
      }
      if (e.key === 'd' || e.key === 'D') {
        this.player.keys.right = false;
      }
    });
    
    // Unified pointer controls for UI and mining
    const handlePointerDown = (e, clientX, clientY) => {
      if (!this.gameMode) return;
      
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const px = (clientX - rect.left) * scaleX;
      const py = (clientY - rect.top) * scaleY;
      
      // 1. Check inventory button
      if (this.inventoryButtonBounds) {
        const btn = this.inventoryButtonBounds;
        if (px >= btn.x && px <= btn.x + btn.width && py >= btn.y && py <= btn.y + btn.height) {
          this.inventoryOpen = !this.inventoryOpen;
          return; // Handled by UI
        }
      }
      
      // 2. Check inventory panel clicks
      if (this.inventoryOpen) {
        if (this.inventorySlotBounds) {
          for (let i = 0; i < this.inventorySlotBounds.length; i++) {
            const slot = this.inventorySlotBounds[i];
            if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
              this.handleInventorySlotClick(i);
              return; // Handled by UI
            }
          }
        }
        // If clicking inside the inventory panel but not a slot, still block mining
        if (this.inventoryPanelBounds) {
          const pb = this.inventoryPanelBounds;
          if (px >= pb.x && px <= pb.x + pb.width && py >= pb.y && py <= pb.y + pb.height) {
            return; // Block mining
          }
        }
      }
      
      // 3. Check hotbar slots
      if (this.hotbarSlotBounds) {
        for (let i = 0; i < this.hotbarSlotBounds.length; i++) {
          const slot = this.hotbarSlotBounds[i];
          if (px >= slot.x && px <= slot.x + slot.width && py >= slot.y && py <= slot.y + slot.height) {
            this.player.selectHotbarSlot(i);
            return; // Handled by UI
          }
        }
      }
      
      // If no UI was clicked, start mining
      this.handleMiningStart(clientX, clientY);
    };

    this.canvas.addEventListener('mousedown', (e) => handlePointerDown(e, e.clientX, e.clientY));
    this.canvas.addEventListener('mousemove', (e) => this.handleMiningMove(e.clientX, e.clientY));
    this.canvas.addEventListener('mouseup', () => this.handleMiningEnd());
    this.canvas.addEventListener('mouseleave', () => this.handleMiningEnd());
    
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault(); // Prevent scroll and double-click zoom
      handlePointerDown(e, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.handleMiningMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    
    this.canvas.addEventListener('touchend', () => this.handleMiningEnd());

    // Hotbar number keys
    window.addEventListener('keydown', (e) => {
      if (!this.gameMode) return;
      
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        this.player.selectHotbarSlot(num - 1);
      } else if (e.key === '0') {
        this.player.selectHotbarSlot(9);
      }
      
      // Tab to toggle inventory
      if (e.key === 'Tab') {
        e.preventDefault();
        this.inventoryOpen = !this.inventoryOpen;
      }
      
      // Escape to close inventory
      if (e.key === 'Escape' && this.inventoryOpen) {
        this.inventoryOpen = false;
      }
    });
  }
  
  handleInventorySlotClick(slotIndex) {
    // Move items between inventory and hotbar
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    if (slotIndex < materials.length) {
      const material = materials[slotIndex];
      const count = this.player.inventory[material];
      
      // First try to add to an existing stack of the same material
      for (let i = 0; i < 10; i++) {
        if (this.player.hotbar[i] && this.player.hotbar[i].material === material) {
          const space = 99 - this.player.hotbar[i].count;
          if (space > 0) {
            const toMove = Math.min(count, space);
            this.player.hotbar[i].count += toMove;
            this.player.inventory[material] -= toMove;
            if (this.player.inventory[material] <= 0) {
              delete this.player.inventory[material];
            }
            return;
          }
        }
      }

      // If no existing stack or stack is full, find an empty slot
      for (let i = 0; i < 10; i++) {
        if (!this.player.hotbar[i]) {
          this.player.hotbar[i] = { material, count: Math.min(count, 99) };
          this.player.inventory[material] -= Math.min(count, 99);
          if (this.player.inventory[material] <= 0) {
            delete this.player.inventory[material];
          }
          return;
        }
      }
    }
  }
  
  handleMiningStart(clientX, clientY) {
    if (!this.gameMode) return;
    this.mining = true;
    this.updateMiningTarget(clientX, clientY);
  }
  
  handleMiningMove(clientX, clientY) {
    if (!this.gameMode || !this.mining) return;
    this.updateMiningTarget(clientX, clientY);
  }
  
  handleMiningEnd() {
    if (!this.gameMode) return;
    this.mining = false;
    if (this.player) {
      this.player.stopMining();
    }
  }
  
  updateMiningTarget(clientX, clientY) {
    if (!this.player) return;
    
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.renderer.viewWidth / rect.width;
    const scaleY = this.renderer.viewHeight / rect.height;
    
    const screenX = (clientX - rect.left) * scaleX;
    const screenY = (clientY - rect.top) * scaleY;
    
    const worldX = Math.floor(screenX + this.camera.x);
    const worldY = Math.floor(screenY + this.camera.y);
    
    this.player.startMining(worldX, worldY, getMaterial);
  }
  
  async setupMobileControls() {
    // Import nipple.js for mobile joystick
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
      
      this.player.keys.left = false;
      this.player.keys.right = false;
      
      if (force > 0.3) {
        if (angle > 135 || angle < 45) {
          this.player.keys.right = true;
        }
        if (angle > 45 && angle < 135) {
          this.player.keys.jump = true;
        }
        if (angle > 135 && angle < 225) {
          this.player.keys.left = true;
        }
      }
    });
    
    joystick.on('end', () => {
      this.player.keys.left = false;
      this.player.keys.right = false;
      this.player.keys.jump = false;
    });
  }
  
  async generateWorld() {
    let attempts = 0;
    let maxAttempts = 50;
    let valid = false;
    
    while (!valid && attempts < maxAttempts) {
      attempts++;
      this.statusEl.textContent = `Generating world (attempt ${attempts})...`;
      
      await this.generateWorldLayers();
      
      const validation = validateWorld(this.materialCounts);
      
      if (validation.valid) {
        valid = true;
        this.statusEl.textContent = `World generated! (${attempts} ${attempts === 1 ? 'attempt' : 'attempts'})`;
      } else {
        this.statusEl.textContent = `Attempt ${attempts}: Need more ${validation.missing} (${validation.has}/${validation.needs})`;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    
    if (!valid) {
      this.statusEl.textContent = `Failed after ${maxAttempts} attempts`;
      document.getElementById('accept').style.display = 'none';
    } else {
      document.getElementById('accept').style.display = 'block';
    }
    
    this.displayMaterialCounts();
  }
  
  spawnCrates(materialMap) {
    const crates = [];
    const crateSpacing = 80; // Average spacing between crates
    
    // Spawn crates in a grid pattern with randomization
    for (let y = 50; y < this.worldHeight - 10; y += crateSpacing) {
      for (let x = 50; x < this.worldWidth - 10; x += crateSpacing) {
        // Add randomness to position
        const rx = x + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        const ry = y + Math.floor((Math.random() - 0.5) * crateSpacing * 0.8);
        
        // Check if this is air and has ground below
        if (rx >= 0 && rx < this.worldWidth - 8 && ry >= 0 && ry < this.worldHeight - 8) {
          let canPlace = true;
          
          // Check if 8x8 area is air
          for (let cy = 0; cy < 8 && canPlace; cy++) {
            for (let cx = 0; cx < 8 && canPlace; cx++) {
              const mat = materialMap[ry + cy][rx + cx];
              if (mat !== 'air') {
                canPlace = false;
              }
            }
          }
          
          // Check if there's ground below (within 20 pixels)
          if (canPlace) {
            let hasGround = false;
            for (let checkDepth = 8; checkDepth < 28; checkDepth++) {
              if (ry + checkDepth >= this.worldHeight) break;
              
              for (let cx = 0; cx < 8; cx++) {
                const below = materialMap[ry + checkDepth][rx + cx];
                if (below !== 'air' && below !== 'water') {
                  hasGround = true;
                  break;
                }
              }
              
              if (hasGround) break;
            }
            
            if (hasGround) {
              // Random tool type
              const tools = ['shovel', 'pickaxe', 'axe'];
              const tool = tools[Math.floor(Math.random() * tools.length)];
              
              crates.push({
                x: rx,
                y: ry,
                width: 8,
                height: 8,
                tool: tool
              });
            }
          }
        }
      }
    }
    
    return crates;
  }
  
  startGame() {
    this.gameMode = true;
    
    // Hide generation UI
    document.getElementById('info').style.display = 'none';
    document.querySelector('.legend').style.display = 'none';
    document.getElementById('controls').style.display = 'none';
    
    // Switch renderer to game view
    this.renderer.switchToGameView();
    
    // Find spawn point on surface
    const spawnX = Math.floor(this.worldWidth / 2);
    let spawnY = 0;
    for (let y = 0; y < this.worldHeight; y++) {
      if (this.materialMap[y][spawnX] !== 'air' && this.materialMap[y][spawnX] !== 'water') {
        spawnY = y - 40;
        break;
      }
    }
    
    // Create player
    this.player = new Player(spawnX, spawnY);
    
    // Setup mobile controls if on mobile
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      this.setupMobileControls();
    }
    
    // Start game loop
    this.startGameLoop();
  }
  
  stopGame() {
    this.gameMode = false;
    
    if (this.gameLoopId) {
      cancelAnimationFrame(this.gameLoopId);
      this.gameLoopId = null;
    }
    
    // Show generation UI
    document.getElementById('info').style.display = 'block';
    document.querySelector('.legend').style.display = 'block';
    document.getElementById('controls').style.display = 'flex';
    document.getElementById('accept').style.display = 'none';
    
    // Hide mobile controls
    document.getElementById('mobile-controls').style.display = 'none';
    
    // Reset renderer
    this.renderer.mode = 'map';
    this.renderer.viewWidth = 240;
    this.renderer.viewHeight = 140;
    this.renderer.pixelSize = this.renderer.calculatePixelSize();
    this.renderer.canvas.width = this.renderer.viewWidth * this.renderer.pixelSize;
    this.renderer.canvas.height = this.renderer.viewHeight * this.renderer.pixelSize;
    this.renderer.imageData = this.renderer.ctx.createImageData(this.renderer.viewWidth, this.renderer.viewHeight);
  }
  
  startGameLoop() {
    let lastTime = performance.now();
    this.physicsAccumulator = 0;
    
    const gameLoop = (currentTime) => {
      if (!this.gameMode) return;
      
      const deltaTime = Math.min((currentTime - lastTime) / 16.67, 2); // Cap at 2x speed
      lastTime = currentTime;
      
      // Update player
      this.player.update(this.materialMap, this.worldWidth, this.worldHeight);
      
      // Check crate collisions
      this.checkCrateCollisions();
      
      // Handle mining
      if (this.mining && this.player) {
        const brokenBlocks = this.player.updateMining(this.materialMap, this.worldWidth, this.worldHeight, getMaterial, deltaTime);
        
        if (brokenBlocks) {
          for (const brokenBlock of brokenBlocks) {
            const { x, y, material } = brokenBlock;
            
            // Convert grass to dirt when broken
            const mat = getMaterial(material);
            const droppedMaterial = mat.turnsIntoDirt ? 'dirt' : material;
            
            // Add to inventory
            this.player.addToInventory(droppedMaterial, 1);
            
            // Remove block from world
            this.materialMap[y][x] = 'air';
            
            // Mark for physics update
            this.markForPhysics(x, y);
          }
        }
      }
      
      // Physics updates for falling blocks
      this.physicsAccumulator += deltaTime;
      if (this.physicsAccumulator >= 1) {
        this.physicsAccumulator = 0;
        this.updateFallingBlocks();
      }
      
      // Check for floating blocks periodically
      this.checkFloatingBlocks();
      
      // Update camera to follow player
      this.camera.x = Math.floor(this.player.x - this.renderer.viewWidth / 2 + this.player.width / 2);
      this.camera.y = Math.floor(this.player.y - this.renderer.viewHeight / 2 + this.player.height / 2);
      
      // Clamp camera to world bounds
      this.camera.x = Math.max(0, Math.min(this.worldWidth - this.renderer.viewWidth, this.camera.x));
      this.camera.y = Math.max(0, Math.min(this.worldHeight - this.renderer.viewHeight, this.camera.y));
      
      // Render world from camera perspective
      this.renderGameView();
      
      this.gameLoopId = requestAnimationFrame(gameLoop);
    };
    
    this.gameLoopId = requestAnimationFrame(gameLoop);
  }
  
  markForPhysics(x, y) {
    if (!this.physicsQueue) this.physicsQueue = new Set();
    
    // Mark surrounding blocks for physics check
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < this.worldWidth && ny >= 0 && ny < this.worldHeight) {
          this.physicsQueue.add(`${nx},${ny}`);
        }
      }
    }
  }
  
  checkFloatingBlocks() {
    // Periodically check for floating blocks that should fall
    if (!this.floatingCheckCounter) this.floatingCheckCounter = 0;
    this.floatingCheckCounter++;
    
    // Check every 30 frames
    if (this.floatingCheckCounter < 30) return;
    this.floatingCheckCounter = 0;
    
    // Sample random positions to check for floating blocks
    const samples = 50;
    for (let i = 0; i < samples; i++) {
      const x = Math.floor(Math.random() * this.worldWidth);
      const y = Math.floor(Math.random() * (this.worldHeight - 1));
      
      const materialId = this.materialMap[y][x];
      const material = getMaterial(materialId);
      
      if (material.falling && y < this.worldHeight - 1) {
        const below = this.materialMap[y + 1][x];
        if (below === 'air' || (materialId === 'water' && below !== 'water')) {
          this.markForPhysics(x, y);
        }
      }
    }
  }
  
  updateFallingBlocks() {
    if (!this.physicsQueue) return;
    
    const toProcess = Array.from(this.physicsQueue);
    this.physicsQueue.clear();
    
    for (const key of toProcess) {
      const [x, y] = key.split(',').map(Number);
      
      if (y >= this.worldHeight - 1) continue;
      
      const materialId = this.materialMap[y][x];
      const material = getMaterial(materialId);
      
      if (!material.falling) continue;
      
      const below = this.materialMap[y + 1][x];
      const belowMaterial = getMaterial(below);
      
      // Water behavior
      if (materialId === 'water') {
        // First try to fall
        if (below === 'air') {
          this.materialMap[y + 1][x] = 'water';
          this.materialMap[y][x] = 'air';
          this.markForPhysics(x, y + 1);
          continue;
        }
        
        // Try to spread horizontally if can't fall
        const left = x > 0 ? this.materialMap[y][x - 1] : 'stone';
        const right = x < this.worldWidth - 1 ? this.materialMap[y][x + 1] : 'stone';
        const leftBelow = x > 0 && y < this.worldHeight - 1 ? this.materialMap[y + 1][x - 1] : 'stone';
        const rightBelow = x < this.worldWidth - 1 && y < this.worldHeight - 1 ? this.materialMap[y + 1][x + 1] : 'stone';
        
        // Prefer flowing into spaces with air below
        if (left === 'air' && leftBelow === 'air' && Math.random() < 0.7) {
          this.materialMap[y][x - 1] = 'water';
          this.markForPhysics(x - 1, y);
        } else if (right === 'air' && rightBelow === 'air' && Math.random() < 0.7) {
          this.materialMap[y][x + 1] = 'water';
          this.markForPhysics(x + 1, y);
        } else if (left === 'air' && Math.random() < 0.4) {
          this.materialMap[y][x - 1] = 'water';
          this.markForPhysics(x - 1, y);
        } else if (right === 'air' && Math.random() < 0.4) {
          this.materialMap[y][x + 1] = 'water';
          this.markForPhysics(x + 1, y);
        }
        
        continue;
      }
      
      // Sand behavior
      if (materialId === 'sand') {
        // First try to fall straight down
        if (below === 'air' || below === 'water') {
          this.materialMap[y + 1][x] = materialId;
          this.materialMap[y][x] = below;
          this.markForPhysics(x, y + 1);
          continue;
        }
        
        // Try diagonal falling
        const leftBelow = x > 0 && y < this.worldHeight - 1 ? this.materialMap[y + 1][x - 1] : 'stone';
        const rightBelow = x < this.worldWidth - 1 && y < this.worldHeight - 1 ? this.materialMap[y + 1][x + 1] : 'stone';
        const left = x > 0 ? this.materialMap[y][x - 1] : 'stone';
        const right = x < this.worldWidth - 1 ? this.materialMap[y][x + 1] : 'stone';
        
        const canSlideLeft = (leftBelow === 'air' || leftBelow === 'water') && (left === 'air' || left === 'water');
        const canSlideRight = (rightBelow === 'air' || rightBelow === 'water') && (right === 'air' || right === 'water');
        
        if (canSlideLeft && canSlideRight) {
          // Choose randomly
          if (Math.random() < 0.5) {
            this.materialMap[y + 1][x - 1] = materialId;
            this.materialMap[y][x] = left;
            this.markForPhysics(x - 1, y + 1);
          } else {
            this.materialMap[y + 1][x + 1] = materialId;
            this.materialMap[y][x] = right;
            this.markForPhysics(x + 1, y + 1);
          }
        } else if (canSlideLeft) {
          this.materialMap[y + 1][x - 1] = materialId;
          this.materialMap[y][x] = left;
          this.markForPhysics(x - 1, y + 1);
        } else if (canSlideRight) {
          this.materialMap[y + 1][x + 1] = materialId;
          this.materialMap[y][x] = right;
          this.markForPhysics(x + 1, y + 1);
        }
      }
    }
  }
  
  checkCrateCollisions() {
    if (!this.player || !this.crates) return;
    
    const playerBox = {
      x: this.player.x,
      y: this.player.y,
      width: this.player.width,
      height: this.player.height
    };
    
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const crate = this.crates[i];
      
      // Check overlap
      if (playerBox.x < crate.x + crate.width &&
          playerBox.x + playerBox.width > crate.x &&
          playerBox.y < crate.y + crate.height &&
          playerBox.y + playerBox.height > crate.y) {
        
        // Pick up crate - add tool to inventory
        this.player.addToInventory(crate.tool, 1);
        this.crates.splice(i, 1);
      }
    }
  }
  
  renderGameView() {
    // Clear
    for (let i = 0; i < this.renderer.imageData.data.length; i += 4) {
      this.renderer.imageData.data[i] = 0;
      this.renderer.imageData.data[i + 1] = 0;
      this.renderer.imageData.data[i + 2] = 0;
      this.renderer.imageData.data[i + 3] = 255;
    }
    
    // Render visible world tiles
    const startX = Math.floor(this.camera.x);
    const startY = Math.floor(this.camera.y);
    const endX = Math.min(this.worldWidth, startX + this.renderer.viewWidth);
    const endY = Math.min(this.worldHeight, startY + this.renderer.viewHeight);
    
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const materialId = this.materialMap[y][x];
        const material = getMaterial(materialId);
        const screenX = x - startX;
        const screenY = y - startY;
        this.renderer.setPixel(screenX, screenY, ...material.color);
      }
    }
    
    // Render crates
    if (this.crates) {
      for (const crate of this.crates) {
        // Only render if in view
        if (crate.x + crate.width >= startX && crate.x < endX &&
            crate.y + crate.height >= startY && crate.y < endY) {
          
          // Brown crate color
          for (let cy = 0; cy < crate.height; cy++) {
            for (let cx = 0; cx < crate.width; cx++) {
              const screenX = crate.x + cx - startX;
              const screenY = crate.y + cy - startY;
              
              // Border
              if (cx === 0 || cx === crate.width - 1 || cy === 0 || cy === crate.height - 1) {
                this.renderer.setPixel(screenX, screenY, 101, 67, 33);
              } else {
                this.renderer.setPixel(screenX, screenY, 139, 90, 43);
              }
            }
          }
        }
      }
    }
    
    // Render player
    this.player.render(this.renderer, this.camera);
    
    // Display world and player first
    this.renderer.render();
    
    // Render UI overlays on top
    
    // Render hotbar
    this.renderHotbar();
    
    // Render inventory panel if open
    if (this.inventoryOpen) {
      this.renderInventoryPanel();
    }
    
    // Render inventory button
    this.renderInventoryButton();
  }
  
  renderInventoryButton() {
    const ctx = this.renderer.ctx;
    ctx.save();
    
    const btnSize = 40;
    const margin = 10;
    
    // Button background
    ctx.fillStyle = this.inventoryOpen ? 'rgba(100, 100, 100, 0.9)' : 'rgba(60, 60, 60, 0.8)';
    ctx.fillRect(margin, margin, btnSize, btnSize);
    
    // Button border
    ctx.strokeStyle = this.inventoryOpen ? '#fff' : '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(margin, margin, btnSize, btnSize);
    
    // Icon (simple grid pattern)
    ctx.fillStyle = '#fff';
    const iconSize = 8;
    const iconSpacing = 4;
    ctx.fillRect(margin + 10, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10, iconSize, iconSize);
    ctx.fillRect(margin + 10, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    ctx.fillRect(margin + 10 + iconSize + iconSpacing, margin + 10 + iconSize + iconSpacing, iconSize, iconSize);
    
    // Store bounds for click detection (in canvas coordinate space)
    this.inventoryButtonBounds = { x: margin, y: margin, width: btnSize, height: btnSize };
    
    ctx.restore();
  }
  
  renderInventoryPanel() {
    const ctx = this.renderer.ctx;
    ctx.save();
    
    // Scale panel for smaller screens
    const maxWidth = this.canvas.width - 20;
    const maxHeight = this.canvas.height - 20;
    const cols = 8;
    const rows = 5;
    const baseSpacing = 5;
    
    let slotSize = 45;
    let spacing = baseSpacing;
    let panelWidth = slotSize * cols + spacing * (cols - 1) + 30;
    let panelHeight = slotSize * rows + spacing * (rows - 1) + 80;
    
    if (panelWidth > maxWidth || panelHeight > maxHeight) {
      const scaleX = maxWidth / panelWidth;
      const scaleY = maxHeight / panelHeight;
      const scale = Math.min(scaleX, scaleY, 1);
      
      slotSize *= scale;
      spacing *= scale;
      panelWidth = slotSize * cols + spacing * (cols - 1) + 30 * scale;
      panelHeight = slotSize * rows + spacing * (rows - 1) + 80 * scale;
    }
    
    const panelX = (this.canvas.width - panelWidth) / 2;
    const panelY = (this.canvas.height - panelHeight) / 2;
    
    this.inventoryPanelBounds = { x: panelX, y: panelY, width: panelWidth, height: panelHeight };
    
    // Panel background
    ctx.fillStyle = 'rgba(40, 40, 40, 0.95)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
    
    // Panel border
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
    
    // Title
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.max(12, 16 * (slotSize/45))}px monospace`;
    ctx.fillText('Inventory', panelX + 15 * (slotSize/45), panelY + 25 * (slotSize/45));
    
    // Close hint
    ctx.font = `${Math.max(9, 12 * (slotSize/45))}px monospace`;
    ctx.fillStyle = '#aaa';
    ctx.fillText('Press Tab or Esc to close', panelX + 15 * (slotSize/45), panelY + 45 * (slotSize/45));
    
    // Render inventory grid
    const startX = panelX + 15 * (slotSize/45);
    const startY = panelY + 60 * (slotSize/45);
    
    const materials = Object.keys(this.player.inventory).filter(m => this.player.inventory[m] > 0);
    this.inventorySlotBounds = [];
    
    for (let i = 0; i < 40; i++) { // 5 rows x 8 cols = 40 slots
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * (slotSize + spacing);
      const y = startY + row * (slotSize + spacing);
      
      // Slot background
      ctx.fillStyle = 'rgba(80, 80, 80, 0.6)';
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Item in slot
      if (i < materials.length) {
        const material = materials[i];
        const count = this.player.inventory[material];
        
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * (slotSize/45))}px monospace`;
        const textWidth = ctx.measureText(material).width;
        ctx.fillText(material, x + (slotSize - textWidth) / 2, y + slotSize * 0.45);
        
        ctx.font = `bold ${Math.max(9, 12 * (slotSize/45))}px monospace`;
        ctx.fillText(`×${count}`, x + 5 * (slotSize/45), y + slotSize * 0.85);
        
        this.inventorySlotBounds.push({ x, y, width: slotSize, height: slotSize });
      }
    }
    
    ctx.restore();
  }
  
  renderHotbar() {
    const ctx = this.renderer.ctx;
    ctx.save();
    
    // Scale hotbar for small screens
    const maxHotbarWidth = this.canvas.width - 20;
    const baseTotalWidth = 45 * 10 + 4 * 9;
    const scale = Math.min(1, maxHotbarWidth / baseTotalWidth);
    
    const slotSize = 45 * scale;
    const spacing = 4 * scale;
    const totalWidth = slotSize * 10 + spacing * 9;
    const startX = (this.canvas.width - totalWidth) / 2;
    const bottomY = this.canvas.height - (slotSize + 15);
    
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(startX - 5, bottomY - 5, totalWidth + 10, slotSize + 10);
    
    // Render each slot
    for (let i = 0; i < 10; i++) {
      const x = startX + i * (slotSize + spacing);
      const y = bottomY;
      
      // Slot background
      if (i === this.player.selectedSlot) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      } else {
        ctx.fillStyle = 'rgba(60, 60, 60, 0.8)';
      }
      ctx.fillRect(x, y, slotSize, slotSize);
      
      // Slot border
      ctx.strokeStyle = i === this.player.selectedSlot ? '#fff' : '#666';
      ctx.lineWidth = i === this.player.selectedSlot ? 3 : 1;
      ctx.strokeRect(x, y, slotSize, slotSize);
      
      // Slot number
      ctx.fillStyle = i === this.player.selectedSlot ? '#fff' : '#aaa';
      ctx.font = `${Math.max(8, 11 * scale)}px monospace`;
      ctx.fillText(i === 9 ? '0' : String(i + 1), x + 4 * scale, y + 14 * scale);
      
      // Item in slot
      const item = this.player.hotbar[i];
      if (item) {
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(7, 9 * scale)}px monospace`;
        const textWidth = ctx.measureText(item.material).width;
        ctx.fillText(item.material, x + (slotSize - textWidth) / 2, y + slotSize * 0.6);
        
        ctx.font = `bold ${Math.max(8, 11 * scale)}px monospace`;
        ctx.fillText(`×${item.count}`, x + 4 * scale, y + slotSize * 0.9);
      }
      
      // Store bounds for click detection
      this.hotbarSlotBounds = this.hotbarSlotBounds || [];
      this.hotbarSlotBounds[i] = { x, y, width: slotSize, height: slotSize };
    }
    
    ctx.restore();
  }
  
  async generateWorldLayers() {
    const seed = Math.random();
    const generator = new WorldGenerator(this.worldWidth, this.worldHeight, seed);
    
    // Layer 1: Surface terrain with biomes
    this.statusEl.textContent = 'Pass 1: Terrain & biomes...';
    const surfaceHeights = generator.generateSurfaceHeights();
    await this.renderSurfaceHeights(surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 2: Base solid/air with water
    this.statusEl.textContent = 'Pass 2: Base layers...';
    const baseLayer = generator.generateBaseLayer(surfaceHeights);
    await this.renderBaseLayer(baseLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 3: Cave systems (worm tunnels)
    this.statusEl.textContent = 'Pass 3: Carving caves...';
    const caveLayer = generator.generateCaves(baseLayer, surfaceHeights);
    await this.renderBaseLayer(caveLayer, surfaceHeights);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 4: Materials
    this.statusEl.textContent = 'Pass 4: Material layers...';
    let materialMap = generator.generateMaterialMap(caveLayer, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 5: Ocean refinement
    this.statusEl.textContent = 'Pass 5: Ocean beaches...';
    materialMap = generator.refineOceanEdges(materialMap, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 6: Surface blending
    this.statusEl.textContent = 'Pass 6: Surface blending...';
    materialMap = generator.refineSurfaceTransitions(materialMap, surfaceHeights);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 7: Ores
    this.statusEl.textContent = 'Pass 7: Ore veins...';
    materialMap = generator.addOres(materialMap);
    this.materialMap = materialMap;
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Layer 8: Spawn crates
    this.statusEl.textContent = 'Pass 8: Placing crates...';
    this.crates = this.spawnCrates(materialMap);
    await this.renderMaterials(materialMap);
    await new Promise(resolve => setTimeout(resolve, 150));
    
    // Count materials
    this.materialCounts = {};
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const material = materialMap[y][x];
        this.materialCounts[material] = (this.materialCounts[material] || 0) + 1;
      }
    }
  }
  
  async renderSurfaceHeights(heights) {
    for (let x = 0; x < this.worldWidth; x++) {
      const { y: surfaceY, waterLevel } = heights[x];
      
      for (let y = 0; y < this.worldHeight; y++) {
        if (y < waterLevel) {
          this.renderer.setPixel(x, y, 135, 206, 235); // Sky
        } else if (y < surfaceY) {
          this.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.renderer.setPixel(x, y, 100, 100, 100); // Ground
        }
      }
      
      if (x % 10 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    this.renderer.render();
  }
  
  async renderBaseLayer(layer, surfaceHeights) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const { waterLevel } = surfaceHeights[x];
        
        if (layer[y][x]) {
          this.renderer.setPixel(x, y, 100, 100, 100);
        } else if (y >= waterLevel) {
          this.renderer.setPixel(x, y, 65, 105, 225); // Water
        } else {
          this.renderer.setPixel(x, y, 135, 206, 235); // Sky
        }
      }
      
      if (y % 5 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 16));
      }
    }
    this.renderer.render();
  }
  
  async renderMaterials(materialMap) {
    for (let y = 0; y < this.worldHeight; y++) {
      for (let x = 0; x < this.worldWidth; x++) {
        const materialId = materialMap[y][x];
        const material = getMaterial(materialId);
        this.renderer.setPixel(x, y, ...material.color);
      }
      
      if (y % 3 === 0) {
        this.renderer.render();
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    this.renderer.render();
  }
  
  displayMaterialCounts() {
    let html = '<div style="margin-top: 8px; font-size: 11px;">';
    
    for (const [material, req] of Object.entries(BIOME_REQUIREMENTS)) {
      const count = this.materialCounts[material] || 0;
      const total = this.worldWidth * this.worldHeight;
      const percentage = ((count / total) * 100).toFixed(1);
      const met = count >= req.minRequired ? '✓' : '✗';
      
      html += `<div>${met} ${material}: ${count} (${percentage}%) [min: ${req.minRequired}]</div>`;
    }
    
    html += '</div>';
    this.biomeCountsEl.innerHTML = html;
  }
}

// Initialize
new WorldManager();