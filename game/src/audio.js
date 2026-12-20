// Sirocco Atlas — all sound is synthesised with WebAudio: a puttering
// radial engine, sirocco wind noise, camera shutter, success chimes and
// the unhappy thud. No audio files, no network. The context only starts
// after the pilot's first key press or click, per browser policy.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let muted = false;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();

    // Radial engine: two detuned saws through a lowpass, putter comes from
    // amplitude wobble applied in update().
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Wind: looped filtered noise, gain follows airspeed.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start();
    return true;
  }

  function update(state) {
    if (!ctx || muted) return;
    const plane = state.plane;
    const flying = state.screen === "flying";
    const rpm = 48 + plane.throttle * 95;
    engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
    const putter = 0.75 + Math.sin(state.time * (10 + plane.throttle * 26)) * 0.25;
    engineGain.gain.setTargetAtTime(
      flying ? (0.015 + plane.throttle * 0.05) * putter : 0,
      ctx.currentTime, 0.1,
    );
    windGain.gain.setTargetAtTime(
      flying ? Math.min(0.09, plane.speed * 0.0016) : 0,
      ctx.currentTime, 0.15,
    );
  }

  function tone(freq, duration, type = "sine", volume = 0.12, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  // Sound effects keyed by the event names physics.js emits.
  function playEvent(type) {
    if (!ensureContext() || muted) return;
    if (type === "shutter") {
      noiseBurst(0.06, 0.22, 1800);
      tone(1400, 0.05, "square", 0.04, 0.05);
    } else if (type === "ring" || type === "mission" || type === "bonus") {
      tone(659, 0.16, "sine", 0.11);
      tone(880, 0.2, "sine", 0.11, 0.1);
      tone(1318, 0.3, "sine", 0.09, 0.2);
    } else if (type === "drop") {
      tone(520, 0.35, "sine", 0.09);
      tone(392, 0.4, "sine", 0.09, 0.14);
    } else if (type === "takeoff" || type === "touchdown") {
      noiseBurst(0.25, 0.1, 300);
      tone(330, 0.25, "triangle", 0.08);
    } else if (type === "landed") {
      tone(523, 0.22, "triangle", 0.12);
      tone(659, 0.22, "triangle", 0.12, 0.16);
      tone(784, 0.22, "triangle", 0.12, 0.32);
      tone(1046, 0.45, "triangle", 0.12, 0.48);
    } else if (type === "crash") {
      noiseBurst(0.7, 0.3, 120);
      tone(72, 0.8, "sawtooth", 0.16);
    } else if (type === "denied") {
      tone(196, 0.16, "square", 0.06);
      tone(185, 0.2, "square", 0.06, 0.13);
    }
  }

  function setMuted(value) {
    muted = value;
    if (ctx && engineGain) engineGain.gain.value = 0;
    if (ctx && windGain) windGain.gain.value = 0;
  }

  return { ensureContext, update, playEvent, setMuted };
}
