/**
 * Sistema de Renderizado Canvas 2D
 * Océano animado con oleaje sinusoidal, sombras marinas, botes estilo arcade con remos/motores,
 * peces en 3D proyectado (saltos parabólicos), red de marea con boyas y partículas de espuma.
 */

export class RenderSystem {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.waveTime = 0;
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  render(dt, floatingTexts = []) {
    this.waveTime += dt * 1.5;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Fondo de Océano Dinámico con degradado y olas
    this.renderOcean(ctx, w, h);

    // 2. Partículas marinas (estelas, espuma, burbujas)
    this.renderParticles(ctx, dt);

    // 3. Peces sumergidos (con sombra y ondulación acuática)
    this.renderSubmergedFish(ctx);

    // 4. Red de Marea compartida con boyas flotantes
    this.renderNet(ctx);

    // 5. Botes náuticos con sombras y detalles cómicos
    this.renderBoats(ctx);

    // 6. Peces en el aire (saltos acrobáticos que vuelan sobre los botes)
    this.renderAirborneFish(ctx);

    // 7. Textos flotantes de captura y combo
    this.renderFloatingTexts(ctx, floatingTexts, dt);
  }

  renderOcean(ctx, w, h) {
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, 'hsl(205, 80%, 28%)');
    oceanGrad.addColorStop(0.5, 'hsl(200, 85%, 22%)');
    oceanGrad.addColorStop(1, 'hsl(215, 90%, 14%)');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    // Olas animadas sinusoidales
    ctx.strokeStyle = 'hsla(190, 90%, 65%, 0.18)';
    ctx.lineWidth = 2.5;

