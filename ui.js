export function setupJoystick(onMove) {
  const joy = document.getElementById('joystick');
  const knob = document.getElementById('joystick-knob');
  let active = false, id = null;
  const maxR = 55;

  const handle = (t) => {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = t.clientX - cx, dy = t.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    onMove(dx / maxR, dy / maxR);
  };

  joy.addEventListener('touchstart', e => {
    id = e.changedTouches[0].identifier; active = true;
    handle(e.changedTouches[0]); e.preventDefault();
  }, { passive: false });
  joy.addEventListener('touchmove', e => {
    if (!active) return;
    const t = [...e.changedTouches].find(x => x.identifier === id);
    if (t) { handle(t); e.preventDefault(); }
  }, { passive: false });
  const end = () => { active = false; knob.style.transform = 'translate(0,0)'; onMove(0, 0); };
  joy.addEventListener('touchend', end);
  joy.addEventListener('touchcancel', end);

  // Мышка для отладки
  joy.addEventListener('mousedown', e => { active = true; handle(e); e.preventDefault(); });
  window.addEventListener('mousemove', e => { if (active) handle(e); });
  window.addEventListener('mouseup', () => { if (active) end(); });
}

export function setupLook(onLook) {
  const el = document.getElementById('game');
  let active = false, id = null, lx = 0, ly = 0;

  el.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    if (e.target.closest('#joystick') || e.target.closest('button')) return;
    id = t.identifier; active = true; lx = t.clientX; ly = t.clientY;
  }, { passive: true });

  el.addEventListener('touchmove', e => {
    if (!active) return;
    const t = [...e.changedTouches].find(x => x.identifier === id);
    if (!t) return;
    onLook(t.clientX - lx, t.clientY - ly);
    lx = t.clientX; ly = t.clientY;
  }, { passive: true });

  el.addEventListener('touchend', e => {
    const t = [...e.changedTouches].find(x => x.identifier === id);
    if (t || e.touches.length === 0) active = false;
  });
}
