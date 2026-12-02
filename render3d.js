function project(point, canvas, zoom, view = 'perspective') {
  const z = point.z || 0;
  let x = point.x || 0; let y = point.y || 0;
  if (view === 'front') return { x: canvas.width / 2 + x * zoom, y: canvas.height / 2 - y * zoom, depth: z };
  if (view === 'top') return { x: canvas.width / 2 + x * zoom, y: canvas.height / 2 - z * zoom, depth: y };
  if (view === 'side') return { x: canvas.width / 2 + z * zoom, y: canvas.height / 2 - y * zoom, depth: x };
  return { x: canvas.width / 2 + (x - z) * .78 * zoom, y: canvas.height / 2 - (y + (x + z) * .36) * zoom, depth: y };
}
function drawPerspectiveGrid(ctx, canvas, zoom, view) {
  const horizon = canvas.height * .57;
  ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(105, 124, 174, .12)';
  for (let i = -12; i <= 12; i += 1) {
    const start = project({ x: i * 38, y: 0, z: -520 }, canvas, zoom, view); const end = project({ x: i * 38, y: 0, z: 520 }, canvas, zoom, view);
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
  }
  for (let i = -8; i <= 8; i += 1) {
    const y = i * 42; const start = project({ x: -520, y, z: 0 }, canvas, zoom, view); const end = project({ x: 520, y, z: 0 }, canvas, zoom, view);
    ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(34,211,238,.35)'; const xAxisStart = project({ x: -500, y: 0, z: 0 }, canvas, zoom, view); const xAxisEnd = project({ x: 500, y: 0, z: 0 }, canvas, zoom, view); ctx.beginPath(); ctx.moveTo(xAxisStart.x, xAxisStart.y); ctx.lineTo(xAxisEnd.x, xAxisEnd.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(66,230,164,.35)'; const yAxisStart = project({ x: 0, y: -320, z: 0 }, canvas, zoom, view); const yAxisEnd = project({ x: 0, y: 320, z: 0 }, canvas, zoom, view); ctx.beginPath(); ctx.moveTo(yAxisStart.x, yAxisStart.y); ctx.lineTo(yAxisEnd.x, yAxisEnd.y); ctx.stroke();
  ctx.restore();
}
function drawCube(ctx, object, canvas, zoom, view, selected) {
  const size = 52 * (object.scale || 1); const { x, y } = project(object, canvas, zoom, view); const depth = size * .56; const lift = size * .36;
  const vertices = [
    { x, y: y - size }, { x: x + size, y: y - size + lift }, { x: x + size, y: y + lift }, { x, y },
    { x: x - depth, y: y - size + lift }, { x: x - depth, y: y + lift }
  ];
  ctx.save(); ctx.lineWidth = selected ? 2 : 1.3; ctx.strokeStyle = selected ? '#c8b5ff' : '#d9dcf0';
  const faces = [[0, 1, 2, 3], [0, 4, 5, 3], [0, 1, 4]]; const fills = ['rgba(139,92,246,.35)', 'rgba(34,211,238,.15)', 'rgba(245,158,11,.18)'];
  faces.forEach((face, index) => { ctx.beginPath(); face.forEach((idx, pointIndex) => pointIndex ? ctx.lineTo(vertices[idx].x, vertices[idx].y) : ctx.moveTo(vertices[idx].x, vertices[idx].y)); ctx.closePath(); ctx.fillStyle = fills[index]; ctx.fill(); ctx.stroke(); });
  ctx.restore();
}
function drawSphere(ctx, object, canvas, zoom, view, selected) {
  const radius = 42 * (object.scale || 1); const { x, y } = project(object, canvas, zoom, view); const gradient = ctx.createRadialGradient(x - radius * .35, y - radius * .4, 2, x, y, radius); gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.17, object.fill || '#8b5cf6'); gradient.addColorStop(1, '#1a1732'); ctx.save(); ctx.fillStyle = gradient; ctx.strokeStyle = selected ? '#c8b5ff' : '#d9dcf0'; ctx.lineWidth = selected ? 2 : 1.2; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
}
function drawSelection(ctx, object, canvas, zoom, view) { const { x, y } = project(object, canvas, zoom, view); ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#a78bfa'; ctx.strokeRect(x - 63 * (object.scale || 1), y - 70 * (object.scale || 1), 126 * (object.scale || 1), 106 * (object.scale || 1)); ctx.setLineDash([]); ctx.fillStyle = '#a78bfa'; ctx.fillRect(x - 4, y - 74, 8, 8); ctx.restore(); }
function drawLabel(ctx, text, x, y, color) { ctx.fillStyle = color; ctx.font = '10px IBM Plex Mono, monospace'; ctx.fillText(text, x, y); }

export function render3D(canvas, state) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = state.secondaryColor || '#11172a'; ctx.fillRect(0, 0, canvas.width, canvas.height); drawPerspectiveGrid(ctx, canvas, state.zoom || .9, state.view);
  const objects = (state.objects || []).filter((object) => object.visible !== false).slice().sort((a, b) => (a.y || 0) - (b.y || 0));
  objects.forEach((object) => { if (object.type === 'sphere') drawSphere(ctx, object, canvas, state.zoom || .9, state.view, object.id === state.selectedId); else drawCube(ctx, object, canvas, state.zoom || .9, state.view, object.id === state.selectedId); if (object.id === state.selectedId) drawSelection(ctx, object, canvas, state.zoom || .9, state.view); });
  drawLabel(ctx, 'X', canvas.width - 36, canvas.height / 2 - 7, '#22d3ee'); drawLabel(ctx, 'Y', canvas.width / 2 + 8, 20, '#42e6a4'); drawLabel(ctx, 'Z', canvas.width / 2 - 50, canvas.height / 2 + 27, '#f59e0b');
}
