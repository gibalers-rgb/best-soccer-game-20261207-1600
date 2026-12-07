// Senja Cup — input: keyboard state plus mouse clicks.
//
// One object owns every key the game reads, so main.js never touches the
// DOM event system directly. Clicks are queued as canvas coordinates and
// consumed once, which keeps a click from switching players twice.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    clickQueue: [],
    anyKeyPressed: false,
  };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.anyKeyPressed = true;
      input.keys.add(key);
      input.keys.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.clickQueue.push({
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    });
  });

  return input;
}

export function isDown(input, ...names) {
  return names.some((name) => input.keys.has(name));
}

export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (isDown(input, 'a', 'ArrowLeft')) x -= 1;
  if (isDown(input, 'd', 'ArrowRight')) x += 1;
  if (isDown(input, 'w', 'ArrowUp')) y -= 1;
  if (isDown(input, 's', 'ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function consumeClick(input) {
  return input.clickQueue.shift() || null;
}

export function consumeKey(input, ...names) {
  for (const name of names) {
    if (input.keys.has(name)) {
      input.keys.delete(name);
      return name;
    }
  }
  return null;
}
