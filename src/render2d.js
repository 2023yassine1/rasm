const TAU = Math.PI * 2;

function cssColor(color, fallback = '#8b5cf6') { return color || fallback; }
function pointToScreen(point, canvas, zoom = 1) {
  return { x: canvas.width / 2 + point.x * zoom, y: canvas.height / 2 - point.y * zoom };
}
function drawGrid(ctx, canvas, zoom) {
  const step = Math.max(16, 32 * zoom);
  ctx.save();
  ctx.strokeStyle = 'rgba(113, 130, 177, 0.12)';
  ctx.lineWidth = 1;
  const offsetX = canvas.width / 2 % step;
  const offsetY = canvas.height / 2 % step;
  for (let x = offsetX; x < canvas.width; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
  for (let x = offsetX - step; x > 0; x -= step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
  for (let y = offsetY; y < canvas.height; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
  for (let y = offsetY - step; y > 0; y -= step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(154, 172, 219, 0.26)';
  for (let x = offsetX; x < canvas.width; x += step) for (let y = offsetY; y < canvas.height; y += step) ctx.fillRect(x - .6, y - .6, 1.2, 1.2);
  ctx.restore();
}
function drawAxes(ctx, canvas) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(239, 71, 111, 0.4)'; ctx.beginPath(); ctx.moveTo(0, canvas.height / 2); ctx.lineTo(canvas.width, canvas.height / 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(66, 230, 164, 0.4)'; ctx.beginPath(); ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height); ctx.stroke();
  ctx.restore();
}
function drawSelection(ctx, bounds, selected) {
  if (!selected || !bounds) return;
  ctx.save();
  ctx.setLineDash([4, 4]); ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1;
  ctx.strokeRect(bounds.x - 5, bounds.y - 5, bounds.w + 10, bounds.h + 10);
  ctx.setLineDash([]); ctx.fillStyle = '#a78bfa';
  [[bounds.x - 7, bounds.y - 7], [bounds.x + bounds.w + 3, bounds.y - 7], [bounds.x - 7, bounds.y + bounds.h + 3], [bounds.x + bounds.w + 3, bounds.y + bounds.h + 3]].forEach(([x, y]) => ctx.fillRect(x, y, 5, 5));
  ctx.restore();
}
function drawObject(ctx, object, canvas, zoom, selected = false) {
  const color = cssColor(object.fill);
  const stroke = cssColor(object.stroke, '#dae0f4');
  const p = pointToScreen(object, canvas, zoom);
  const scale = (object.scale || 1) * zoom;
  let bounds = { x: p.x, y: p.y, w: 0, h: 0 };
  ctx.save();
  ctx.globalAlpha = object.opacity ?? 1;
  ctx.lineWidth = Math.max(1.2, 1.7 * zoom);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (object.type === 'path') {
    const points = object.points || [];
    if (points.length > 1) {
      ctx.beginPath(); points.forEach((point, index) => { const s = pointToScreen(point, canvas, zoom); index ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y); });
      ctx.strokeStyle = color; ctx.stroke();
      const xs = points.map((point) => pointToScreen(point, canvas, zoom).x), ys = points.map((point) => pointToScreen(point, canvas, zoom).y);
      bounds = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    }
  } else if (object.type === 'line' || object.type === 'measure') {
    const end = pointToScreen({ x: object.x2 ?? object.x + 80, y: object.y2 ?? object.y + 30 }, canvas, zoom);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(end.x, end.y); ctx.strokeStyle = color; ctx.stroke();
    if (object.type === 'measure') { const mid = { x: (p.x + end.x) / 2, y: (p.y + end.y) / 2 }; ctx.fillStyle = '#f7c66d'; ctx.font = '10px IBM Plex Mono, monospace'; ctx.fillText(`${Math.round(Math.hypot(end.x - p.x, end.y - p.y) / zoom)} px`, mid.x + 6, mid.y - 6); }
    bounds = { x: Math.min(p.x, end.x), y: Math.min(p.y, end.y), w: Math.abs(end.x - p.x), h: Math.abs(end.y - p.y) };
  } else if (object.type === 'rectangle') {
    const w = (object.w || 120) * scale, h = (object.h || 80) * scale;
    ctx.fillStyle = color + (color.length === 7 ? '35' : ''); ctx.strokeStyle = stroke; ctx.fillRect(p.x, p.y - h, w, h); ctx.strokeRect(p.x, p.y - h, w, h); bounds = { x: p.x, y: p.y - h, w, h };
  } else if (object.type === 'circle') {
    const radius = (object.radius || 45) * scale; ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, TAU); ctx.fillStyle = color + (color.length === 7 ? '35' : ''); ctx.strokeStyle = stroke; ctx.fill(); ctx.stroke(); bounds = { x: p.x - radius, y: p.y - radius, w: radius * 2, h: radius * 2 };
  } else if (object.type === 'text') {
    ctx.fillStyle = color; ctx.font = `${Math.max(12, 18 * scale)}px IBM Plex Sans Arabic, sans-serif`; ctx.fillText(object.text || 'نص جديد', p.x, p.y); bounds = { x: p.x, y: p.y - 19 * scale, w: ctx.measureText(object.text || 'نص جديد').width, h: 24 * scale };
  } else if (object.type === 'cube') {
    const size = 60 * scale, dx = size * .56, dy = size * .32;
    ctx.fillStyle = color + '31'; ctx.strokeStyle = stroke;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - size); ctx.lineTo(p.x + size, p.y - size + dy); ctx.lineTo(p.x + size, p.y + dy); ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color + '20'; ctx.beginPath(); ctx.moveTo(p.x, p.y - size); ctx.lineTo(p.x - dx, p.y - size + dy); ctx.lineTo(p.x - dx, p.y + dy); ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x, p.y - size); ctx.lineTo(p.x, p.y); ctx.stroke(); bounds = { x: p.x - dx, y: p.y - size, w: size + dx, h: size + dy };
  } else if (object.type === 'sphere') {
    const radius = 42 * scale; const gradient = ctx.createRadialGradient(p.x - radius * .35, p.y - radius * .35, 2, p.x, p.y, radius); gradient.addColorStop(0, '#f4efff'); gradient.addColorStop(.18, color); gradient.addColorStop(1, '#252044'); ctx.fillStyle = gradient; ctx.strokeStyle = stroke; ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, TAU); ctx.fill(); ctx.stroke(); bounds = { x: p.x - radius, y: p.y - radius, w: radius * 2, h: radius * 2 };
  }
  ctx.restore();
  if (selected) drawSelection(ctx, bounds, true);
  return bounds;
}

