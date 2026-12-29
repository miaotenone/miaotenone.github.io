export type CameraMode = 'follow' | 'first' | 'photo';

interface Driver {
  state: { mode: CameraMode; inside: boolean; form: string; view: number; paused: boolean };
  setMode(mode: CameraMode): void;
  key(key: string, down: boolean): void;
}

// The driver owns the lens and walking preference; this binds both input paths.
export function mountCamera(driver: Driver, signal: AbortSignal, toggleHud: () => void) {
  const { state } = driver;
  const button = (id: string) => document.getElementById(id) as HTMLButtonElement;
  const first = button('first');
  const flight = document.getElementById('flight')!;
  const hidden = () => !button('return').hidden;
  let previous: CameraMode = 'follow';

  function togglePhoto() {
    if (state.inside || state.paused || document.body.classList.contains('crossing')) return;
    if (hidden()) toggleHud();
    if (state.mode === 'photo') driver.setMode(previous);
    else {
      previous = state.mode;
      driver.setMode('photo');
    }
    flight.hidden = state.mode !== 'photo';
    document.body.classList.toggle('photographing', !flight.hidden);
  }

  function toggleFirst() {
    if (state.form !== 'fish' || state.inside || state.paused || state.view === 2) return;
    driver.setMode(state.mode === 'first' ? 'follow' : 'first');
    updateFirst();
  }
  function updateFirst() {
    const active = state.mode === 'first';
    first.setAttribute('aria-pressed', String(active));
    first.textContent = active ? '第三人称' : '第一人称';
    document.getElementById('hintTouch')!.textContent = active ? '左侧移动 · 右侧转向' : '按住画面拖动移动';
  }

  updateFirst();
  first.addEventListener('click', toggleFirst, { signal });
  for (const id of ['photo', 'exitPhoto']) button(id).addEventListener('click', togglePhoto, { signal });
  button('hidePhoto').addEventListener('click', toggleHud, { signal });
  for (const [id, key] of [['lower', 'q'], ['raise', 'e']]) {
    const target = button(id);
    target.addEventListener('pointerdown', (event) => {
      target.setPointerCapture(event.pointerId);
      driver.key(key, true);
    }, { signal });
    target.addEventListener('lostpointercapture', () => driver.key(key, false), { signal });
    target.addEventListener('click', (event) => {
      if (!event.detail) { driver.key(key, true); driver.key(key, false); }
    }, { signal });
  }
  const movement: Record<string, string> = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyE: 'e', KeyQ: 'q' };
  window.addEventListener('keyup', ({ code }) => {
    if (state.mode === 'photo' && movement[code]) driver.key(movement[code], false);
  }, { signal });
  return (event: KeyboardEvent) => {
    const code = event.code;
    if (state.inside || (state.mode !== 'photo' && code !== 'KeyP' && code !== 'KeyI')) return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return true;
    if (code === 'Space' && document.activeElement?.matches('button:focus-visible')) return true;
    if (code === 'Tab' || code === 'Enter') return true;
    event.preventDefault();
    if (event.repeat) return true;
    if (code === 'KeyP' || code === 'Escape') togglePhoto();
    else if (code === 'KeyH') toggleHud();
    else if (state.mode === 'photo') {
      if (movement[code]) driver.key(movement[code], true);
    } else toggleFirst();
    return true;
  };
}
