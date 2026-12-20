// Sirocco Atlas — keyboard and mouse. The pilot flies with W/S throttle,
// arrows or A/D for stick, SPACE for the camera/crate, and the mouse for
// looking around and pressing the on-screen buttons. One-shot keys
// (pause, camera, restart...) are queued as commands for main.js.

export function createInput(canvas) {
  const keys = new Set();
  const commands = [];
  const mouse = { x: 0, y: 0, down: false, dragX: 0, dragY: 0, clicked: null };

  const GAME_KEYS = new Set([
    "KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "Space",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
    "ShiftLeft", "ShiftRight", "KeyC", "KeyP", "KeyR", "KeyM",
    "Enter", "Escape", "KeyB", "KeyH",
  ]);

  window.addEventListener("keydown", (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === "Space") commands.push("action");
    if (event.code === "KeyC") commands.push("camera");
    if (event.code === "KeyP" || event.code === "Escape") commands.push("pause");
    if (event.code === "KeyR") commands.push("restart");
    if (event.code === "KeyM") commands.push("mute");
    if (event.code === "Enter") commands.push("confirm");
    if (event.code === "KeyB") commands.push("briefing");
    if (event.code === "KeyH") commands.push("help");
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
    mouse.down = false;
  });

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    if (mouse.down) {
      mouse.dragX = (mouse.x / rect.width - 0.5) * 2;
      mouse.dragY = (mouse.y / rect.height - 0.5) * 2;
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.down = true;
    mouse.clicked = { x: mouse.x, y: mouse.y };
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointerup", () => {
    mouse.down = false;
    mouse.dragX *= 0.4;
    mouse.dragY *= 0.4;
  });

  // Snapshot of continuous controls for one physics step. Mouse drag adds
  // a gentle stick input too, so the game is flyable mouse-only in a pinch.
  function readControls() {
    const dragRoll = Math.abs(mouse.dragX) > 0.25 ? Math.sign(mouse.dragX) : 0;
    return {
      throttleUp: keys.has("KeyW"),
      throttleDown: keys.has("KeyS"),
      pitchUp: keys.has("ArrowUp"),
      pitchDown: keys.has("ArrowDown"),
      rollLeft: keys.has("KeyA") || keys.has("ArrowLeft") || dragRoll < 0,
      rollRight: keys.has("KeyD") || keys.has("ArrowRight") || dragRoll > 0,
      rudderLeft: keys.has("KeyQ"),
      rudderRight: keys.has("KeyE"),
      boost: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      actionPressed: false, // main.js sets this from the command queue
    };
  }

  function takeCommands() {
    return commands.splice(0, commands.length);
  }

  function takeClick() {
    const click = mouse.clicked;
    mouse.clicked = null;
    return click;
  }

  return { readControls, takeCommands, takeClick, mouse };
}
