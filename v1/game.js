const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const TILE = 32;

const keys = new Set();

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.key.toLowerCase());
});

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

const maps = {
  city: {
    name: "CITY",
    bg: "#2f4f2f",
    walls: [
      // Border walls
      { x: 0, y: 0, w: WIDTH, h: TILE },
      { x: 0, y: HEIGHT - TILE, w: WIDTH, h: TILE },
      { x: 0, y: 0, w: TILE, h: HEIGHT },
      { x: WIDTH - TILE, y: 0, w: TILE, h: HEIGHT },

      // A few buildings / blocks
      { x: 96, y: 96, w: 128, h: 96 },
      { x: 320, y: 80, w: 160, h: 128 },
      { x: 96, y: 288, w: 96, h: 96 },
      { x: 384, y: 288, w: 160, h: 96 },
    ],
    entrances: [
      {
        x: 352,
        y: 208,
        w: 96,
        h: 32,
        label: "PALACE",
        targetMap: "palace",
        spawn: { x: 288, y: 384 }
      }
    ]
  },

  palace: {
    name: "PALACE",
    bg: "#4a3b63",
    walls: [
      // Border walls
      { x: 0, y: 0, w: WIDTH, h: TILE },
      { x: 0, y: HEIGHT - TILE, w: WIDTH, h: TILE },
      { x: 0, y: 0, w: TILE, h: HEIGHT },
      { x: WIDTH - TILE, y: 0, w: TILE, h: HEIGHT },

      // Interior obstacles
      { x: 160, y: 128, w: 96, h: 128 },
      { x: 384, y: 128, w: 96, h: 128 },
      { x: 224, y: 320, w: 192, h: 32 },
    ],
    entrances: [
      {
        x: 256,
        y: 416,
        w: 128,
        h: 32,
        label: "EXIT TO CITY",
        targetMap: "city",
        spawn: { x: 384, y: 256 }
      }
    ]
  }
};

const player = {
  x: 64,
  y: 64,
  w: 20,
  h: 20,
  speed: 2.2,
  color: "#4db8ff"
};

let currentMap = "city";
let interactionLock = false;

function tryMove(dx, dy) {
  const map = maps[currentMap];

  const next = {
    x: player.x + dx,
    y: player.y + dy,
    w: player.w,
    h: player.h
  };

  for (const wall of map.walls) {
    if (rectsOverlap(next, wall)) {
      return;
    }
  }

  player.x = next.x;
  player.y = next.y;
}

function update() {
  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a")) dx -= player.speed;
  if (keys.has("arrowright") || keys.has("d")) dx += player.speed;
  if (keys.has("arrowup") || keys.has("w")) dy -= player.speed;
  if (keys.has("arrowdown") || keys.has("s")) dy += player.speed;

  if (dx !== 0) tryMove(dx, 0);
  if (dy !== 0) tryMove(0, dy);

  const map = maps[currentMap];
  const touchingEntrance = map.entrances.find((entrance) =>
    rectsOverlap(player, entrance)
  );

  const interactPressed = keys.has("e");

  if (touchingEntrance && interactPressed && !interactionLock) {
    currentMap = touchingEntrance.targetMap;
    player.x = touchingEntrance.spawn.x;
    player.y = touchingEntrance.spawn.y;
    interactionLock = true;
  }

  if (!interactPressed) {
    interactionLock = false;
  }
}

function drawGrid() {
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= WIDTH; x += TILE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }

  for (let y = 0; y <= HEIGHT; y += TILE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }
}

function drawMap() {
  const map = maps[currentMap];

  ctx.fillStyle = map.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  drawGrid();

  for (const wall of map.walls) {
    ctx.fillStyle = "#6b6b6b";
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  }

  for (const entrance of map.entrances) {
    ctx.fillStyle = "#d4b000";
    ctx.fillRect(entrance.x, entrance.y, entrance.w, entrance.h);

    ctx.fillStyle = "#000";
    ctx.font = "16px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      entrance.label,
      entrance.x + entrance.w / 2,
      entrance.y + entrance.h / 2 + 6
    );
  }

  ctx.fillStyle = "#fff";
  ctx.font = "18px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`AREA: ${map.name}`, 16, 24);
}

function drawPlayer() {
  ctx.fillStyle = player.color;
  ctx.fillRect(player.x, player.y, player.w, player.h);

  // Tiny "face direction" marker
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(player.x + 6, player.y + 4, 3, 3);
  ctx.fillRect(player.x + 11, player.y + 4, 3, 3);
}

function drawPrompt() {
  const map = maps[currentMap];
  const touchingEntrance = map.entrances.find((entrance) =>
    rectsOverlap(player, entrance)
  );

  if (!touchingEntrance) return;

  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.fillRect(170, HEIGHT - 52, 300, 32);

  ctx.fillStyle = "#fff";
  ctx.font = "16px monospace";
  ctx.textAlign = "center";
  ctx.fillText(
    `Press E to enter ${touchingEntrance.label}`,
    WIDTH / 2,
    HEIGHT - 30
  );
}

function render() {
  drawMap();
  drawPlayer();
  drawPrompt();
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

gameLoop();