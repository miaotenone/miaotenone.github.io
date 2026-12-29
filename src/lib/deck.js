import { siteUrl } from './routes';
// Filtered stereo noise only. The layers drift past one another on different loops.
function bambooStream() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    rate = 24000;
  master.gain.value = 0;
  master.connect(ctx.destination);
  function layer(seconds, fill) {
    const buffer = ctx.createBuffer(2, Math.round(rate * seconds), rate);
    for (let i = 0; i < 2; i++) fill(buffer.getChannelData(i));
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(master);
    source.start();
    return gain.gain;
  }
  const noise = () => Math.random() * 2 - 1;
  // Broad, slow gusts behind the trees; smooth the noise twice to remove hiss.
  const wind = layer(16.7, (data) => {
    let air = 0,
      low = 0,
      swell = 0,
      target = 0;
    for (let i = 0; i < data.length; i++) {
      if (i % 36000 === 0) target = Math.random();
      swell += (target - swell) / 12000;
      air += 0.055 * (noise() - air);
      low += 0.074 * (air - low);
      const edge = Math.min(1, i / 14000, (data.length - i) / 14000);
      data[i] = low * (0.26 + 0.42 * swell) * edge;
    }
  });
  // Overlapping eddies in the stream and little clusters of leaves moving together.
  function scatter(data, count, leaves) {
    for (let n = 0; n < count; n++) {
      const start = Math.floor(Math.random() * data.length);
      const length = rate * (leaves ? 0.08 + Math.random() * 0.62 : 0.025 + Math.random() * 0.16);
      const strength = (leaves ? 0.048 : 0.105) * Math.random();
      const cutoff = leaves ? 0.75 : 0.06 + Math.random() * 0.23;
      let a = 0,
        b = 0;
      for (let i = 0; i < length; i++) {
        const x = i / length;
        a += cutoff * (noise() - a);
        b += (leaves ? 0.32 : 0.027) * (a - b);
        data[(start + i) % data.length] += (a - b) * strength * 4 * x * (1 - x);
      }
    }
  }
  const water = layer(7.3, (data) => {
    let flow = 0,
      rush = 0.22,
      target = 0.22;
    for (let i = 0; i < data.length; i++) {
      if (i % 6800 === 0) target = 0.16 + 0.17 * Math.random();
      rush += (target - rush) / 2700;
      flow += 0.11 * (noise() - flow);
      data[i] = flow * rush * Math.min(1, i / 240, (data.length - i) / 240);
    }
    scatter(data, 480, false);
  });
  const leaves = layer(11.9, (data) => scatter(data, 87, true));
  let timer;
  function mix(volume, balance) {
    const now = ctx.currentTime;
    water.setTargetAtTime(1 - balance, now, 0.08);
    wind.setTargetAtTime(balance, now, 0.08);
    leaves.setTargetAtTime(0.18 + balance, now, 0.08);
    master.gain.setTargetAtTime(volume, now, 0.022);
  }
  function pause() {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.018);
    timer = setTimeout(() => ctx.suspend(), 160);
  }
  function play(volume, balance) {
    clearTimeout(timer);
    mix(volume, balance);
    return ctx.resume();
  }
  return { play, pause, mix, dispose: () => ctx.close() };
}
// The same deck travels between the reading sidebar and the island HUD.
export function recordDeck({ icon, onSpin = () => {} }) {
  const root = document.querySelector('#radio'),
    $ = (q) => root.querySelector(q);
  const format = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  const pianoName = '东方红',
    ambientName = '竹溪听风';
  let stream,
    running = false,
    balance = 0.45,
    volume = 0.54;
  // Moving #radio during navigation must never detach the playing element.
  const audio = new Audio();
  audio.loop = true;
  document.body.append(audio);
  let pending,
    localURL = '',
    pianoURL = '',
    pianoRequest;
  try {
    const saved = Number(localStorage.getItem('dirj-volume') ?? volume);
    if (saved >= 0 && saved <= 1) volume = saved;
  } catch {}
  root.innerHTML = `<div class="sleeve">
    <button id="unfold" title="展开海岛电台" aria-controls="queue" aria-expanded="false">
      <i class="record"><i></i></i><span><small>海岛电台 ${icon('chevron-down', 12)}</small><strong></strong></span>
    </button><button id="play" title="播放" aria-label="播放">${icon('play', 17)}</button>
  </div><div id="queue" hidden>
    <div class="timeline"><time></time><input type="range" id="seek" min="0"><time></time></div>
    <div class="transport"><button id="previousTrack" aria-label="上一个音源" title="上一个音源">${icon('skip', 16)}</button><button id="nextTrack" aria-label="下一个音源" title="下一个音源">${icon('skip', 16)}</button>
      <button id="mute" title="静音" aria-label="静音">${icon('sound', 15)}</button><input id="volume" type="range" aria-label="电台音量" min="0" max="1" value="${volume}" step=".01"></div>
    <button data-song="piano">${icon('music-2', 16)}${pianoName}<small>赵海洋 · 钢琴曲</small></button>
    <button data-song="0">${icon('waves', 16)}${ambientName}<small>溪水 · 竹叶 · 远风</small></button>
    <button data-song="1" hidden>${icon('audio-lines', 16)}<bdi></bdi></button>
    <button id="chooseAudio" aria-label="选择本地音频" aria-describedby="fileHint">${icon('folder', 16)}选择本地音频<small id="fileHint">不上传</small></button>
    <input id="localAudio" type="file" accept="audio/*" aria-label="选择本地音频" hidden>
    <div role="status"></div>
  </div>`;
  const play = $('#play'),
    seek = $('#seek'),
    level = $('#volume'),
    queue = $('#queue'),
    fold = $('#unfold');
  const songs = [...queue.querySelectorAll('[data-song]')],
    [piano, nature, fileRow] = songs;
  const input = $('#localAudio'),
    status = $('[role=status]');
  let song = piano,
    loading = false,
    revision = 0;
  const playing = () => (song === nature ? running : !audio.paused);
  function expand(open) {
    queue.hidden = !open;
    fold.setAttribute('aria-expanded', open);
    fold.title = (open ? '收起' : '展开') + '海岛电台';
    fold.setAttribute('aria-label', fold.title + ' · ' + $('.sleeve strong').textContent);
  }
  function sync() {
    const on = playing(),
      canPause = on || loading;
    root.classList.toggle('buffering', loading);
    root.classList.toggle('playing', on);
    onSpin(on);
    play.innerHTML = icon(canPause ? 'pause' : 'play', 17);
    play.title = canPause ? '暂停' : '播放';
    play.setAttribute('aria-label', play.title);
  }
  function mark(slider) {
    slider.style.setProperty('--at', (100 * slider.value) / slider.max + '%');
  }
  function progress() {
    const ambient = song === nature;
    const ready = audio.src === (song === piano ? pianoURL : localURL) && Number.isFinite(audio.duration);
    const duration = ready ? audio.duration : 0,
      current = ready ? audio.currentTime : 0;
    seek.disabled = !ambient && !ready;
    seek.max = ambient ? 1 : duration || 1;
    seek.step = ambient ? 0.01 : 0.1;
    seek.value = ambient ? balance : current;
    mark(seek);
    $('.timeline time').textContent = ambient ? '溪水' : format(current);
    $('.timeline time:last-child').textContent = ambient ? '竹风' : format(duration);
    seek.setAttribute(
      'aria-valuetext',
      ambient ? `竹风 ${Math.round(balance * 100)}%` : `${format(current)} / ${format(duration)}`,
    );
  }
  function label() {
    $('.sleeve strong').textContent =
      song === piano ? pianoName : song === nature ? ambientName : $('bdi').textContent;
    for (const row of songs) row.setAttribute('aria-pressed', row === song);
    fileRow.hidden = !localURL;
    seek.setAttribute('aria-label', song === nature ? '溪水与竹风的平衡' : '播放进度');
    progress();
    expand(!queue.hidden);
  }
  function message(text) {
    status.textContent = text;
    expand(true);
  }
  function pause() {
    revision++;
    loading = false;
    if (running) {
      running = false;
      stream.pause();
    }
    audio.pause();
    sync();
  }
  // Fetch a seekable copy on first playback, even on hosts without byte ranges.
  let disposed = false;
  async function loadPiano() {
    try {
      const response = await fetch(siteUrl('media/zhao-haiyang-489600554.mp3'), { mode: 'same-origin' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (disposed) return;
      pianoURL = URL.createObjectURL(blob.slice(0, blob.size, 'audio/mpeg'));
    } finally {
      pianoRequest = null;
    }
  }
  async function start(row) {
    pause();
    song = row;
    label();
    status.textContent = '';
    const request = revision;
    try {
      if (song === nature) {
        stream ??= bambooStream();
        running = true;
        await stream.play(+level.value, balance);
      } else {
        if (song === piano && !pianoURL) {
          loading = true;
          sync();
          await (pianoRequest ??= loadPiano());
          if (request !== revision) return; // paused or switched during the download
          loading = false;
        }
        const src = song === piano ? pianoURL : localURL;
        if (audio.src !== src) audio.src = src;
        await audio.play();
      }
    } catch (e) {
      if (request !== revision) return;
      pause();
      if (e.name !== 'AbortError') message('播放未能开始，请再按一次播放键。');
    }
    sync();
  }
  function toggle() {
    if (playing() || loading) pause();
    else start(song);
  }
  function setLevel() {
    const value = +level.value;
    if (value) volume = value;
    mark(level);
    audio.volume = value;
    audio.muted = value === 0;
    if (running) stream.mix(value, balance);
    $('#mute').innerHTML = icon(value ? 'sound' : 'silent', 15);
    $('#mute').setAttribute('aria-pressed', !value);
    try {
      localStorage.setItem('dirj-volume', value);
    } catch {}
  }
  function clearPending() {
    if (!pending) return;
    pending.onerror = pending.onloadedmetadata = null;
    URL.revokeObjectURL(pending.src);
    pending.removeAttribute('src');
    pending.load();
    pending = null;
  }
  const invalid = '无法播放这个文件，请选择有效的音频。';
  audio.onerror = () => {
    const local = audio.src === localURL;
    URL.revokeObjectURL(audio.src);
    audio.removeAttribute('src');
    audio.load();
    if (local) localURL = '';
    else pianoURL = '';
    if (song === (local ? fileRow : piano)) {
      pause();
      song = piano;
      message(local ? invalid : '暂时无法播放《东方红》，请稍后重试。');
    }
    label();
  };
  audio.onplay = audio.onpause = sync;
  audio.ontimeupdate = audio.onloadedmetadata = progress;
  // Keep the current source until the browser has validated the replacement.
  input.onchange = () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    clearPending();
    status.textContent = '';
    if (!file.size) {
      message('文件为空，请重新选择。');
      return;
    }
    // Audio elements also accept silent video. Probe track dimensions before
    // releasing the current recording, even for a mislabeled WebM file.
    const candidate = document.createElement('video');
    if (
      !/\.(mp3|m4a|wav|ogg|oga|opus|aac|flac|webm|aif|aiff)$/i.test(file.name) &&
      !(file.type.startsWith('audio/') && candidate.canPlayType(file.type))
    ) {
      message(invalid);
      return;
    }
    pending = candidate;
    candidate.preload = 'metadata';
    candidate.onerror = () => {
      clearPending();
      message(invalid);
    };
    candidate.onloadedmetadata = () => {
      if (
        candidate.videoWidth ||
        candidate.videoHeight ||
        !Number.isFinite(candidate.duration) ||
        candidate.duration <= 0
      ) {
        candidate.onerror();
        return;
      }
      if (localURL) URL.revokeObjectURL(localURL);
      localURL = candidate.src;
      pending = null;
      candidate.onerror = candidate.onloadedmetadata = null;
      candidate.removeAttribute('src');
      candidate.load();
      $('bdi').textContent = file.name;
      start(fileRow);
    };
    candidate.src = URL.createObjectURL(file);
  };
  $('#chooseAudio').onclick = () => {
    if (!queue.hidden) input.click();
  };
  fold.onclick = () => expand(queue.hidden);
  play.onclick = toggle;
  function skip(step) {
    const list = songs.filter((row) => !row.hidden);
    start(list[(list.indexOf(song) + step + list.length) % list.length]);
  }
  $('#previousTrack').onclick = () => skip(-1);
  $('#nextTrack').onclick = () => skip(1);
  $('#mute').onclick = () => {
    level.value = +level.value ? 0 : volume || 0.54;
    setLevel();
  };
  level.oninput = setLevel;
  seek.oninput = () => {
    if (song !== nature) audio.currentTime = +seek.value;
    else {
      balance = +seek.value;
      if (running) stream.mix(+level.value, balance);
    }
    progress();
  };
  for (const row of songs) row.onclick = () => (row === song ? toggle() : start(row));
  function outside(e) {
    if (!queue.hidden && !root.contains(e.target)) expand(false);
  }
  document.addEventListener('pointerdown', outside);
  function dispose() {
    disposed = true;
    document.removeEventListener('pointerdown', outside);
    pause();
    clearPending();
    stream?.dispose();
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
    if (pianoURL) URL.revokeObjectURL(pianoURL);
    if (localURL) URL.revokeObjectURL(localURL);
  }
  label();
  setLevel();
  return { toggle, expand, playing, dispose };
}
