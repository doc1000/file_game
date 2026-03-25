const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const VIEW_W = canvas.width;
const VIEW_H = canvas.height;

// --- World dimensions in logical city blocks ---
const WORLD_W = 200;
const WORLD_H = 100;

// Zoom levels: pixels per world block
const ZOOM_MIN = 4;
const ZOOM_MAX = 28;
const ZOOM_STEP = 2;

let zoom = 8; // start around neighborhood view

// Player position in world-block units
const player = {
  x: 30,
  y: 25,
  r: 0.45
};

const keys = new Set();
let interactLock = false;
let message = "Explore the city. Overlap a building and press E.";
let messageTimer = 0;

// Neighborhood definitions
const neighborhoods = [
  {
    name: "Work",
    color: "#7a3e3e",
    labelColor: "#ffffff",
    polygon: [
      { x: 10, y: 8 },
      { x: 92, y: 6 },
      { x: 88, y: 38 },
      { x: 54, y: 44 },
      { x: 18, y: 34 }
    ],
    buildings: [
      { name: "Office", x: 24, y: 14, w: 8, h: 5 },
      { name: "Factory", x: 50, y: 18, w: 10, h: 6 },
      { name: "Studio", x: 70, y: 27, w: 6, h: 4 }
    ]
  },
  {
    name: "House",
    color: "#3f6b46",
    labelColor: "#ffffff",
    polygon: [
      { x: 98, y: 10 },
      { x: 182, y: 12 },
      { x: 188, y: 42 },
      { x: 138, y: 50 },
      { x: 102, y: 34 }
    ],
    buildings: [
      { name: "Kitchen", x: 116, y: 16, w: 6, h: 4 },
      { name: "Bedroom", x: 142, y: 22, w: 7, h: 5 },
      { name: "Garage", x: 165, y: 28, w: 8, h: 5 }
    ]
  },
  {
    name: "Vacation",
    color: "#3a5f7d",
    labelColor: "#ffffff",
    polygon: [
      { x: 12, y: 44 },
      { x: 68, y: 42 },
      { x: 80, y: 88 },
      { x: 24, y: 92 },
      { x: 8, y: 66 }
    ],
    buildings: [
      { name: "Beach", x: 22, y: 56, w: 10, h: 5 },
      { name: "Hotel", x: 44, y: 50, w: 8, h: 7 },
      { name: "Cafe", x: 56, y: 72, w: 6, h: 4 }
    ]
  },
  {
    name: "Reading",
    color: "#67527e",
    labelColor: "#ffffff",
    polygon: [
      { x: 90, y: 54 },
      { x: 190, y: 50 },
      { x: 194, y: 92 },
      { x: 124, y: 94 },
      { x: 98, y: 76 }
    ],
    buildings: [
      { name: "Library", x: 112, y: 60, w: 9, h: 6 },
      { name: "Archive", x: 140, y: 68, w: 8, h: 5 },
      { name: "Bookstore", x: 168, y: 58, w: 7, h: 5 }
    ]
  }
];

// Precompute centroids for labels
for (const n of neighborhoods) {
  n.centroid = polygonCentroid(n.polygon);
  for (const b of n.buildings) {
    b.neighborhood = n.name;
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function polygonCentroid(points) {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / points.length, y: y / points.length };
}

function pointInPolygon(x, y, polygon) {
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;

    const intersect =
      ((yi > y) !== (yj > y)) &&
      (x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-9) + xi);

    if (intersect) inside = !inside;
  }

  return inside;
}

function rectCircleOverlap(rect, circle) {
  const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
  const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return (dx * dx + dy * dy) <= (circle.r * circle.r);
}

function worldToScreen(wx, wy, camera) {
  return {
    x: (wx - camera.x) * zoom + VIEW_W / 2,
    y: (wy - camera.y) * zoom + VIEW_H / 2
  };
}

function getCamera() {
  return {
    x: player.x,
    y: player.y
  };
}

function getMoveSpeed() {
  // Faster travel when zoomed out
  if (zoom <= 6) return 0.48;
  if (zoom <= 12) return 0.24;
  return 0.10;
}

function getZoomMode() {
  if (zoom <= 6) return "far";
  if (zoom <= 14) return "mid";
  return "close";
}

function showMessage(text, frames = 180) {
  message = text;
  messageTimer = frames;
}

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);

  const zoomInKeys = ["q", "="];
  const zoomOutKeys = ["a", "-"];

  if (zoomInKeys.includes(key)) {
    zoom = clamp(zoom + ZOOM_STEP, ZOOM_MIN, ZOOM_MAX);
  }

  if (zoomOutKeys.includes(key)) {
    zoom = clamp(zoom - ZOOM_STEP, ZOOM_MIN, ZOOM_MAX);
  }

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "="].includes(key)) {
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.key.toLowerCase());
});

function update() {
  const speed = getMoveSpeed();
  let dx = 0;
  let dy = 0;

  if (keys.has("arrowleft") || keys.has("a") && !keys.has("shift")) dx -= speed;
  if (keys.has("arrowright") || keys.has("d")) dx += speed;
  if (keys.has("arrowup") || keys.has("w")) dy -= speed;
  if (keys.has("arrowdown") || keys.has("s")) dy += speed;

  player.x = clamp(player.x + dx, 0, WORLD_W);
  player.y = clamp(player.y + dy, 0, WORLD_H);

  const building = getOverlappedBuilding();
  const interactPressed = keys.has("e");

  if (building && interactPressed && !interactLock) {
    showMessage(`Entered: ${building.name} (${building.neighborhood})`);
    interactLock = true;
  }

  if (!interactPressed) {
    interactLock = false;
  }

  if (messageTimer > 0) {
    messageTimer--;
  }
}

