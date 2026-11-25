/**
 * Sistema de Peces con Algoritmo Boids (Separación, Alineación, Cohesión)
 * y Mecánica Cómica de Saltos Acrobáticos Fuera del Agua.
 */

export class FishBoidsSystem {
  constructor(world, audioManager = null) {
    this.world = world;
    this.audioManager = audioManager;
    this.visualRange = 110;
    this.separationDist = 32;
  }

  update(dt) {
    const fishEntities = this.world.query('Fish', 'Position', 'Velocity');
    const boatEntities = this.world.query('Boat', 'Position');

    const worldWidth = window.innerWidth || 1200;
    const worldHeight = window.innerHeight || 800;

    for (let i = 0; i < fishEntities.length; i++) {
      const idA = fishEntities[i];
      const fishA = this.world.getComponent(idA, 'Fish');
      const posA = this.world.getComponent(idA, 'Position');
      const velA = this.world.getComponent(idA, 'Velocity');

      fishA.wiggleTimer += dt * 8;

      // Si está en el aire, aplicar gravedad y trayectoria parabólica
      if (fishA.inAir) {
        fishA.airHeight += fishA.verticalVelocity;
        fishA.verticalVelocity -= fishA.gravity;

        posA.x += velA.vx * 1.25;
        posA.y += velA.vy * 1.25;

        // Regreso al agua
        if (fishA.airHeight <= 0) {
          fishA.airHeight = 0;
          fishA.inAir = false;
          fishA.verticalVelocity = 0;
          if (this.audioManager && Math.random() < 0.25) this.audioManager.playSplash();
        }
        continue;
      }

      // Disparador aleatorio de salto acrobático fuera del agua
      if (Math.random() < fishA.jumpChance * 0.4) {
        fishA.inAir = true;
        fishA.airHeight = 2;
        fishA.verticalVelocity = 4.2 + Math.random() * 2.8;
        if (this.audioManager && Math.random() < 0.35) this.audioManager.playJump();
        continue;
      }

      // Reglas de Boids (Bandadas)
      let closeCount = 0;
      let sepX = 0, sepY = 0;
      let alignVx = 0, alignVy = 0;
      let cohX = 0, cohY = 0;

      for (let j = 0; j < fishEntities.length; j++) {
        if (i === j) continue;
        const idB = fishEntities[j];
        const posB = this.world.getComponent(idB, 'Position');
        const velB = this.world.getComponent(idB, 'Velocity');

        const dx = posB.x - posA.x;
        const dy = posB.y - posA.y;
        const dist = Math.hypot(dx, dy);

        if (dist < this.visualRange) {
          closeCount++;
          alignVx += velB.vx;
          alignVy += velB.vy;
          cohX += posB.x;
          cohY += posB.y;

          if (dist < this.separationDist && dist > 0.001) {
            sepX -= (dx / dist) * (this.separationDist - dist);
            sepY -= (dy / dist) * (this.separationDist - dist);
          }
        }
      }

      if (closeCount > 0) {
        // Cohesión
        cohX = (cohX / closeCount - posA.x) * 0.004;
        cohY = (cohY / closeCount - posA.y) * 0.004;

        // Alineación
        alignVx = (alignVx / closeCount - velA.vx) * 0.04;
        alignVy = (alignVy / closeCount - velA.vy) * 0.04;

        velA.vx += sepX * 0.04 + alignVx + cohX;
        velA.vy += sepY * 0.04 + alignVy + cohY;
      }

      // Repulsión / Huida cómica frente a lanchas motoras
      for (const bId of boatEntities) {
        const bPos = this.world.getComponent(bId, 'Position');
        const bDist = Math.hypot(posA.x - bPos.x, posA.y - bPos.y);
        if (bDist < 120 && bDist > 0.001) {
          const fleeForce = (120 - bDist) * 0.08;
          velA.vx += ((posA.x - bPos.x) / bDist) * fleeForce;
          velA.vy += ((posA.y - bPos.y) / bDist) * fleeForce;
        }
      }

      // Mantener velocidad dentro de los rangos de la especie
      const curSpeed = Math.hypot(velA.vx, velA.vy);
      if (curSpeed > 0.001) {
        const targetSpeed = Math.min(fishA.baseSpeed * 2.2, Math.max(fishA.baseSpeed * 0.7, curSpeed));
        velA.vx = (velA.vx / curSpeed) * targetSpeed;
        velA.vy = (velA.vy / curSpeed) * targetSpeed;
        fishA.angle = Math.atan2(velA.vy, velA.vx);
      }

      posA.x += velA.vx;
      posA.y += velA.vy;

      // Rebotar suavemente en las orillas
      const margin = 50;
      if (posA.x < margin) { posA.x = margin; velA.vx *= -1; }
      if (posA.x > worldWidth - margin) { posA.x = worldWidth - margin; velA.vx *= -1; }
      if (posA.y < margin) { posA.y = margin; velA.vy *= -1; }
      if (posA.y > worldHeight - margin) { posA.y = worldHeight - margin; velA.vy *= -1; }
    }
  }
}
