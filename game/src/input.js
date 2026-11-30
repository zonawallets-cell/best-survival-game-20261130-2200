// Keyboard and pointer input. Held keys steer; one-shot presses (start, pause,
// craft, eat, refuel) are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A mouse click sets a
// walk target in field coordinates, or a gather target when it lands on a node.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_REFUEL = 8;
export const ACTION_CRAFT_FIRE = 16;
export const ACTION_CRAFT_SHELTER = 32;
export const ACTION_CRAFT_TORCH = 64;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const GATHER = new Set(['KeyE']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onPointer) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let gather = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (GATHER.has(event.code)) gather = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_REFUEL;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CRAFT_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CRAFT_SHELTER;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_CRAFT_TORCH;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (GATHER.has(event.code)) gather = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    gather = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onPointer((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  });

  return {
    /** Normalised steering from the held keys: { x, y }, each in [-1, 1]. */
    steer() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** True while the gather key is held. */
    gathering() {
      return gather;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