export function render2D(canvas, state) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = state.secondaryColor || '#11172a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (state.showGrid) drawGrid(ctx, canvas, state.zoom || 1);
  drawAxes(ctx, canvas);
  const objects = state.objects || [];
  objects.filter((object) => object.visible !== false).forEach((object) => drawObject(ctx, object, canvas, state.zoom || 1, object.id === state.selectedId));
  if (state.draft) drawObject(ctx, state.draft, canvas, state.zoom || 1, false);
}

export function resizeCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(rect.width * ratio)); const height = Math.max(1, Math.floor(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
}

export function screenToWorld(event, canvas, zoom = 1) {
  const rect = canvas.getBoundingClientRect();
  const ratioX = canvas.width / rect.width; const ratioY = canvas.height / rect.height;
  return { x: ((event.clientX - rect.left) * ratioX - canvas.width / 2) / zoom, y: -(((event.clientY - rect.top) * ratioY - canvas.height / 2) / zoom) };
}

export function hitTest(world, objects, zoom = 1) {
  for (let index = objects.length - 1; index >= 0; index -= 1) {
    const object = objects[index];
    const radius = 65 / zoom;
    if (Math.hypot(world.x - object.x, world.y - object.y) < radius * (object.scale || 1)) return object.id;
  }
  return null;
}
