/**
 * Sistema de Manejo de Entradas para 1P + Bot o 2P Co-op Local y Gamepad
 */

export class InputSystem {
  constructor() {
    this.keys = new Set();
    this.gamepadState = {};

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  getPlayer1Input() {
    let forward = 0;
    let turn = 0;
    let horn = false;

    // Teclado P1: Flechas o W/S, A/D
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 0.6;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn += 1;
    if (this.keys.has('Space')) horn = true;

    // Gamepad 1 (si está conectado)
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (gamepads && gamepads[0]) {
      const gp = gamepads[0];
      const axisX = gp.axes[0];
      const axisY = gp.axes[1];
      if (Math.abs(axisY) > 0.15) forward -= axisY;
      if (Math.abs(axisX) > 0.15) turn += axisX;
      if (gp.buttons[0] && gp.buttons[0].pressed) horn = true; // Botón A o Cruz
    }

    return { forward: Math.max(-1, Math.min(1, forward)), turn: Math.max(-1, Math.min(1, turn)), horn };
  }

  getPlayer2Input() {
    let forward = 0;
    let turn = 0;
    let horn = false;

    // Teclado P2: I/J/K/L o Numpad 8/4/5/6
    if (this.keys.has('KeyI') || this.keys.has('Numpad8')) forward += 1;
    if (this.keys.has('KeyK') || this.keys.has('Numpad5')) forward -= 0.6;
    if (this.keys.has('KeyJ') || this.keys.has('Numpad4')) turn -= 1;
    if (this.keys.has('KeyL') || this.keys.has('Numpad6')) turn += 1;
    if (this.keys.has('ShiftRight') || this.keys.has('Numpad0')) horn = true;

    // Gamepad 2
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (gamepads && gamepads[1]) {
      const gp = gamepads[1];
      const axisX = gp.axes[0];
      const axisY = gp.axes[1];
      if (Math.abs(axisY) > 0.15) forward -= axisY;
      if (Math.abs(axisX) > 0.15) turn += axisX;
      if (gp.buttons[0] && gp.buttons[0].pressed) horn = true;
    }

    return { forward: Math.max(-1, Math.min(1, forward)), turn: Math.max(-1, Math.min(1, turn)), horn };
  }
}
