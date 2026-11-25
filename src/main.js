/**
 * REEL RUMBLE — PESCA COOPERATIVA CAÓTICA
 * Punto de entrada principal y orquestador del juego.
 */

import { World } from './ecs/world.js';
import { Components } from './ecs/components.js';
import { GameLoop } from './loop.js';
import { InputSystem } from './systems/input.js';
import { BoatPhysicsSystem } from './systems/boatPhysics.js';
import { FishBoidsSystem } from './systems/fishBoids.js';
import { NetSystem } from './systems/net.js';
import { RenderSystem } from './systems/render.js';
import { AudioManager } from './systems/audio.js';
import { ReelStorage } from './storage/sqlite.js';

class ReelRumbleGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.storage = new ReelStorage();
    this.audio = new AudioManager();
    this.world = new World();
    this.input = new InputSystem();

    this.renderSystem = new RenderSystem(this.canvas, this.world);
    this.physicsSystem = new BoatPhysicsSystem(this.world, this.audio);
    this.boidsSystem = new FishBoidsSystem(this.world, this.audio);
    this.netSystem = new NetSystem(this.world, this.storage, this.audio, (catchData) => {
      this.handleCatch(catchData);
    });

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      (dt) => this.render(dt)
    );

    // Estado de la partida
    this.mode = 'solo_bot'; // 'solo_bot' o 'coop_local'
    this.quotaTargetKg = 120.0;
    this.currentKg = 0.0;
    this.sessionGold = 0;
    this.airCatchesCount = 0;
    this.catchesCount = 0;
    this.timeRemaining = 300; // 5 minutos de marea
    this.isPlaying = false;
    this.floatingTexts = [];
    this.speciesCatalog = [];

    // Botes
    this.boat1Id = null;
    this.boat2Id = null;
    this.netId = null;

    this.init();
  }

  async init() {
    this.renderSystem.resize();
    window.addEventListener('resize', () => this.renderSystem.resize());

    // Cargar especies
    try {
      const resp = await fetch('src/data/species.json');
      this.speciesCatalog = await resp.json();
    } catch (e) {
      console.warn('Error loading species:', e);
    }

    this.setupUIEvents();
    this.updateHUD();
  }

  setupUIEvents() {
    // Selector de Modo
    const soloCard = document.getElementById('modeSoloCard');
    const coopCard = document.getElementById('modeCoopCard');

    soloCard.addEventListener('click', () => {
      soloCard.classList.add('selected');
      coopCard.classList.remove('selected');
      this.mode = 'solo_bot';
    });

    coopCard.addEventListener('click', () => {
      coopCard.classList.add('selected');
      soloCard.classList.remove('selected');
      this.mode = 'coop_local';
    });

    // Botón Iniciar Partida
    document.getElementById('btnStartGame').addEventListener('click', () => {
      this.audio.ensureContext();
      document.getElementById('menuModal').classList.add('hidden');
      this.startExpedition();
    });

    // Botón Reiniciar
    document.getElementById('btnRestartGame').addEventListener('click', () => {
      document.getElementById('resultModal').classList.add('hidden');
      this.startExpedition();
    });

    // Modales de Tienda y Bestiario
    const shopModal = document.getElementById('shopModal');
    const bestiaryModal = document.getElementById('bestiaryModal');

    document.getElementById('btnShop').addEventListener('click', () => {
      this.renderShop();
      shopModal.classList.remove('hidden');
    });

    document.getElementById('btnCloseShop').addEventListener('click', () => {
      shopModal.classList.add('hidden');
    });

    document.getElementById('btnBestiary').addEventListener('click', () => {
      this.renderBestiary();
      bestiaryModal.classList.remove('hidden');
    });

    document.getElementById('btnCloseBestiary').addEventListener('click', () => {
      bestiaryModal.classList.add('hidden');
    });

    // Botón Silenciar
    const btnSound = document.getElementById('btnSound');
    btnSound.addEventListener('click', () => {
      const isMuted = this.audio.toggleMute();
      btnSound.textContent = isMuted ? '🔇' : '🔊';
    });
  }

  startExpedition() {
    this.world.clear();
    this.currentKg = 0.0;
    this.sessionGold = 0;
    this.airCatchesCount = 0;
    this.catchesCount = 0;
    this.timeRemaining = 300; // 5 minutos
    this.floatingTexts = [];
    this.isPlaying = true;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const upgrades = this.storage.getUpgrades();

    // Motor boost
    const engineLevel = (upgrades.engine && upgrades.engine.level) || 1;
    const turboFactor = 1.0 + (engineLevel - 1) * 0.16;

    // Crear Bote Jugador 1
    this.boat1Id = this.world.createEntity();
    this.world.addComponent(this.boat1Id, 'Position', Components.Position(w * 0.45, h * 0.5));
    this.world.addComponent(this.boat1Id, 'Velocity', Components.Velocity(0, 0));
    const b1Comp = Components.Boat(1, false, '#ff922b');
    b1Comp.turboBoost = turboFactor;
    this.world.addComponent(this.boat1Id, 'Boat', b1Comp);

    // Crear Bote Jugador 2 (o Bot)
    this.boat2Id = this.world.createEntity();
    this.world.addComponent(this.boat2Id, 'Position', Components.Position(w * 0.55, h * 0.5));
    this.world.addComponent(this.boat2Id, 'Velocity', Components.Velocity(0, 0));
    const b2Comp = Components.Boat(2, this.mode === 'solo_bot', '#20c997');
    b2Comp.turboBoost = turboFactor;
    this.world.addComponent(this.boat2Id, 'Boat', b2Comp);

    // Conectar Red de Marea
    this.netId = this.world.createEntity();
    this.world.addComponent(this.netId, 'NetTether', Components.NetTether(this.boat1Id, this.boat2Id));

    // Generar banco inicial de 26 peces
    this.spawnFishSwarm(26);

    this.loop.start();
  }

  spawnFishSwarm(count) {
    if (!this.speciesCatalog || this.speciesCatalog.length === 0) return;
    const w = this.canvas.width;
    const h = this.canvas.height;

    for (let i = 0; i < count; i++) {
      const species = this.speciesCatalog[Math.floor(Math.random() * this.speciesCatalog.length)];
      const fId = this.world.createEntity();

      const posX = 80 + Math.random() * (w - 160);
      const posY = 80 + Math.random() * (h - 160);

      this.world.addComponent(fId, 'Position', Components.Position(posX, posY));
      const angle = Math.random() * Math.PI * 2;
      this.world.addComponent(fId, 'Velocity', Components.Velocity(Math.cos(angle) * species.speed, Math.sin(angle) * species.speed));
      this.world.addComponent(fId, 'Fish', Components.Fish(species));
    }
  }

  update(dt) {
    if (!this.isPlaying) return;

    // Reloj de Marea
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.finishExpedition(false);
      return;
    }

    // Reposición continua de peces si hay pocos
    const currentFish = this.world.query('Fish');
    if (currentFish.length < 18) {
      this.spawnFishSwarm(6);
    }

    // Leer entradas
    const inputP1 = this.input.getPlayer1Input();
    const inputP2 = this.input.getPlayer2Input();

    // Actualizar audio del motor
    const b1 = this.world.getComponent(this.boat1Id, 'Boat');
    if (b1) {
      this.audio.updateEngine(Math.abs(b1.speed) / b1.maxSpeed);
    }

    const upgrades = this.storage.getUpgrades();

    // Sistemas ECS
    this.physicsSystem.update(dt, inputP1, inputP2, this.mode);
    this.boidsSystem.update(dt);
    this.netSystem.update(dt, upgrades);

    this.updateHUD();
  }

  render(dt) {
    this.renderSystem.render(dt, this.floatingTexts);
  }

  handleCatch(catchData) {
    this.currentKg += catchData.weightKg;
    this.sessionGold += catchData.valueGold;
    this.catchesCount++;
    if (catchData.caughtInAir) this.airCatchesCount++;

    const textStr = catchData.caughtInAir
      ? `¡EN EL AIRE! +${catchData.weightKg}kg (💰${catchData.valueGold})`
      : `+${catchData.weightKg}kg (${catchData.speciesName})`;

    this.floatingTexts.push({
      x: catchData.x,
      y: catchData.y,
      text: textStr,
      color: catchData.caughtInAir ? '#ffd43b' : '#69db7c',
      isAir: catchData.caughtInAir,
      life: 1.4,
      maxLife: 1.4
    });

    // ¿Cuota cumplida?
    if (this.currentKg >= this.quotaTargetKg) {
      this.finishExpedition(true);
    }
  }

  finishExpedition(quotaAchieved) {
    this.isPlaying = false;
    this.loop.stop();

    if (quotaAchieved) {
      this.audio.playQuotaCompleted();
    }

    // Guardar en SQLite / Historial
    this.storage.saveExpedition({
      gameMode: this.mode,
      totalKg: parseFloat(this.currentKg.toFixed(2)),
      totalGold: this.sessionGold,
      quotaTargetKg: this.quotaTargetKg,
      quotaAchieved: quotaAchieved ? 1 : 0,
      durationSeconds: parseFloat((300 - this.timeRemaining).toFixed(1)),
      catchesCount: this.catchesCount
    });

    const resultModal = document.getElementById('resultModal');
    const resultTitle = document.getElementById('resultTitle');
    const resultSubtitle = document.getElementById('resultSubtitle');

    resultTitle.textContent = quotaAchieved ? '¡CUOTA DE PESCA CUMPLIDA!' : '¡MAREA TERMINADA!';
    resultSubtitle.textContent = quotaAchieved
      ? '¡Los pescaderos del puerto compran todas tus capturas al mejor precio!'
      : 'La marea bajó demasiado. ¡Vuelve a intentarlo en la próxima expedición!';

    document.getElementById('resKg').textContent = `${this.currentKg.toFixed(2)} / ${this.quotaTargetKg} kg`;
    document.getElementById('resGold').textContent = `💰${this.sessionGold}`;
    document.getElementById('resAir').textContent = `${this.airCatchesCount} peces voladores`;

    resultModal.classList.remove('hidden');
    this.updateHUD();
  }

  updateHUD() {
    const mins = Math.floor(this.timeRemaining / 60);
    const secs = Math.floor(this.timeRemaining % 60);
    document.getElementById('hudTime').textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    document.getElementById('hudQuota').textContent = `${this.currentKg.toFixed(1)} / ${this.quotaTargetKg} kg`;
    document.getElementById('hudGold').textContent = this.storage.getGold();
  }

  renderShop() {
    const list = document.getElementById('upgradesList');
    list.innerHTML = '';
    const upgrades = this.storage.getUpgrades();
    const gold = this.storage.getGold();

    for (const [id, item] of Object.entries(upgrades)) {
      const cost = Math.round(item.baseCost * Math.pow(1.65, item.level - 1));
      const isMax = item.level >= item.maxLevel;

      const div = document.createElement('div');
      div.className = 'upgrade-item';
      div.innerHTML = `
        <div class="upgrade-info">
          <div class="upgrade-name">${item.name} <span>(Nvl. ${item.level}/${item.maxLevel})</span></div>
          <div class="upgrade-desc">${item.desc}</div>
        </div>
        <div class="upgrade-action">
          <button class="btn-buy" ${isMax || gold < cost ? 'disabled' : ''} data-id="${id}">
            ${isMax ? 'MÁXIMO' : `Mejorar 💰${cost}`}
          </button>
        </div>
      `;

      const btn = div.querySelector('.btn-buy');
      if (!isMax && gold >= cost) {
        btn.addEventListener('click', () => {
          this.storage.buyUpgrade(id);
          this.renderShop();
          this.updateHUD();
        });
      }

      list.appendChild(div);
    }
  }

  renderBestiary() {
    const grid = document.getElementById('bestiaryGrid');
    grid.innerHTML = '';
    const records = this.storage.getBestiary();

    this.speciesCatalog.forEach((sp) => {
      const rec = records[sp.id];
      const isDiscovered = !!rec;

      const card = document.createElement('div');
      card.className = 'fish-card';
      const tierClass = 'badge-' + sp.tier.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      card.innerHTML = `
        <span class="fish-badge ${tierClass}">${sp.tier}</span>
        <div class="fish-name" style="color: ${sp.color}">${sp.name}</div>
        <div class="fish-meta">
          ${isDiscovered ? `Récord: <strong>${rec.maxWeight} kg</strong> (x${rec.totalCaught})` : '❓ Aún no pescado'}
        </div>
        <div class="fish-desc">${sp.description}</div>
      `;
      grid.appendChild(card);
    });
  }
}

// Iniciar aplicación al cargar el DOM
window.addEventListener('DOMContentLoaded', () => {
  window.game = new ReelRumbleGame();
});
