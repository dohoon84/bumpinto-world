// [bro-pedals] 모바일 가속·브레이크 버튼. 직접 운전과 자율주행의 직접 운전 모드가 함께 쓴다.
export function createDrivePedals(id) {
  const state = { gas: false, brake: false };
  const el = document.createElement('div');
  el.id = id;
  el.style.cssText = 'position:fixed;right:14px;bottom:150px;display:none;z-index:48;gap:10px;flex-direction:column;';
  for (const [k, label, bg] of [['gas', '가속', '#3ecf6a'], ['brake', '브레이크', '#ff6b5a']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.pedal = k;
    b.textContent = label;
    b.style.cssText = 'width:86px;height:64px;border:0;border-radius:16px;font:900 16px system-ui;color:#fff;background:' + bg + ';touch-action:none;transition:transform .05s;';
    const press = (on) => (e) => {
      e.preventDefault();
      if (on) e.stopPropagation();
      state[k] = on;
      b.style.transform = on ? 'scale(0.92)' : '';
      b.style.filter = on ? 'brightness(0.8)' : '';
      b.dataset.pressed = on ? '1' : '0';
    };
    b.addEventListener('pointerdown', press(true));
    b.addEventListener('pointerup', press(false));
    b.addEventListener('pointercancel', press(false));
    b.addEventListener('pointerleave', press(false));
    el.appendChild(b);
  }
  document.body.appendChild(el);
  return {
    state,
    show(on) { el.style.display = on ? 'flex' : 'none'; if (!on) this.release(); },
    release() {
      state.gas = state.brake = false;
      for (const b of el.children) { b.style.transform = ''; b.style.filter = ''; b.dataset.pressed = '0'; }
    },
  };
}