    for (let y = 30; y < h; y += 45) {
      ctx.beginPath();
      for (let x = 0; x < w; x += 30) {
        const wave = Math.sin(x * 0.012 + this.waveTime + y * 0.05) * 6;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  renderParticles(ctx, dt) {
    const particleEntities = this.world.query('Particle', 'Position', 'Velocity');
    for (const pId of particleEntities) {
      const part = this.world.getComponent(pId, 'Particle');
      const pos = this.world.getComponent(pId, 'Position');
      const vel = this.world.getComponent(pId, 'Velocity');

      part.lifetime -= dt;
      if (part.lifetime <= 0) {
        this.world.removeEntity(pId);
        continue;
      }

      pos.x += vel.vx;
      pos.y += vel.vy;
      part.alpha = Math.max(0, part.lifetime / part.maxLifetime);

      ctx.save();
      ctx.globalAlpha = part.alpha * 0.7;
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, part.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderSubmergedFish(ctx) {
    const fishEntities = this.world.query('Fish', 'Position');
    for (const fId of fishEntities) {
      const fish = this.world.getComponent(fId, 'Fish');
      if (fish.inAir) continue; // Se renderiza en capa superior

      const pos = this.world.getComponent(fId, 'Position');
      const wiggle = Math.sin(fish.wiggleTimer) * 0.35;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(fish.angle + wiggle);

      // Sombra submarina
      ctx.fillStyle = 'hsla(215, 95%, 10%, 0.35)';
      ctx.beginPath();
      ctx.ellipse(3, 4, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cuerpo del pez sumergido (con velo acuático translúcido)
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = fish.color;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.quadraticCurveTo(0, -6, -11, 0);
      ctx.quadraticCurveTo(0, 6, 12, 0);
      ctx.fill();

      // Cola oscilante
      ctx.fillStyle = fish.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(-18, -6 + wiggle * 4);
      ctx.lineTo(-18, 6 + wiggle * 4);
      ctx.closePath();
      ctx.fill();

      // Ojo gracioso
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#101010';
      ctx.beginPath();
      ctx.arc(7, -2, 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  renderNet(ctx) {
    const netEntities = this.world.query('NetTether');
    if (netEntities.length === 0) return;
    const net = this.world.getComponent(netEntities[0], 'NetTether');

    if (!net.points || net.points.length < 2) return;

    ctx.save();
    // Línea base de red con estilo de malla náutica
    ctx.strokeStyle = net.tension > 0.9 ? 'hsl(10, 95%, 60%)' : 'hsl(45, 95%, 55%)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.setLineDash([7, 4]);

    ctx.beginPath();
    ctx.moveTo(net.points[0].x, net.points[0].y);
    for (let i = 1; i < net.points.length; i++) {
      ctx.lineTo(net.points[i].x, net.points[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Boyas flotantes a lo largo de la red
    for (let i = 1; i < net.points.length - 1; i += 2) {
      const pt = net.points[i];
      ctx.fillStyle = 'hsl(25, 95%, 52%)'; // Naranja salvavidas
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  renderBoats(ctx) {
    const boatEntities = this.world.query('Boat', 'Position');

    for (const bId of boatEntities) {
      const boat = this.world.getComponent(bId, 'Boat');
      const pos = this.world.getComponent(bId, 'Position');

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(boat.angle);

      // Sombra del casco
      ctx.fillStyle = 'hsla(215, 95%, 10%, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-2, 7, 26, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Casco principal de la lancha
      ctx.fillStyle = boat.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.moveTo(25, 0); // Proa afilada
      ctx.quadraticCurveTo(12, -14, -22, -13); // Babor
      ctx.lineTo(-24, 13); // Popa
      ctx.quadraticCurveTo(12, 14, 25, 0); // Estribor
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cubierta interior de madera o fibra
      ctx.fillStyle = 'hsl(35, 75%, 72%)';
      ctx.beginPath();
      ctx.ellipse(-3, 0, 16, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Motor fuera de borda en la popa
      ctx.fillStyle = '#343a40';
      ctx.fillRect(-27, -5, 6, 10);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-29, -3, 3, 6);

      // Piloto cómico (ojos / sombrero)
      ctx.fillStyle = boat.playerId === 1 ? '#ffc078' : '#63e6be';
      ctx.beginPath();
      ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Etiqueta P1 / P2 / BOT
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(boat.playerId === 1 ? 'P1' : (boat.isBot ? 'BOT' : 'P2'), -2, -18);

      ctx.restore();
    }
  }

  renderAirborneFish(ctx) {
    const fishEntities = this.world.query('Fish', 'Position');
    for (const fId of fishEntities) {
      const fish = this.world.getComponent(fId, 'Fish');
      if (!fish.inAir) continue;

      const pos = this.world.getComponent(fId, 'Position');
      const h = fish.airHeight;
      const scale = 1.0 + Math.min(0.8, h * 0.04);

      // Sombra en el agua (se encoge y desvanece con la altura)
      ctx.save();
      const shadowAlpha = Math.max(0.1, 0.45 - h * 0.008);
      ctx.fillStyle = `hsla(215, 95%, 10%, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, 14 * (1 - h * 0.01), 6 * (1 - h * 0.01), 0, 0, Math.PI * 2);
      ctx.fill();

      // Pez en el aire (elevado verticalmente según airHeight)
      const renderY = pos.y - h;
      ctx.translate(pos.x, renderY);
      ctx.scale(scale, scale);
      ctx.rotate(fish.angle + Math.sin(fish.wiggleTimer * 1.5) * 0.5);

      // Resplandor áureo por estar en el aire
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 12;

      ctx.fillStyle = fish.color;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.quadraticCurveTo(0, -8, -12, 0);
      ctx.quadraticCurveTo(0, 8, 13, 0);
      ctx.fill();

      // Aletas dorsales
      ctx.fillStyle = fish.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(2, -7);
      ctx.lineTo(8, -14);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fill();

      // Cola
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-20, -7);
      ctx.lineTo(-20, 7);
      ctx.closePath();
      ctx.fill();

      // Ojo asustado cómicamente
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(7, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(8, -3, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Insignia de "¡ATRÁPALO EN EL AIRE!"
      ctx.font = 'bold 9px Bangers, Outfit, sans-serif';
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = 'center';
      ctx.fillText('¡EN EL AIRE!', 0, -18);

      ctx.restore();
    }
  }

  renderFloatingTexts(ctx, texts, dt) {
    for (let i = texts.length - 1; i >= 0; i--) {
      const item = texts[i];
      item.y -= 38 * dt;
      item.life -= dt;
      if (item.life <= 0) {
        texts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, item.life / item.maxLife);
      ctx.font = item.isAir ? 'bold 18px Bangers, Outfit, sans-serif' : 'bold 15px Outfit, sans-serif';
      ctx.fillStyle = item.color || '#ffe066';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.textAlign = 'center';
      ctx.strokeText(item.text, item.x, item.y);
      ctx.fillText(item.text, item.x, item.y);
      ctx.restore();
    }
  }
}
