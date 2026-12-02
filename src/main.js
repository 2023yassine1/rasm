import { addObject, createId, getState, removeSelected, replaceState, resetState, subscribe, undo, updateSelected, updateState, redo, serializeState } from './state.js';
import { render2D, resizeCanvas, screenToWorld, hitTest } from './render2d.js';
import { render3D } from './render3d.js';
import { captureFrame, getAnimatedObjects, serializeMotion, upsertKeyframe } from './animation.js';
import { TOOL_CATEGORIES, loadToolCategory, preloadToolCategories } from './tool-loader.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const canvas = $('#sceneCanvas');
const viewport = $('#viewport');
let interaction = null;
let animationClock = 0;
let lastAnimationTime = 0;
let loadedTools = [];
let loadedCategory = '';

function toast(message, tone = '') {
  const item = document.createElement('div');
  item.className = `toast ${tone}`;
  item.textContent = message;
  $('#toastStack').appendChild(item);
  window.setTimeout(() => item.remove(), 2800);
}

function downloadText(filename, content, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 600);
}

function downloadCanvasPng() {
  const link = document.createElement('a');
  link.download = `${getState().projectName || 'formlab'}-scene.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  toast('تم تنزيل المشهد بصيغة PNG', 'success');
}

function hexToRgb(hex) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const number = parseInt(full, 16);
  return `${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}`;
}

function renderSvg(state) {
  const width = 1200; const height = 720;
  const color = state.secondaryColor || '#11172a';
  const shapes = (state.objects || []).map((object) => {
    const x = 600 + (object.x || 0); const y = 360 - (object.y || 0); const fill = object.fill || state.primaryColor;
    if (object.type === 'rectangle') return `<rect x="${x}" y="${y - (object.h || 80)}" width="${object.w || 120}" height="${object.h || 80}" fill="${fill}" fill-opacity=".22" stroke="${object.stroke || '#d9dcf0'}"/>`;
    if (object.type === 'circle' || object.type === 'sphere') return `<circle cx="${x}" cy="${y}" r="${object.radius || 42}" fill="${fill}" fill-opacity=".32" stroke="${object.stroke || '#d9dcf0'}"/>`;
    if (object.type === 'line' || object.type === 'measure') return `<line x1="${x}" y1="${y}" x2="${600 + (object.x2 ?? (object.x || 0) + 80)}" y2="${360 - (object.y2 ?? (object.y || 0) + 30)}" stroke="${fill}" stroke-width="2"/>`;
    if (object.type === 'path') return `<polyline points="${(object.points || []).map((point) => `${600 + point.x},${360 - point.y}`).join(' ')}" fill="none" stroke="${fill}" stroke-width="3"/>`;
    if (object.type === 'text') return `<text x="${x}" y="${y}" fill="${fill}" font-family="sans-serif" font-size="22">${String(object.text || 'نص جديد').replace(/[<&>]/g, '')}</text>`;
    return `<rect x="${x - 38}" y="${y - 58}" width="76" height="58" rx="8" fill="${fill}" fill-opacity=".25" stroke="${object.stroke || '#d9dcf0'}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${color}"/>${shapes}</svg>`;
}

function setTool(tool) {
  updateState({ activeTool: tool });
  $$('.rail-tool[data-tool]').forEach((button) => button.classList.toggle('active', button.dataset.tool === tool));
  const toolLabel = { select: 'تحديد', brush: 'فرشاة', line: 'خط', rectangle: 'مستطيل', circle: 'دائرة', text: 'نص', measure: 'قياس', cube: 'مكعب', sphere: 'كرة', move: 'تحريك', rotate: 'تدوير', scale: 'تحجيم' }[tool] || tool;
  toast(`الأداة النشطة: ${toolLabel}`);
}

function snapPoint(point, state) {
  if (!state.snap) return point;
  const grid = 16;
  return { x: Math.round(point.x / grid) * grid, y: Math.round(point.y / grid) * grid };
}

function beginInteraction(event) {
  event.preventDefault();
  if (event.button !== 0) return;
  canvas.setPointerCapture?.(event.pointerId);
  const state = getState();
  const point = snapPoint(screenToWorld(event, canvas, state.zoom), state);
  const tool = state.activeTool;
  if (tool === 'select') {
    updateState({ selectedId: hitTest(point, state.objects, state.zoom) });
    return;
  }
  if (tool === 'cube' || tool === 'sphere') {
    addObject({ id: createId(tool), name: tool === 'cube' ? 'مكعب أولي' : 'كرة أولية', type: tool, x: point.x, y: point.y, z: 0 });
    return;
  }
  if (tool === 'text') {
    const text = window.prompt('اكتب النص الذي تريد إضافته إلى المشهد:', 'فكرة جديدة');
    if (text) addObject({ id: createId('text'), name: 'نص', type: 'text', x: point.x, y: point.y, text });
    return;
  }
  if (tool === 'move' || tool === 'rotate' || tool === 'scale') {
    const selected = state.objects.find((object) => object.id === state.selectedId);
    if (selected) interaction = { type: tool, start: point, original: { x: selected.x, y: selected.y, rx: selected.rx, ry: selected.ry, rz: selected.rz, scale: selected.scale } };
    return;
  }
  if (['brush', 'line', 'rectangle', 'circle', 'measure'].includes(tool)) {
    interaction = { type: tool, start: point, current: point, points: [point] };
    updateState({ draft: { id: 'draft', type: tool === 'brush' ? 'path' : tool, x: point.x, y: point.y, x2: point.x, y2: point.y, points: [point], fill: state.primaryColor, stroke: state.primaryColor, w: 0, h: 0, radius: 0 } });
  }
}

function updateInteraction(event) {
  if (!interaction) return;
  event.preventDefault();
  const state = getState();
  const point = snapPoint(screenToWorld(event, canvas, state.zoom), state);
  interaction.current = point;
  if (['move', 'rotate', 'scale'].includes(interaction.type)) {
    const deltaX = point.x - interaction.start.x; const deltaY = point.y - interaction.start.y;
    updateSelected((object) => {
      if (interaction.type === 'move') return event.shiftKey ? { ...object, z: interaction.original.z + deltaY * .5 } : { ...object, x: interaction.original.x + deltaX, y: interaction.original.y + deltaY };
      if (interaction.type === 'rotate') return { ...object, rz: interaction.original.rz + deltaX * .5, rx: interaction.original.rx + deltaY * .5 };
      return { ...object, scale: Math.max(.1, interaction.original.scale + deltaY * -.01) };
    }, { history: false });
    if (getState().animation.recording) saveKeyframe(false);
    return;
  }
  if (interaction.type === 'brush') interaction.points.push(point);
  const start = interaction.start;
  let draft;
  if (interaction.type === 'brush') draft = { id: 'draft', type: 'path', points: interaction.points, fill: state.primaryColor, stroke: state.primaryColor };
  if (interaction.type === 'line' || interaction.type === 'measure') draft = { id: 'draft', type: interaction.type, x: start.x, y: start.y, x2: point.x, y2: point.y, fill: state.primaryColor, stroke: state.primaryColor };
  if (interaction.type === 'rectangle') draft = { id: 'draft', type: 'rectangle', x: Math.min(start.x, point.x), y: Math.max(start.y, point.y), w: Math.abs(point.x - start.x), h: Math.abs(point.y - start.y), fill: state.primaryColor, stroke: '#d9dcf0' };
  if (interaction.type === 'circle') draft = { id: 'draft', type: 'circle', x: start.x, y: start.y, radius: Math.hypot(point.x - start.x, point.y - start.y), fill: state.primaryColor, stroke: '#d9dcf0' };
  updateState({ draft });
  $('#cursorReadout').textContent = `X ${point.x.toFixed(1)} · Y ${point.y.toFixed(1)} · Z 0.0`;
}

function finishInteraction(event) {
  if (!interaction) return;
  event?.preventDefault();
  const state = getState();
  if (['move', 'rotate', 'scale'].includes(interaction.type)) {
    updateState((current) => ({ ...current, objects: current.objects }), { history: true });
    canvas.releasePointerCapture?.(event?.pointerId); interaction = null; return;
  }
  const draft = state.draft;
  if (draft && ((draft.type === 'path' && draft.points?.length > 1) || draft.type === 'line' || draft.type === 'measure' || (draft.type === 'rectangle' && draft.w > 3 && draft.h > 3) || (draft.type === 'circle' && draft.radius > 3))) {
    const names = { path: 'مسار حر', line: 'خط', measure: 'قياس', rectangle: 'مستطيل', circle: 'دائرة' };
    addObject({ ...draft, id: createId(draft.type), name: names[draft.type] || draft.type });
  }
  updateState({ draft: null });
  canvas.releasePointerCapture?.(event?.pointerId); interaction = null;
}

function addStarterScene() {
  addObject({ id: createId('cube'), name: 'مكعب المحور', type: 'cube', x: -70, y: 60, z: 0, fill: '#8b5cf6' });
  addObject({ id: createId('sphere'), name: 'كرة الطاقة', type: 'sphere', x: 90, y: -45, z: 20, fill: '#22d3ee' });
  addObject({ id: createId('circle'), name: 'مدار', type: 'circle', x: 0, y: 150, radius: 54, fill: '#f59e0b', stroke: '#f5cf84' });
  toast('أضيفت مجموعة بداية إلى المشهد', 'success');
}

function updateObjectProperty(prop, value) {
  const number = Number(value);
  updateSelected((object) => ({ ...object, [prop]: Number.isFinite(number) ? number : object[prop] }));
  if (getState().animation.recording) saveKeyframe(false);
}

function saveKeyframe(withHistory = true) {
  const current = getState();
  const keyframes = upsertKeyframe(current);
  updateState((state) => ({ ...state, animation: { ...state.animation, keyframes } }), { history: withHistory });
  toast(`تم حفظ الإطار ${current.animation.currentFrame}`, 'success');
}

function renderLayers(state) {
  const list = $('#layerList');
  if (!state.objects.length) { list.innerHTML = '<div class="catalog-empty">لا توجد عناصر بعد.</div>'; return; }
  list.innerHTML = state.objects.slice().reverse().map((object) => `<button class="layer-item ${object.id === state.selectedId ? 'active' : ''}" data-layer-id="${object.id}"><span class="layer-shape">${object.type === 'circle' || object.type === 'sphere' ? '○' : object.type === 'text' ? 'T' : object.type === 'path' ? '∿' : '◇'}</span><span>${object.name}</span><small>${object.type}</small></button>`).join('');
  $$('#layerList [data-layer-id]').forEach((button) => button.addEventListener('click', () => updateState({ selectedId: button.dataset.layerId })));
}

function renderProperties(state) {
  const selected = state.objects.find((object) => object.id === state.selectedId);
  const summary = $('#objectSummary');
  summary.innerHTML = selected ? `<div class="object-thumbnail"><span>${selected.type === 'text' ? 'T' : selected.type === 'circle' || selected.type === 'sphere' ? '○' : '◇'}</span></div><div><strong>${selected.name}</strong><small>${selected.type} · ${selected.id.slice(-5)}</small></div><span class="visibility-toggle on">●</span>` : '<div class="object-thumbnail"><span>∅</span></div><div><strong>لا يوجد تحديد</strong><small>اختر عنصرًا من المشهد</small></div><span class="visibility-toggle on">●</span>';
  $$('[data-prop]').forEach((input) => { input.value = selected?.[input.dataset.prop] ?? (input.dataset.prop === 'scale' ? 1 : 0); input.disabled = !selected; });
  $('#primaryColor').value = state.primaryColor; $('#secondaryColor').value = state.secondaryColor; $('#primaryColorHex').textContent = state.primaryColor.toUpperCase(); $('#secondaryColorHex').textContent = state.secondaryColor.toUpperCase();
  $('#sceneStats').textContent = `${state.objects.length} عناصر · ${state.animation.keyframes.length} إطار`;
  $('#currentFrameLabel').textContent = state.animation.currentFrame; $('#durationLabel').textContent = state.animation.duration; $('#timelineRange').value = state.animation.currentFrame; $('#playhead').style.left = `${(state.animation.currentFrame / state.animation.duration) * 100}%`;
  $('#emptyState').hidden = state.objects.length > 0 || Boolean(state.draft);
  renderLayers(state); renderKeyframes(state);
}

function renderKeyframes(state) {
  const track = $('#keyframeTrack');
  track.innerHTML = (state.animation.keyframes || []).map((keyframe) => `<button class="key-dot" title="إطار ${keyframe.frame}" style="left:${(keyframe.frame / state.animation.duration) * 100}%" data-frame="${keyframe.frame}"></button>`).join('');
  $$('#keyframeTrack [data-frame]').forEach((button) => button.addEventListener('click', () => updateState({ animation: { ...getState().animation, currentFrame: Number(button.dataset.frame) } })));
}

function renderCanvas(state) {
  resizeCanvas(canvas);
  const drawState = { ...state, objects: getAnimatedObjects(state) };
  if (state.mode === '3d') render3D(canvas, drawState); else render2D(canvas, drawState);
  $('#workspaceModeLabel').textContent = state.mode === '3d' ? 'مسودة 3D' : 'مسودة 2D';
  $('#axisReadout').textContent = state.mode === '3d' ? 'XYZ' : 'XY';
  $('#zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
}

function render(state) {
  renderCanvas(state); renderProperties(state);
  $$('.mode-tab').forEach((button) => { const active = button.dataset.mode === state.mode; button.classList.toggle('active', active); button.setAttribute('aria-selected', active); });
  $('#saveStatus').textContent = state.projectName === 'مشروع غير مسمى' ? 'محلي' : 'محفوظ محليًا';
  $('#projectName').textContent = state.projectName;
  $('#gridToggle .mini-dot').classList.toggle('active', state.showGrid); $('#snapToggle .mini-dot').classList.toggle('active', state.snap);
  $('#recordBtn').classList.toggle('active', state.animation.recording); $('#recordBtn').innerHTML = `<span></span> ${state.animation.recording ? 'إيقاف التسجيل' : 'تسجيل'}`;
  $('#playBtn').textContent = state.animation.playing ? 'Ⅱ' : '▶';
}

function renderCategories() {
  $('#categoryPills').innerHTML = TOOL_CATEGORIES.map((category, index) => `<button class="category-pill ${index === 0 ? 'active' : ''}" data-category="${category.id}">${category.icon} ${category.label}</button>`).join('');
  $$('#categoryPills [data-category]').forEach((button) => button.addEventListener('click', () => openCategory(button.dataset.category)));
}

async function openCategory(category) {
  $$('#categoryPills [data-category]').forEach((button) => button.classList.toggle('active', button.dataset.category === category));
  $('#toolGrid').innerHTML = '<div class="catalog-empty">جارٍ تحميل الفئة عند الطلب...</div>';
  try {
    loadedCategory = category; loadedTools = await loadToolCategory(category); renderToolGrid();
    toast(`تم تحميل فئة ${TOOL_CATEGORIES.find((item) => item.id === category)?.label || category}`, 'success');
  } catch (error) { $('#toolGrid').innerHTML = '<div class="catalog-empty">تعذر تحميل الفئة.</div>'; toast('تعذر تحميل الأدوات', 'warn'); }
}

function renderToolGrid() {
  const query = $('#toolSearch').value.trim().toLowerCase();
  const filtered = loadedTools.filter((tool) => `${tool.name} ${tool.description}`.toLowerCase().includes(query));
  $('#toolGrid').innerHTML = filtered.slice(0, 120).map((tool) => `<button class="tool-card" data-tool-id="${tool.id}" data-linked="${tool.linked}"><span class="tool-card-icon">${tool.icon}</span><strong>${tool.name}</strong><small>${tool.description}</small><span class="tool-flag">${tool.linked ? 'متصل بالمحرر' : 'وحدة مستقلة'}</span></button>`).join('') || '<div class="catalog-empty">لا توجد نتائج مطابقة.</div>';
  $$('#toolGrid [data-tool-id]').forEach((button) => button.addEventListener('click', () => {
    const tool = loadedTools.find((item) => item.id === button.dataset.toolId);
    if (tool?.linked && ['cube', 'sphere', 'line', 'rectangle', 'circle', 'text', 'measure', 'brush'].includes(tool.id)) { setTool(tool.id); $('#propertiesPanel').classList.remove('hidden'); $('#toolsPanel').classList.add('hidden'); $$('.panel-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.rightTab === 'properties')); }
    else toast('هذه الوحدة جاهزة في الكتالوج ويمكن ربطها بمحرّك متخصص لاحقًا.');
  }));
}

function setRightTab(tab) {
  $$('.panel-tab').forEach((button) => button.classList.toggle('active', button.dataset.rightTab === tab));
  $('#propertiesPanel').classList.toggle('hidden', tab !== 'properties'); $('#toolsPanel').classList.toggle('hidden', tab !== 'tools'); $('#colorsPanel').classList.toggle('hidden', tab !== 'colors');
  if (tab === 'tools' && !loadedCategory) openCategory('drawing');
}

function animate(time) {
  const state = getState();
  if (state.animation.playing && time - lastAnimationTime > 1000 / state.animation.fps) {
    const current = state.animation.currentFrame >= state.animation.duration ? 0 : state.animation.currentFrame + 1;
    updateState({ animation: { ...state.animation, currentFrame: current } });
    lastAnimationTime = time;
  }
  window.requestAnimationFrame(animate);
}

function bindEvents() {
  canvas.addEventListener('pointerdown', beginInteraction, { passive: false }); canvas.addEventListener('pointermove', updateInteraction, { passive: false }); window.addEventListener('pointerup', finishInteraction, { passive: false });
  viewport.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });
  window.addEventListener('resize', () => render(getState()));
  $$('.rail-tool[data-tool]').forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));
  $$('.mode-tab').forEach((button) => button.addEventListener('click', () => updateState({ mode: button.dataset.mode })));
  $$('.view-chip').forEach((button) => button.addEventListener('click', () => { updateState({ view: button.dataset.view }); $$('.view-chip').forEach((chip) => chip.classList.toggle('active', chip === button)); }));
  $$('.panel-tab').forEach((button) => button.addEventListener('click', () => setRightTab(button.dataset.rightTab)));
  $$('[data-prop]').forEach((input) => input.addEventListener('change', () => updateObjectProperty(input.dataset.prop, input.value)));
  $('#primaryColor').addEventListener('input', (event) => { updateState({ primaryColor: event.target.value }); if (getState().selectedId) updateSelected((object) => ({ ...object, fill: event.target.value }), { history: false }); });
  $('#secondaryColor').addEventListener('input', (event) => updateState({ secondaryColor: event.target.value }));
  $('#swatchRow').addEventListener('click', (event) => { const button = event.target.closest('[data-color]'); if (button) { updateState({ primaryColor: button.dataset.color }); if (getState().selectedId) updateSelected((object) => ({ ...object, fill: button.dataset.color }), { history: false }); } });
  $('#labColor').addEventListener('input', (event) => { const color = event.target.value; $('#colorPreview').style.background = `linear-gradient(145deg, ${color}, #241b4f)`; $('#labHex').textContent = color.toUpperCase(); $('#labRgb').textContent = hexToRgb(color); updateState({ primaryColor: color }); });
  $('#gridToggle').addEventListener('click', () => updateState({ showGrid: !getState().showGrid })); $('#snapToggle').addEventListener('click', () => updateState({ snap: !getState().snap }));
  $('#zoomInBtn').addEventListener('click', () => updateState({ zoom: Math.min(2.4, getState().zoom + .1) })); $('#zoomOutBtn').addEventListener('click', () => updateState({ zoom: Math.max(.45, getState().zoom - .1) }));
  $('#focusBtn').addEventListener('click', () => updateState({ zoom: 1 })); $('#centerSceneBtn').addEventListener('click', () => updateState({ zoom: 1 }));
  $('#emptyStartBtn').addEventListener('click', addStarterScene); $('#addPrimitiveBtn').addEventListener('click', addStarterScene); $('#clearSceneBtn').addEventListener('click', () => { if (getState().objects.length) { updateState({ objects: [], selectedId: null, animation: { ...getState().animation, keyframes: [] } }, { history: true }); toast('تم مسح المشهد'); } });
  $('#undoBtn').addEventListener('click', () => undo() && toast('تم التراجع')); $('#redoBtn').addEventListener('click', () => redo() && toast('تمت الإعادة'));
  $('#newProjectBtn').addEventListener('click', () => { resetState(); toast('تم إنشاء مشروع جديد', 'success'); });
  $('#saveProjectBtn').addEventListener('click', () => { const clean = serializeState(); downloadText(`${clean.projectName || 'formlab-project'}.json`, JSON.stringify({ app: 'FormLab', version: 1, state: clean }, null, 2)); updateState({ projectName: clean.projectName === 'مشروع غير مسمى' ? 'مشروع FormLab' : clean.projectName }); toast('تم تنزيل ملف المشروع', 'success'); });
  $('#exportPngBtn').addEventListener('click', downloadCanvasPng);
  $('#exportSvgBtn').addEventListener('click', () => { downloadText(`${getState().projectName || 'formlab'}-scene.svg`, renderSvg(getState()), 'image/svg+xml'); toast('تم تنزيل المشهد بصيغة SVG', 'success'); });
  $('#exportMotionBtn').addEventListener('click', () => { downloadText(`${getState().projectName || 'formlab'}-motion.json`, serializeMotion(getState())); toast('تم تنزيل الحركة بصيغة JSON', 'success'); });
  $('#projectFileInput').addEventListener('change', (event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { try { const payload = JSON.parse(reader.result); replaceState(payload.state || payload); toast('تم فتح المشروع', 'success'); } catch { toast('ملف المشروع غير صالح', 'warn'); } }; reader.readAsText(file); });
  $('#moreActionsBtn').addEventListener('click', () => $('#projectFileInput').click());
  $('#timelineRange').addEventListener('input', (event) => updateState({ animation: { ...getState().animation, currentFrame: Number(event.target.value) } }));
  $('#playBtn').addEventListener('click', () => updateState({ animation: { ...getState().animation, playing: !getState().animation.playing } }));
  $('#goStartBtn').addEventListener('click', () => updateState({ animation: { ...getState().animation, currentFrame: 0, playing: false } })); $('#goEndBtn').addEventListener('click', () => updateState({ animation: { ...getState().animation, currentFrame: getState().animation.duration, playing: false } }));
  $('#recordBtn').addEventListener('click', () => updateState({ animation: { ...getState().animation, recording: !getState().animation.recording } })); $('#keyframeBtn').addEventListener('click', () => saveKeyframe(true));
  $('#collapseTimelineBtn').addEventListener('click', () => $('.timeline').classList.toggle('collapsed')); $('#dismissHint').addEventListener('click', (event) => event.currentTarget.closest('.hint-card').remove());
  $('#toolSearch').addEventListener('input', renderToolGrid); $('#openShortcutsBtn').addEventListener('click', () => toast('الاختصارات: V تحديد · B فرشاة · L خط · R مستطيل · C دائرة · T نص · Delete حذف'));
  $('#clearSceneBtn').addEventListener('dblclick', () => resetState());
  document.addEventListener('keydown', (event) => {
    if (event.target.matches('input, textarea')) return;
    const key = event.key.toLowerCase();
    const map = { v: 'select', b: 'brush', l: 'line', r: 'rectangle', c: 'circle', t: 'text', m: 'measure', w: 'move', e: 'rotate' };
    if (map[key]) { event.preventDefault(); setTool(map[key]); }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeSelected(); }
    if ((event.ctrlKey || event.metaKey) && key === 'z') { event.preventDefault(); undo(); }
    if ((event.ctrlKey || event.metaKey) && key === 'y') { event.preventDefault(); redo(); }
    if (event.key === ' ') { event.preventDefault(); updateState({ animation: { ...getState().animation, playing: !getState().animation.playing } }); }
  });
}

renderCategories(); bindEvents(); subscribe(render); render(getState());
openCategory('drawing');
const startPreload = () => preloadToolCategories();
if ('requestIdleCallback' in window) window.requestIdleCallback(startPreload, { timeout: 1200 }); else window.setTimeout(startPreload, 300);
window.requestAnimationFrame(animate);
