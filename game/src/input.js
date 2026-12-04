// Kestrel's Reach — keyboard and mouse input.
// Keys are tracked by code so arrows and WASD both work; mouse clicks are
// queued with their canvas position so the game loop consumes exactly one
// click per frame, never two.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = []; // {x, y} in canvas pixels, consumed by the game loop
    this.mouse = { x: 0, y: 0, down: false };
    this.pressed = new Set(); // keys pressed since last consume (edge-triggered)
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressed.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - rect.left;
      this.mouse.y = e.clientY - rect.top;
      this.mouse.down = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clicks.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    });
  }

  /** True while any of the given codes is held. */
  held(codes) {
    return codes.some((c) => this.keys.has(c));
  }

  /** True once for a key pressed since the last frame; consumes it. */
  tapped(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  /** True once for any of the given codes pressed since the last frame. */
  tappedAny(codes) {
    return codes.some((c) => this.tapped(c));
  }

  /** Take the next queued click, or null. */
  nextClick() {
    return this.clicks.shift() ?? null;
  }

  /** Clear edge-triggered state at the end of a frame. */
  endFrame() {
    this.pressed.clear();
  }
}
