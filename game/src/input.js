// Keyboard and mouse input. Keys drive the kart; the mouse steers by
// position, accelerates while held, and fires the held item on right click.
// Screen navigation clicks are reported to the caller in canvas coordinates.

export function createInput(canvas, onPress) {
  const keys = new Set();
  const state = {
    steer: 0, accelerate: false, brake: false, drift: false,
    itemQueued: false, mouseSteer: null, mouseDown: false,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      if (code === 'Space' || code === 'KeyE' || code === 'KeyX') state.itemQueued = true;
      onPress({ type: 'key', code });
    }
    keys.add(code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); state.mouseDown = false; });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    state.mouseSteer = Math.max(-1, Math.min(1, (point.x / canvas.width - 0.5) * 2.4));
    onPress({ type: 'hover', x: point.x, y: point.y });
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    if (event.button === 2) {
      state.itemQueued = true;
    } else {
      state.mouseDown = true;
      onPress({ type: 'click', x: point.x, y: point.y });
    }
  });
  window.addEventListener('pointerup', () => { state.mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Fold the raw devices into one driving intent each frame.
  state.poll = function poll() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    let steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (steer === 0 && state.mouseDown && state.mouseSteer !== null) {
      steer = Math.abs(state.mouseSteer) < 0.12 ? 0 : state.mouseSteer;
    }
    state.steer = steer;
    state.accelerate = keys.has('ArrowUp') || keys.has('KeyW') || state.mouseDown;
    state.brake = keys.has('ArrowDown') || keys.has('KeyS');
    state.drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC');
    return state;
  };

  state.takeItem = function takeItem() {
    const queued = state.itemQueued;
    state.itemQueued = false;
    return queued;
  };

  return state;
}
