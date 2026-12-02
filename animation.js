export function captureFrame(state) {
  return {
    frame: state.animation.currentFrame,
    objects: (state.objects || []).map((object) => ({ id: object.id, x: object.x || 0, y: object.y || 0, z: object.z || 0, rx: object.rx || 0, ry: object.ry || 0, rz: object.rz || 0, scale: object.scale || 1 }))
  };
}

export function upsertKeyframe(state) {
  const next = captureFrame(state);
  const keyframes = [...(state.animation.keyframes || [])].filter((keyframe) => keyframe.frame !== next.frame);
  keyframes.push(next);
  keyframes.sort((a, b) => a.frame - b.frame);
  return keyframes;
}

function mix(a, b, ratio) { return a + (b - a) * ratio; }
function mixObject(a, b, ratio) { return { ...a, x: mix(a.x, b.x, ratio), y: mix(a.y, b.y, ratio), z: mix(a.z, b.z, ratio), rx: mix(a.rx, b.rx, ratio), ry: mix(a.ry, b.ry, ratio), rz: mix(a.rz, b.rz, ratio), scale: mix(a.scale, b.scale, ratio) }; }

export function getAnimatedObjects(state) {
  const frames = state.animation.keyframes || [];
  if (!frames.length) return state.objects;
  const current = state.animation.currentFrame;
  const before = [...frames].reverse().find((keyframe) => keyframe.frame <= current);
  const after = frames.find((keyframe) => keyframe.frame >= current);
  if (!before || !after || before.frame === after.frame) {
    const sample = before || after; const byId = new Map(sample.objects.map((object) => [object.id, object]));
    return state.objects.map((object) => byId.has(object.id) ? { ...object, ...byId.get(object.id) } : object);
  }
  const ratio = (current - before.frame) / (after.frame - before.frame);
  const start = new Map(before.objects.map((object) => [object.id, object])); const end = new Map(after.objects.map((object) => [object.id, object]));
  return state.objects.map((object) => start.has(object.id) && end.has(object.id) ? { ...object, ...mixObject(start.get(object.id), end.get(object.id), ratio) } : object);
}

export function serializeMotion(state) {
  return JSON.stringify({ app: 'FormLab', type: 'motion', fps: state.animation.fps, duration: state.animation.duration, keyframes: state.animation.keyframes }, null, 2);
}
