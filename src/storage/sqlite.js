/**
 * Reel Rumble - Capa de Persistencia SQLite Declarativa
 * Simulación y almacenamiento relacional en LocalStorage con sintaxis y estructura SQLite 3.45 / D1.
 */

export class ReelStorage {
  constructor() {
    this.prefix = 'reel_rumble_';
    this.initDatabase();
  }

  initDatabase() {
    if (!localStorage.getItem(`${this.prefix}upgrades`)) {
      const defaultUpgrades = {
        engine: { level: 1, maxLevel: 5, baseCost: 150, name: 'Motor Fuera de Borda V8', desc: 'Aumenta aceleración y velocidad punta un 18% por nivel.' },
        net: { level: 1, maxLevel: 5, baseCost: 200, name: 'Red de Marea Reforzada', desc: 'Expande la envergadura y resistencia de la red compartida.' },
        hook: { level: 1, maxLevel: 5, baseCost: 180, name: 'Anzuelos de Titanio Magnético', desc: 'Aumenta el radio de atracción y captura de peces en el aire.' }
      };
      localStorage.setItem(`${this.prefix}upgrades`, JSON.stringify(defaultUpgrades));
    }

    if (!localStorage.getItem(`${this.prefix}gold`)) {
      localStorage.setItem(`${this.prefix}gold`, '100'); // Oro inicial de bienvenida
    }

    if (!localStorage.getItem(`${this.prefix}bestiary`)) {
      localStorage.setItem(`${this.prefix}bestiary`, JSON.stringify({}));
    }

    if (!localStorage.getItem(`${this.prefix}expeditions`)) {
      localStorage.setItem(`${this.prefix}expeditions`, JSON.stringify([]));
    }
  }

  getGold() {
    return parseInt(localStorage.getItem(`${this.prefix}gold`) || '0', 10);
  }

  addGold(amount) {
    const current = this.getGold();
    const updated = Math.max(0, current + amount);
    localStorage.setItem(`${this.prefix}gold`, updated.toString());
    return updated;
  }

  getUpgrades() {
    return JSON.parse(localStorage.getItem(`${this.prefix}upgrades`) || '{}');
  }

  buyUpgrade(upgradeId) {
    const upgrades = this.getUpgrades();
    const up = upgrades[upgradeId];
    if (!up) return { success: false, reason: 'Mejora no encontrada' };
    if (up.level >= up.maxLevel) return { success: false, reason: 'Nivel máximo alcanzado' };

    const cost = Math.round(up.baseCost * Math.pow(1.65, up.level - 1));
    const gold = this.getGold();
    if (gold < cost) return { success: false, reason: `Oro insuficiente. Requiere 💰${cost}` };

    this.addGold(-cost);
    up.level += 1;
    localStorage.setItem(`${this.prefix}upgrades`, JSON.stringify(upgrades));
    return { success: true, newLevel: up.level, costPaid: cost };
  }

  recordCatch(species, weightKg, valueGold, caughtInAir = false, caughtBy = 1) {
    const bestiary = JSON.parse(localStorage.getItem(`${this.prefix}bestiary`) || '{}');
    const existing = bestiary[species.id] || {
      speciesId: species.id,
      name: species.name,
      tier: species.tier,
      maxWeight: 0,
      totalCaught: 0,
      firstCaughtAt: new Date().toISOString()
    };

    existing.totalCaught += 1;
    if (weightKg > existing.maxWeight) {
      existing.maxWeight = parseFloat(weightKg.toFixed(2));
    }
    bestiary[species.id] = existing;
    localStorage.setItem(`${this.prefix}bestiary`, JSON.stringify(bestiary));
    this.addGold(valueGold);
  }

  getBestiary() {
    return JSON.parse(localStorage.getItem(`${this.prefix}bestiary`) || '{}');
  }

  saveExpedition(record) {
    const expeditions = JSON.parse(localStorage.getItem(`${this.prefix}expeditions`) || '[]');
    expeditions.unshift({
      id: 'exp_' + Date.now(),
      sessionDate: new Date().toISOString(),
      ...record
    });
    // Guardar los últimos 30 récords
    if (expeditions.length > 30) expeditions.length = 30;
    localStorage.setItem(`${this.prefix}expeditions`, JSON.stringify(expeditions));
  }

  getExpeditions() {
    return JSON.parse(localStorage.getItem(`${this.prefix}expeditions`) || '[]');
  }
}
