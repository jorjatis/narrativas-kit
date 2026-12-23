const BLOCK = 'dover-mesa';
const LOOP_START = 0.1;
const LOOP_LENGTH = 27.154;
const MAX_BOOST = 8;
const GAIN_RAMP = 0.015;
const CUT_FADE = 0.04;
const METER_FLOOR = 42;
const METER_FALL = 1.8;
const PRELOAD_MARGIN = '200px 0px';
const ENTER_MARGIN = '0px 0px -25% 0px';

const TEXTS = {
  loading: 'Cargando…',
  error: 'No carga. Dale otra vez',
  play: 'Reproducir',
  pause: 'Pausar',
  on: 'Sonando',
  paused: 'En pausa',
  off: 'Silenciado',
};

export function initDoverMesa({ selector = `.${BLOCK}` } = {}) {
  document.querySelectorAll(selector).forEach(setup);
}

function setup(el) {
  const $ = (name, root = el) => root.querySelector(`.${BLOCK}__${name}`);
  const $$ = (name) => [...el.querySelectorAll(`.${BLOCK}__${name}`)];
  const playerBar = $('mando');
  const playButton = $('play');
  const notice = $('aviso');
  const seekBar = $('cabezal');
  const currentTime = $('ahora');
  const totalTime = $('total');
  const progressBars = [seekBar, ...$$('onda')];

  const tracks = $$('canal').map((node) => {
    const input = $('volumen', node);
    return {
      id: node.dataset.pista,
      node,
      input,
      unity: Number(input.defaultValue),
      meter: $('vumetro', node),
      number: $('cifra', node),
      status: $('estado', node),
      solo: false,
      mute: false,
      level: 0,
    };
  });

  const presets = [...$('pruebas').querySelectorAll('button')].map((button) => ({
    button,
    solo: (button.dataset.solo ?? '').split(' ').filter(Boolean),
    mute: (button.dataset.mute ?? '').split(' ').filter(Boolean),
  }));

  const player = createPlayer(tracks.map(({ node }) => node.dataset.src));
  let wanted = false;
  let frame = 0;
  let lastFrame = 0;

  const isAudible = (track) => track.input.valueAsNumber > 0
    && !track.mute
    && (track.solo || !tracks.some(({ solo }) => solo));

  const isPresetOn = ({ solo, mute }) => tracks.every((track) => (
    track.solo === solo.includes(track.id) && track.mute === mute.includes(track.id)
  ));

  const update = () => {
    tracks.forEach((track, i) => {
      const { node, input, unity, number, status } = track;
      const volume = input.valueAsNumber;
      const audible = isAudible(track);
      player.setGain(i, audible ? toGain(volume, unity) : 0);
      node.style.setProperty('--v', volume / 100);
      node.classList.toggle('is-mute', !audible);
      number.textContent = volume;
      status.textContent = audible ? TEXTS[player.isPlaying() ? 'on' : 'paused'] : TEXTS.off;
    });
    presets.forEach((preset) => preset.button.setAttribute('aria-pressed', isPresetOn(preset)));
  };

  const showPosition = (position) => {
    const now = formatTime(position);
    const progress = (position / LOOP_LENGTH).toFixed(3);
    progressBars.forEach(({ style }) => style.setProperty('--avance', progress));
    seekBar.value = position;
    if (currentTime.textContent === now) return;
    currentTime.textContent = now;
    seekBar.setAttribute('aria-valuetext', `${now} de ${totalTime.textContent}`);
  };

  const showState = (state) => {
    [el, playerBar].forEach(({ classList }) => {
      classList.toggle('is-play', state === 'playing');
      classList.toggle('is-load', state === 'loading');
    });
    if (state === 'playing') playerBar.classList.add('is-active');
    playButton.setAttribute('aria-label', wanted ? TEXTS.pause : TEXTS.play);
    notice.textContent = ['loading', 'error'].includes(state) ? TEXTS[state] : '';
    update();
  };

  const paint = (time) => {
    const elapsed = Math.min((time - lastFrame) / 1000, 0.1);
    lastFrame = time;
    tracks.forEach((track, i) => {
      track.level = Math.max(player.getLevel(i), track.level - METER_FALL * elapsed, 0);
      track.meter.style.setProperty('--nivel', track.level.toFixed(2));
    });
    if (player.isPlaying()) showPosition(player.getPosition());
    if (player.isPlaying() || tracks.some(({ level }) => level > 0)) frame = requestAnimationFrame(paint);
  };

  const play = async () => {
    wanted = true;
    player.unlock();
    showState('loading');
    try {
      await player.load();
      if (!wanted) return;
      player.play();
      showState('playing');
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    } catch {
      wanted = false;
      player.pause();
      showState('error');
    }
  };

  const pause = () => {
    if (!wanted) return;
    wanted = false;
    player.pause();
    showState('paused');
  };

  playButton.addEventListener('click', () => (wanted ? pause() : play()));

  seekBar.addEventListener('input', () => {
    playerBar.classList.add('is-active');
    player.seek(seekBar.valueAsNumber);
    showPosition(seekBar.valueAsNumber);
  });

  tracks.forEach((track) => {
    makeDraggable($('tapa', track.node), track.input);
    track.input.addEventListener('input', () => {
      const someSolo = tracks.some(({ solo }) => solo);
      if (track.mute || someSolo) Object.assign(track, { solo: someSolo, mute: false });
      update();
    });
  });

  const hideHint = () => el.classList.add('is-usada');
  tracks.forEach(({ node, input }) => {
    $('tapa', node).addEventListener('pointerdown', hideHint, { once: true });
    input.addEventListener('input', hideHint, { once: true });
  });

  presets.forEach((preset) => preset.button.addEventListener('click', () => {
    const on = !isPresetOn(preset);
    tracks.forEach((track) => {
      track.solo = on && preset.solo.includes(track.id);
      track.mute = on && preset.mute.includes(track.id);
    });
    tracks.forEach(({ input, unity, solo, mute }) => {
      const shouldSound = preset.solo.length ? solo : !mute;
      if (on && shouldSound && input.valueAsNumber === 0) input.value = unity;
    });
    update();
    if (on && !wanted) play();
  }));

  new IntersectionObserver(([{ isIntersecting }]) => {
    if (isIntersecting) player.preload();
    else pause();
  }, { rootMargin: PRELOAD_MARGIN }).observe($('c'));

  revealOnEnter($('cab'), el);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  seekBar.max = LOOP_LENGTH;
  totalTime.textContent = formatTime(LOOP_LENGTH);
  showPosition(0);
  update();
}