function getOverlappedBuilding() {
  for (const n of neighborhoods) {
    for (const b of n.buildings) {
      if (rectCircleOverlap(b, player)) return b;
    }
  }
  return null;
}

function drawBackground() {
  ctx.fillStyle = "#161616";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawNeighborhoods(camera) {
  for (const n of neighborhoods) {
    ctx.beginPath();
    const first = worldToScreen(n.polygon[0].x, n.polygon[0].y, camera);
    ctx.moveTo(first.x, first.y);

    for (let i = 1; i < n.polygon.length; i++) {
      const p = worldToScreen(n.polygon[i].x, n.polygon[i].y, camera);
      ctx.lineTo(p.x, p.y);
    }

    ctx.closePath();
    ctx.fillStyle = n.color;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1.0;

    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawNeighborhoodLabels(camera) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const n of neighborhoods) {
    const p = worldToScreen(n.centroid.x, n.centroid.y, camera);
    ctx.fillStyle = n.labelColor;

    const size = getZoomMode() === "far" ? 18 : 22;
    ctx.font = `bold ${size}px monospace`;
    ctx.fillText(n.name, p.x, p.y);
  }
}

function drawBuildings(camera) {
  for (const n of neighborhoods) {
    for (const b of n.buildings) {
      const p = worldToScreen(b.x, b.y, camera);
      const w = b.w * zoom;
      const h = b.h * zoom;

      ctx.fillStyle = "rgba(245, 223, 120, 0.9)";
      ctx.fillRect(p.x, p.y, w, h);

      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x, p.y, w, h);
    }
  }
}

function drawBuildingLabels(camera) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const n of neighborhoods) {
    for (const b of n.buildings) {
      const center = worldToScreen(b.x + b.w / 2, b.y + b.h / 2, camera);

      ctx.fillStyle = "#111";
      ctx.font = `${Math.max(12, Math.floor(zoom * 0.7))}px monospace`;
      ctx.fillText(b.name, center.x, center.y);
    }
  }
}

function drawCloseGrid(camera) {
  if (getZoomMode() !== "close") return;

  // fine block lines
  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 1;

  const visibleWorldW = VIEW_W / zoom;
  const visibleWorldH = VIEW_H / zoom;

  const startX = Math.floor(camera.x - visibleWorldW / 2) - 1;
  const endX = Math.ceil(camera.x + visibleWorldW / 2) + 1;
  const startY = Math.floor(camera.y - visibleWorldH / 2) - 1;
  const endY = Math.ceil(camera.y + visibleWorldH / 2) + 1;

  for (let x = startX; x <= endX; x++) {
    const s1 = worldToScreen(x, startY, camera);
    const s2 = worldToScreen(x, endY, camera);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
  }

  for (let y = startY; y <= endY; y++) {
    const s1 = worldToScreen(startX, y, camera);
    const s2 = worldToScreen(endX, y, camera);
    ctx.beginPath();
    ctx.moveTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.stroke();
  }
}

function drawPlayer(camera) {
  const p = worldToScreen(player.x, player.y, camera);
  const radius = Math.max(4, player.r * zoom);

  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#4db8ff";
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHUD() {
  const overlapped = getOverlappedBuilding();
  const zoomMode = getZoomMode();

  ctx.fillStyle = "rgba(0,0,0,0.7)";
  ctx.fillRect(10, 10, 330, 92);

  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = "16px monospace";
  ctx.fillText(`Zoom: ${zoom} px/block (${zoomMode})`, 20, 20);
  ctx.fillText(`Player: (${player.x.toFixed(1)}, ${player.y.toFixed(1)})`, 20, 42);
  ctx.fillText(`Speed: ${getMoveSpeed().toFixed(2)} blocks/frame`, 20, 64);

  if (overlapped) {
    ctx.fillStyle = "rgba(0,0,0,0.8)";
    ctx.fillRect(10, VIEW_H - 84, 430, 34);
    ctx.fillStyle = "#fff";
    ctx.font = "18px monospace";
    ctx.fillText(`Press E: ${overlapped.name} (${overlapped.neighborhood})`, 20, VIEW_H - 76);
  }

  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.fillRect(10, VIEW_H - 40, VIEW_W - 20, 28);
  ctx.fillStyle = "#f2f2f2";
  ctx.font = "16px monospace";
  ctx.fillText(message, 20, VIEW_H - 34);
}

function render() {
  const camera = getCamera();
  const zoomMode = getZoomMode();

  drawBackground();
  drawNeighborhoods(camera);

  if (zoomMode === "far") {
    drawNeighborhoodLabels(camera);
  }

  if (zoomMode === "mid" || zoomMode === "close") {
    drawBuildings(camera);
    drawNeighborhoodLabels(camera);
    drawBuildingLabels(camera);
  }

  drawCloseGrid(camera);
  drawPlayer(camera);
  drawHUD();
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

showMessage("Use Q/+ and A/- to zoom. Move over a building and press E.");
loop();