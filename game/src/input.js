// Keyboard and mouse input for Cinder Survey.
// WASD / arrows drive, E scans a site, Enter starts, R restarts.
// Clicking the map sets a waypoint the rover drives itself toward.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // Waypoint in world coordinates, or null.
    target: null,
    // Mouse position in canvas pixels (for hover readouts).
    mouse: { x: 0, y: 0 },
    pressed: new Set(),
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'scan',
    Enter: 'enter',
    KeyR: 'restart',
    Escape: 'pause',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['up', 'down', 'left', 'right'].includes(action)) e.preventDefault();
    if (!input.keys.has(action)) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
    input.pressed.add('click');
  });

  return input;
}

// True once for the frame the action was pressed, then cleared by the loop.
export function consume(input, action) {
  if (input.pressed.has(action)) {
    input.pressed.delete(action);
    return true;
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
}
