/**
 * Sistema de Física Arcade de Lanchas Motoras
 * Inercia, aceleración, desaceleración, virajes, estela y colisiones elásticas entre botes.
 */

export class BoatPhysicsSystem {
  constructor(world, audioManager = null) {
    this.world = world;
    this.audioManager = audioManager;
  }

  update(dt, inputP1, inputP2, mode = 'solo_bot') {
    const boatEntities = this.world.query('Boat', 'Position', 'Velocity');

    for (const id of boatEntities) {
      const boat = this.world.getComponent(id, 'Boat');
      const pos = this.world.getComponent(id, 'Position');
      const vel = this.world.getComponent(id, 'Velocity');

      let currentInput = { forward: 0, turn: 0, horn: false };

      if (boat.playerId === 1) {
        currentInput = inputP1;
      } else if (boat.playerId === 2) {
        if (mode === 'solo_bot') {
          // IA Bot: Cooperar manteniendo formación paralela con P1 para atrapar peces
          currentInput = this.computeBotAI(id, boatEntities);
        } else {
          currentInput = inputP2;
        }
      }

      // Bocina
      if (currentInput.horn && boat.hornCooldown <= 0) {
        boat.hornCooldown = 1.2;
        if (this.audioManager) this.audioManager.playHorn();
      }
      if (boat.hornCooldown > 0) boat.hornCooldown -= dt;

      // Giro con inercia proporcional a la velocidad
      const effectiveTurn = currentInput.turn * boat.turnRate * (0.35 + Math.min(1.2, Math.abs(boat.speed) / 2.5));
      boat.angle += effectiveTurn;

      // Aceleración motor
      if (currentInput.forward !== 0) {
        boat.speed += currentInput.forward * boat.acceleration * boat.turboBoost;
        const maxForward = boat.maxSpeed * boat.turboBoost;
        const maxBackward = -boat.maxSpeed * 0.45;
        boat.speed = Math.max(maxBackward, Math.min(maxForward, boat.speed));

        // Partículas de espuma de estela
        if (Math.random() < 0.45) {
          this.emitWakeParticle(pos.x, pos.y, boat.angle);
        }
      } else {
        // Fricción / Resistencia del agua
        boat.speed *= boat.drag;
        if (Math.abs(boat.speed) < 0.05) boat.speed = 0;
      }

      // Convertir velocidad escalar y ángulo a componentes cartesianos
      vel.vx = Math.cos(boat.angle) * boat.speed;
      vel.vy = Math.sin(boat.angle) * boat.speed;

      pos.x += vel.vx;
      pos.y += vel.vy;

      // Límites del mar (rebote elástico en orillas)
      const margin = 40;
      const worldWidth = window.innerWidth || 1200;
      const worldHeight = window.innerHeight || 800;

      if (pos.x < margin) { pos.x = margin; vel.vx *= -boat.reboundFactor; boat.angle = Math.PI - boat.angle; }
      if (pos.x > worldWidth - margin) { pos.x = worldWidth - margin; vel.vx *= -boat.reboundFactor; boat.angle = Math.PI - boat.angle; }
      if (pos.y < margin) { pos.y = margin; vel.vy *= -boat.reboundFactor; boat.angle = -boat.angle; }
      if (pos.y > worldHeight - margin) { pos.y = worldHeight - margin; vel.vy *= -boat.reboundFactor; boat.angle = -boat.angle; }
    }

    // Colisión elástica entre lanchas (choque cómico)
    this.resolveBoatCollisions(boatEntities);
  }

  computeBotAI(botId, boatEntities) {
    const botPos = this.world.getComponent(botId, 'Position');
    const botBoat = this.world.getComponent(botId, 'Boat');

    // Buscar al P1
    let p1Pos = null;
    let p1Boat = null;
    for (const id of boatEntities) {
      if (id !== botId) {
        p1Pos = this.world.getComponent(id, 'Position');
        p1Boat = this.world.getComponent(id, 'Boat');
        break;
      }
    }

    if (!p1Pos) return { forward: 0.5, turn: 0, horn: false };

    // Buscar el banco de peces más cercano
    const fishEntities = this.world.query('Fish', 'Position');
    let targetX = p1Pos.x + 140;
    let targetY = p1Pos.y;

    if (fishEntities.length > 0) {
      let nearestDist = Infinity;
      let targetFishPos = null;
      for (const fId of fishEntities) {
        const fPos = this.world.getComponent(fId, 'Position');
        const d = Math.hypot(fPos.x - p1Pos.x, fPos.y - p1Pos.y);
        if (d < nearestDist) {
          nearestDist = d;
          targetFishPos = fPos;
        }
      }

      if (targetFishPos) {
        // Posicionarse en el flanco opuesto para cerrar la red
        const p1ToFishX = targetFishPos.x - p1Pos.x;
        const p1ToFishY = targetFishPos.y - p1Pos.y;
        targetX = p1Pos.x + p1ToFishX * 0.9 + 110;
        targetY = p1Pos.y + p1ToFishY * 0.9;
      }
    }

    const dx = targetX - botPos.x;
    const dy = targetY - botPos.y;
    const targetAngle = Math.atan2(dy, dx);

    let angleDiff = targetAngle - botBoat.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const turn = Math.max(-1, Math.min(1, angleDiff * 2.2));
    const dist = Math.hypot(dx, dy);
    const forward = dist > 60 ? 0.9 : 0.4;

    return { forward, turn, horn: false };
  }

  resolveBoatCollisions(boatEntities) {
    if (boatEntities.length < 2) return;
    const b1Id = boatEntities[0];
    const b2Id = boatEntities[1];

    const p1 = this.world.getComponent(b1Id, 'Position');
    const p2 = this.world.getComponent(b2Id, 'Position');
    const boat1 = this.world.getComponent(b1Id, 'Boat');
    const boat2 = this.world.getComponent(b2Id, 'Boat');

    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    const minDist = 45;

    if (dist < minDist && dist > 0.001) {
      const overlap = minDist - dist;
      const nx = dx / dist;
      const ny = dy / dist;

      p1.x -= nx * overlap * 0.5;
      p1.y -= ny * overlap * 0.5;
      p2.x += nx * overlap * 0.5;
      p2.y += ny * overlap * 0.5;

      boat1.speed = -boat1.speed * 0.6;
      boat2.speed = -boat2.speed * 0.6;

      if (this.audioManager) this.audioManager.playSplash();

      // Salpicadura de colisión
      for (let i = 0; i < 8; i++) {
        this.emitWakeParticle((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, Math.random() * Math.PI * 2);
      }
    }
  }

  emitWakeParticle(x, y, boatAngle) {
    const pId = this.world.createEntity();
    const sternX = x - Math.cos(boatAngle) * 26;
    const sternY = y - Math.sin(boatAngle) * 26;

    this.world.addComponent(pId, 'Position', { x: sternX + (Math.random() - 0.5) * 8, y: sternY + (Math.random() - 0.5) * 8 });
    this.world.addComponent(pId, 'Velocity', {
      vx: (Math.random() - 0.5) * 0.8 - Math.cos(boatAngle) * 0.6,
      vy: (Math.random() - 0.5) * 0.8 - Math.sin(boatAngle) * 0.6
    });
    this.world.addComponent(pId, 'Particle', {
      lifetime: 0.65,
      maxLifetime: 0.65,
      color: '#e7f5ff',
      size: 4 + Math.random() * 5,
      alpha: 0.7
    });
  }
}
