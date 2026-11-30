/**
 * TikTok Auto-Video Studio — Ambient Background Music Engine
 * Gera 5 trilhas suaves cinematográficas sem direitos autorais (OfflineAudioContext + Reverb Estéreo)
 * e suporta música MP3/WAV própria salva localmente, com mixagem + Fade-In/Fade-Out automático.
 */
(function () {
  const bufferCache = new Map();

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function createReverbImpulse(ctx, seconds = 2.8, decay = 2.4) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        // Low-pass suave na cauda do reverb para calor cinematográfico
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return impulse;
  }

  function playWarmPadNote(ctx, dest, freq, start, dur, peakGain, detuneCents = 5) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq, start);
    osc1.detune.setValueAtTime(-detuneCents, start);
    osc2.detune.setValueAtTime(detuneCents, start);

    const attack = Math.min(0.9, dur * 0.3);
    const release = Math.min(1.4, dur * 0.35);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + attack);
    gain.gain.setValueAtTime(peakGain * 0.85, Math.max(start + attack, start + dur - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.05);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(dest);

    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + dur + 0.08);
    osc2.stop(start + dur + 0.08);
  }

  function playFeltPianoNote(ctx, dest, freq, start, dur, peakGain) {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const env = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 2, start);

    g1.gain.value = 0.82;
    g2.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + 0.025);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.32, start + Math.min(0.65, dur * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(env);
    g2.connect(env);
    env.connect(dest);

    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + dur + 0.05);
    osc2.stop(start + dur + 0.05);
  }

  function playSoftKick(ctx, dest, start, gainLevel = 0.16) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, start);
    osc.frequency.exponentialRampToValueAtTime(42, start + 0.14);
    g.gain.setValueAtTime(gainLevel, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + 0.26);
  }

  /**
   * Sintetiza uma trilha estéreo de 16 segundos (em loop contínuo) em alta qualidade.
   */
  async function generatePresetBuffer(presetId) {
    if (bufferCache.has(presetId)) return bufferCache.get(presetId);

    const sampleRate = 44100;
    const duration = 16; // 4 compassos x 4s = 16s loop perfeito
    const offCtx = new OfflineAudioContext(2, sampleRate * duration, sampleRate);

    // Master chain: Warm LowPass -> Dry + Stereo Convolver Reverb -> Soft Limiter Gain
    const masterLP = offCtx.createBiquadFilter();
    masterLP.type = 'lowpass';
    masterLP.frequency.value = presetId === 'suspense-dark' ? 880 : 1450;
    masterLP.Q.value = 0.6;

    const dryGain = offCtx.createGain();
    const wetGain = offCtx.createGain();
    const convolver = offCtx.createConvolver();
    convolver.buffer = createReverbImpulse(offCtx, presetId === 'aesthetic-snowfall' ? 3.4 : 2.5, 2.3);

    dryGain.gain.value = presetId === 'aesthetic-snowfall' ? 0.55 : 0.68;
    wetGain.gain.value = presetId === 'aesthetic-snowfall' ? 0.68 : 0.48;

    const outGain = offCtx.createGain();
    outGain.gain.value = 0.82;

    masterLP.connect(dryGain);
    masterLP.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(outGain);
    wetGain.connect(outGain);
    outGain.connect(offCtx.destination);

    // Micro fade-in/out nas pontas do loop para zero clique
    outGain.gain.setValueAtTime(0.001, 0);
    outGain.gain.linearRampToValueAtTime(0.82, 0.12);
    outGain.gain.setValueAtTime(0.82, duration - 0.14);
    outGain.gain.linearRampToValueAtTime(0.001, duration);

    if (presetId === 'aesthetic-snowfall') {
      // Estilo Snowfall / TikTok Viral Aesthetic: Fm9 -> Dbmaj7 -> Abmaj7 -> Eb6
      const chords = [
        [53, 60, 63, 67, 72],
        [49, 56, 60, 65, 68],
        [44, 51, 56, 60, 67],
        [51, 55, 58, 63, 67]
      ];
      chords.forEach((notes, bar) => {
        const t = bar * 4;
        notes.forEach((m, idx) => {
          playWarmPadNote(offCtx, masterLP, midiToFreq(m), t, 4.15, idx === 0 ? 0.14 : 0.085, 6);
        });
        // Notas etéreas delicadas por cima
        playFeltPianoNote(offCtx, masterLP, midiToFreq(notes[notes.length - 1] + 12), t + 0.5, 2.4, 0.075);
        playFeltPianoNote(offCtx, masterLP, midiToFreq(notes[notes.length - 2] + 12), t + 2.5, 2.0, 0.06);
      });
    } else if (presetId === 'piano-emocional') {
      // Piano Emocional / Histórias: Am9 -> Fmaj7 -> Cmaj7 -> G6
      const chords = [
        [45, 57, 60, 64, 71],
        [41, 53, 57, 60, 64],
        [48, 55, 60, 64, 71],
        [43, 55, 59, 62, 64]
      ];
      chords.forEach((notes, bar) => {
        const t = bar * 4;
        // Pad bem baixinho segurando a harmonia
        playWarmPadNote(offCtx, masterLP, midiToFreq(notes[0]), t, 4.1, 0.11, 3);
        playWarmPadNote(offCtx, masterLP, midiToFreq(notes[2]), t, 4.1, 0.06, 4);
        // Arpejo delicado de piano felt
        const pattern = [notes[1], notes[2], notes[3], notes[4], notes[3], notes[2], notes[4], notes[3]];
        pattern.forEach((m, step) => {
          playFeltPianoNote(offCtx, masterLP, midiToFreq(m), t + step * 0.5, 1.8, step % 4 === 0 ? 0.13 : 0.095);
        });
      });
    } else if (presetId === 'lofi-suave') {
      // Lo-Fi Chill Suave (estilo Lukrembo / Dicas): Dm9 -> G13 -> Cmaj9 -> A7sus4
      const chords = [
        [50, 57, 60, 64, 69],
        [43, 55, 59, 64, 65],
        [48, 55, 59, 62, 67],
        [45, 55, 57, 62, 64]
      ];
      chords.forEach((notes, bar) => {
        const t = bar * 4;
        notes.forEach((m, idx) => {
          playFeltPianoNote(offCtx, masterLP, midiToFreq(m), t + idx * 0.04, 3.6, idx === 0 ? 0.11 : 0.075);
          playFeltPianoNote(offCtx, masterLP, midiToFreq(m), t + 2.0 + idx * 0.03, 1.9, 0.055);
        });
        // Pulso Lo-Fi bem macio
        playSoftKick(offCtx, masterLP, t, 0.14);
        playSoftKick(offCtx, masterLP, t + 1.5, 0.09);
        playSoftKick(offCtx, masterLP, t + 2.0, 0.13);
      });
    } else if (presetId === 'suspense-dark') {
      // Mistério / Canal Dark: Dm(add9) -> Bbmaj7 -> Gm9 -> A7
      const chords = [
        [38, 50, 53, 57, 64],
        [34, 46, 53, 57, 62],
        [43, 50, 55, 58, 65],
        [45, 52, 57, 61, 64]
      ];
      chords.forEach((notes, bar) => {
        const t = bar * 4;
        playWarmPadNote(offCtx, masterLP, midiToFreq(notes[0]), t, 4.2, 0.18, 2);
        playWarmPadNote(offCtx, masterLP, midiToFreq(notes[1]), t, 4.2, 0.1, 7);
        playWarmPadNote(offCtx, masterLP, midiToFreq(notes[2]), t, 4.2, 0.07, 8);
        // Pulso lento misterioso + nota aguda esparsa
        playSoftKick(offCtx, masterLP, t, 0.15);
        playFeltPianoNote(offCtx, masterLP, midiToFreq(notes[4] + 12), t + 1.0, 2.8, 0.065);
        playFeltPianoNote(offCtx, masterLP, midiToFreq(notes[3] + 12), t + 3.0, 2.2, 0.05);
      });
    } else {
      // Motivacional / Inspirador: Cmaj7 -> G/B -> Am7 -> Fmaj9
      const chords = [
        [48, 55, 60, 64, 71],
        [47, 55, 59, 62, 67],
        [45, 52, 57, 60, 67],
        [41, 53, 57, 60, 67]
      ];
      chords.forEach((notes, bar) => {
        const t = bar * 4;
        notes.forEach((m, idx) => {
          playWarmPadNote(offCtx, masterLP, midiToFreq(m), t, 4.1, idx === 0 ? 0.13 : 0.075, 4);
        });
        [0, 1, 2, 3].forEach((beat) => {
          const note = notes[1 + (beat % 4)];
          playFeltPianoNote(offCtx, masterLP, midiToFreq(note + 12), t + beat, 1.4, 0.085);
        });
      });
    }

    const rendered = await offCtx.startRendering();
    bufferCache.set(presetId, rendered);
    return rendered;
  }

  /**
   * Obtém o AudioBuffer da música de fundo escolhida (preset ou arquivo custom salvo no IndexedDB).
   */
  async function getMusicBuffer(prefs, customMusicRecord) {
    const mode = prefs.musicTrack || 'aesthetic-snowfall';
    if (mode === 'none') return null;

    if (mode === 'custom') {
      if (!customMusicRecord || !customMusicRecord.blob) return null;
      const cacheKey = 'custom_' + (customMusicRecord.updatedAt || customMusicRecord.name);
      if (bufferCache.has(cacheKey)) return bufferCache.get(cacheKey);
      const arr = await customMusicRecord.blob.arrayBuffer();
      const ctx = window.StudioTTS.getAudioContext();
      const decoded = await new Promise((resolve, reject) => {
        ctx.decodeAudioData(arr.slice(0), resolve, reject);
      });
      bufferCache.set(cacheKey, decoded);
      return decoded;
    }

    return generatePresetBuffer(mode);
  }

  /**
   * Inicia um AudioBufferSourceNode em loop conectado a um GainNode com Fade-In e Fade-Out suave.
   */
  function startMusicLayer(audioCtx, destination, musicBuffer, { volume = 0.16, offsetSec = 0, totalDuration = 0 }) {
    if (!musicBuffer || volume <= 0.001) return null;

    const src = audioCtx.createBufferSource();
    src.buffer = musicBuffer;
    src.loop = true;

    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    const safeVol = Math.max(0.001, Math.min(0.8, volume));

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safeVol, now + 0.55);

    if (totalDuration > 1.8) {
      const fadeOutStart = now + Math.max(0.6, totalDuration - 1.15);
      gain.gain.setValueAtTime(safeVol, fadeOutStart);
      gain.gain.linearRampToValueAtTime(0.0001, now + totalDuration);
    }

    src.connect(gain);
    gain.connect(destination);

    const loopOffset = musicBuffer.duration > 0 ? (offsetSec % musicBuffer.duration) : 0;
    src.start(now, Math.max(0, loopOffset));

    return {
      stop() {
        try { src.stop(); } catch {}
        try { src.disconnect(); gain.disconnect(); } catch {}
      }
    };
  }

  window.StudioMusic = {
    generatePresetBuffer,
    getMusicBuffer,
    startMusicLayer
  };
})();
