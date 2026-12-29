import { siteUrl } from './routes';
// Floating, draggable player for the published dsh-pet WebMs. The surrounding
// transparent video margins should never intercept links, text or touch scroll.
export function companionPlayer() {
  const host = document.querySelector('#companion'),
    button = host.querySelector('#buddy');
  const slot = host.querySelector('.whale-figure'),
    line = host.querySelector('#whaleLine');
  const panel = document.querySelector('#pond'),
    toggle = panel.querySelector('#petPlayback');
  const motion = matchMedia('(prefers-reduced-motion: reduce)'),
    phone = matchMedia('(max-width:900px)');
  let enabled,
    active = false,
    asleep = false,
    reading = false,
    first = true,
    aside = '',
    timer,
    turn = 0;
  let video,
    sequence = 0,
    drag,
    ignoreClick = false;
  const sources = new Map();
  // The originals have a neutral lead-in, longer than most pointer gestures.
  const cue = { hello: 2.32, drag: 0.94, rice: 1.74, pet: 2.38, type: 0.42 };
  try {
    enabled = JSON.parse(localStorage.getItem('dirj-pet-playback'));
  } catch {}
  const playing = () => enabled ?? !motion.matches;
  function source(name) {
    if (!sources.has(name))
      sources.set(
        name,
        fetch(siteUrl(`media/dsh-${name}.webm`))
          .then(async (response) => {
            if (!response.ok) throw Error(response.status);
            const file = await response.blob();
            return URL.createObjectURL(file.slice(0, file.size, 'video/webm'));
          })
          .catch((error) => {
            sources.delete(name);
            throw error;
          }),
      );
    return sources.get(name);
  }
  function stop() {
    sequence++;
    video?.pause();
    video?.remove();
    video = null;
  }
  function next() {
    if (drag?.moving) return 'drag';
    if (asleep) return 'sleep';
    if (!panel.hidden) return 'idle';
    if (turn++ % 2 === 0) return 'idle';
    if (document.querySelector('#radio.playing')) return 'music';
    return reading ? 'note' : turn % 4 === 2 ? 'look' : 'cat';
  }
  async function play(name) {
    if (!active || !playing() || document.hidden) return;
    const ticket = ++sequence,
      clip = document.createElement('video');
    if (!clip.canPlayType('video/webm; codecs="vp9"')) return;
    clip.muted = true;
    clip.playsInline = true;
    clip.disablePictureInPicture = true;
    clip.setAttribute('aria-hidden', 'true');
    clip.dataset.clip = name;
    try {
      const url = await source(name);
      if (ticket !== sequence) return;
      clip.src = url;
      if (cue[name]) clip.currentTime = cue[name];
      await clip.play();
      if (ticket !== sequence) {
        clip.pause();
        return;
      }
      // Some browsers decode VP9 but discard alpha, leaving a black rectangle.
      const sample = document.createElement('canvas').getContext('2d');
      sample.drawImage(clip, 0, 0, 1, 1, 0, 0, 1, 1);
      if (sample.getImageData(0, 0, 1, 1).data[3] > 32) {
        clip.pause();
        stop();
        return;
      }
      video?.pause();
      video?.remove();
      video = clip;
      slot.append(clip);
      clip.onended = () => {
        if (ticket === sequence) play(next());
      };
    } catch {
      clip.pause();
      if (ticket === sequence) stop();
    }
  }
  function refresh() {
    toggle.textContent = playing() ? '暂停动作' : '恢复动作';
    if (!active || !playing()) {
      stop();
      return;
    }
    play(asleep ? 'sleep' : 'idle');
  }
  toggle.onclick = () => {
    enabled = !playing();
    try {
      localStorage.setItem('dirj-pet-playback', enabled);
    } catch {}
    refresh();
  };
  refresh();
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sequence++;
      video?.pause();
    } else refresh();
  });
  function caption(text) {
    clearTimeout(timer);
    line.textContent = text || aside;
    host.classList.toggle('speaking', !!text && panel.hidden);
    if (text) timer = setTimeout(() => caption(), 3400);
  }
  function page(blog, entry, text) {
    active = blog;
    if (!active) {
      stop();
      return;
    }
    reading = !!entry;
    aside = text || '点我聊天，按住可以把我拖到别处。';
    host.querySelector('#readAlong').hidden = !reading;
    caption();
    restore();
    play(asleep ? 'sleep' : first ? 'hello' : reading ? (entry.code ? 'type' : 'note') : 'look');
    first = false;
  }
  function select(name, text) {
    asleep = name === 'sleep';
    if (!active) return;
    caption(text);
    if (name) play(name);
  }

  // Store a fraction of the available travel, with independent phone and desktop positions.
  const key = () => (phone.matches ? 'dirj-pocket-position' : 'dirj-desk-position');
  const clamp = (v, hi) => Math.min(Math.max(v, 0), Math.max(0, hi));
  function range() {
    return { x: innerWidth - host.offsetWidth - 12, y: innerHeight - host.offsetHeight - 12 };
  }
  function place(x, y) {
    const max = range();
    host.style.left = 6 + clamp(x - 6, max.x) + 'px';
    host.style.top = 6 + clamp(y - 6, max.y) + 'px';
  }
  function layout() {
    const r = host.getBoundingClientRect(),
      left = r.x + r.width / 2 < innerWidth / 2;
    host.classList.toggle('near-left', left);
    host.classList.toggle('near-top', r.top < 155);
    host.style.setProperty('--note-width', Math.min(230, (left ? innerWidth - r.left : r.right) - 12) + 'px');
    if (panel.hidden) return;
    const space = innerWidth - panel.offsetWidth - 12;
    const x = left ? r.right + 10 : r.left - panel.offsetWidth - 10;
    panel.style.setProperty('--panel-left', Math.max(12, Math.min(x, space)) + 'px');
    const center = r.top + r.height / 2 - panel.offsetHeight / 2;
    panel.style.setProperty(
      '--panel-top',
      Math.max(12, Math.min(center, innerHeight - panel.offsetHeight - 12)) + 'px',
    );
  }
  function restore() {
    if (!active) return;
    host.style.left = host.style.top = '';
    try {
      const pos = JSON.parse(localStorage.getItem(key())),
        max = range();
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y))
        place(6 + pos.x * max.x, 6 + pos.y * max.y);
    } catch {}
    layout();
  }
  function save() {
    const max = range(),
      r = host.getBoundingClientRect();
    try {
      localStorage.setItem(
        key(),
        JSON.stringify({ x: (r.x - 6) / (max.x || 1), y: (r.y - 6) / (max.y || 1) }),
      );
    } catch {}
    layout();
  }
  function reset() {
    try {
      localStorage.removeItem(key());
    } catch {}
    restore();
  }
  panel.querySelector('#petHome').onclick = reset;
  button.addEventListener('pointerdown', (e) => {
    ignoreClick = false;
    if (!active || !e.isPrimary || e.button !== 0 || (!panel.hidden && innerWidth <= 540)) return;
    const r = host.getBoundingClientRect();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 6) return;
      drag.moving = true;
      host.classList.add('dragging');
      caption();
      play('drag');
    }
    place(drag.left + dx, drag.top + dy);
  });
  button.addEventListener('lostpointercapture', (e) => {
    if (drag?.id !== e.pointerId) return;
    ignoreClick = !!drag.moving;
    drag = null;
    if (ignoreClick) {
      host.classList.remove('dragging');
      save();
      play(asleep ? 'sleep' : 'look');
    }
  });
  // Chrome can omit the compatibility click on a tap just after a fast swipe.
  // Consume touchend so a repositioned panel cannot get a second, stray click.
  button.addEventListener(
    'touchend',
    (e) => {
      if (!active || !e.cancelable || e.touches.length) return;
      e.preventDefault();
      if (!ignoreClick && !drag?.moving) button.click();
    },
    { passive: false },
  );
  button.addEventListener(
    'click',
    (e) => {
      if (ignoreClick && e.detail) {
        e.stopImmediatePropagation();
        ignoreClick = false;
      }
    },
    true,
  );
  button.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Home') {
      e.preventDefault();
      reset();
      return;
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const r = host.getBoundingClientRect();
    place(r.x + step[0] * 24, r.y + step[1] * 24);
    save();
  });
  addEventListener('resize', restore);
  new ResizeObserver(() => {
    if (active && !panel.hidden) layout();
  }).observe(panel);
  return { page, select, layout };
}
