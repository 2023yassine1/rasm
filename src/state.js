const makeInitialState = () => ({
  mode: '2d',
  activeTool: 'select',
  view: 'perspective',
  zoom: 1,
  showGrid: true,
  snap: false,
  primaryColor: '#8b5cf6',
  secondaryColor: '#11172a',
  selectedId: null,
  objects: [],
  draft: null,
  animation: {
    currentFrame: 0,
    duration: 120,
    fps: 24,
    playing: false,
    recording: false,
    keyframes: []
  },
  projectName: 'مشروع غير مسمى'
});

let state = makeInitialState();
let past = [];
let future = [];
const subscribers = new Set();

const clone = (value) => JSON.parse(JSON.stringify(value));
const notify = () => subscribers.forEach((listener) => listener(state));

export function getState() { return state; }
export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

export function replaceState(next, { history = false } = {}) {
  if (history) past.push(clone(state));
  state = { ...makeInitialState(), ...clone(next), animation: { ...makeInitialState().animation, ...(next.animation || {}) } };
  future = [];
  notify();
}

export function updateState(patch, { history = false } = {}) {
  if (history) {
    past.push(clone(state));
    if (past.length > 80) past.shift();
    future = [];
  }
  state = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
  notify();
  return state;
}

export function updateSelected(mutator, { history = true } = {}) {
  if (!state.selectedId) return state;
  return updateState((current) => ({
    ...current,
    objects: current.objects.map((object) => object.id === current.selectedId ? mutator(object) : object)
  }), { history });
}

export function addObject(object) {
  const nextObject = {
    id: object.id || `object-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    name: object.name || object.type || 'عنصر',
    type: object.type || 'shape',
    x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1,
    fill: state.primaryColor,
    stroke: '#d9dcf0',
    opacity: 1,
    visible: true,
    ...object
  };
  return updateState((current) => ({ ...current, objects: [...current.objects, nextObject], selectedId: nextObject.id }), { history: true });
}

export function removeSelected() {
  if (!state.selectedId) return;
  updateState((current) => ({
    ...current,
    objects: current.objects.filter((object) => object.id !== current.selectedId),
    selectedId: null
  }), { history: true });
}

export function undo() {
  if (!past.length) return false;
  future.push(clone(state));
  state = past.pop();
  notify();
  return true;
}

export function redo() {
  if (!future.length) return false;
  past.push(clone(state));
  state = future.pop();
  notify();
  return true;
}

export function resetState() {
  past.push(clone(state));
  state = makeInitialState();
  future = [];
  notify();
}

export function serializeState() {
  const clean = clone(state);
  clean.draft = null;
  clean.animation.playing = false;
  clean.animation.recording = false;
  return clean;
}

export function createId(prefix = 'item') { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
