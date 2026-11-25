/**
 * Bucle de Juego con Paso Fijo (Fixed Timestep Loop) a 60 FPS
 */

export class GameLoop {
  constructor(updateFn, renderFn) {
    this.update = updateFn;
    this.render = renderFn;
    this.lastTime = 0;
    this.accumulator = 0;
    this.step = 1 / 60; // 60 FPS fijos
    this.running = false;
    this.rafId = null;

    this.tick = this.tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick(currentTime) {
    if (!this.running) return;

    let delta = (currentTime - this.lastTime) / 1000;
    if (delta > 0.1) delta = 0.1; // Evitar espiral de la muerte
    this.lastTime = currentTime;

    this.accumulator += delta;

    while (this.accumulator >= this.step) {
      this.update(this.step);
      this.accumulator -= this.step;
    }

    this.render(delta);
    this.rafId = requestAnimationFrame(this.tick);
  }
}