function createPlayer(urls) {
  const gains = urls.map(() => 1);
  let context;
  let output;
  let channels = [];
  let sources = [];
  let buffers;
  let files;
  let playing = false;
  let position = 0;
  let startedAt = 0;

  const preload = () => {
    files ??= Promise.all(urls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.arrayBuffer();
    }));
    files.catch(() => { files = null; });
    return files;
  };

  const unlock = () => {
    if (!context) {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      context = new AudioContext();
      output = new GainNode(context, { gain: 0 });
      output
        .connect(new DynamicsCompressorNode(context, { threshold: -4, knee: 0, ratio: 20, attack: 0.002, release: 0.2 }))
        .connect(context.destination);
      channels = gains.map((gain) => {
        const volume = new GainNode(context, { gain });
        const analyser = new AnalyserNode(context, { fftSize: 1024 });
        volume.connect(analyser).connect(output);
        return { volume, analyser, samples: new Float32Array(analyser.fftSize) };
      });
    }
    context.resume();
  };

  const load = async () => {
    if (buffers) return;
    const data = await preload();
    try {
      buffers = await Promise.all(data.map((file) => context.decodeAudioData(file)));
    } catch (error) {
      files = null;
      throw error;
    }
  };

  const getPosition = () => {
    if (!playing) return position;
    return Math.max(context.currentTime - startedAt, 0) % LOOP_LENGTH;
  };

  const stopSources = () => {
    const now = context.currentTime;
    output.gain.cancelScheduledValues(now);
    output.gain.setTargetAtTime(0, now, CUT_FADE / 5);
    sources.forEach((source) => source.stop(now + CUT_FADE));
    if (sources.length) sources[0].onended = () => { if (!playing) context.suspend(); };
    sources = [];
  };

  const play = () => {
    stopSources();
    const when = context.currentTime + CUT_FADE;
    sources = buffers.map((buffer, i) => {
      const source = new AudioBufferSourceNode(context, {
        buffer,
        loop: true,
        loopStart: LOOP_START,
        loopEnd: LOOP_START + LOOP_LENGTH,
      });
      source.connect(channels[i].volume);
      source.start(when, LOOP_START + position);
      return source;
    });
    output.gain.setTargetAtTime(1, when, CUT_FADE / 5);
    startedAt = when - position;
    playing = true;
  };

  const pause = () => {
    if (!playing) {
      context.suspend();
      return;
    }
    position = getPosition();
    playing = false;
    stopSources();
  };

  const seek = (time) => {
    position = Math.min(Math.max(time, 0), LOOP_LENGTH - 0.05);
    if (playing) play();
  };

  const setGain = (i, gain) => {
    gains[i] = gain;
    channels[i]?.volume.gain.setTargetAtTime(gain, context.currentTime, GAIN_RAMP);
  };

  const getLevel = (i) => {
    if (!playing) return 0;
    const { analyser, samples } = channels[i];
    analyser.getFloatTimeDomainData(samples);
    const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    return rms ? Math.min(Math.max(1 + (20 * Math.log10(rms)) / METER_FLOOR, 0), 1) : 0;
  };

  return { preload, unlock, load, play, pause, seek, setGain, getLevel, getPosition, isPlaying: () => playing };
}

function revealOnEnter(target, el) {
  const observer = new IntersectionObserver(([{ isIntersecting }]) => {
    if (!isIntersecting) return;
    observer.disconnect();
    el.classList.add('is-visto');
  }, { rootMargin: ENTER_MARGIN, threshold: 1 });
  observer.observe(target);
}

function makeDraggable(cap, input) {
  const valueAt = (y) => {
    const { top, height } = input.getBoundingClientRect();
    return (1 - (y - top) / height) * 100;
  };

  const setValue = (value) => {
    const previous = input.value;
    input.value = Math.round(value);
    if (input.value !== previous) input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  cap.addEventListener('pointerdown', (event) => {
    if (event.button) return;

    const shift = input.valueAsNumber - valueAt(event.clientY);
    const move = ({ clientY }) => setValue(valueAt(clientY) + shift);

    cap.setPointerCapture(event.pointerId);
    cap.classList.add('is-agarrado');
    cap.addEventListener('pointermove', move);
    cap.addEventListener('lostpointercapture', () => {
      cap.classList.remove('is-agarrado');
      cap.removeEventListener('pointermove', move);
    }, { once: true });
  });

  cap.addEventListener('mousedown', (event) => {
    event.preventDefault();
    input.focus({ preventScroll: true });
  });
}

function toGain(volume, unity) {
  if (volume <= unity) return (volume / unity) ** 2;
  return 10 ** ((((volume - unity) / (100 - unity)) * MAX_BOOST) / 20);
}

function formatTime(seconds) {
  return [seconds / 60, seconds % 60].map((part) => String(Math.floor(part)).padStart(2, '0')).join(':');
}
