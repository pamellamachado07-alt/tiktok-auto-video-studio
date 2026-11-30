/**
 * TikTok Auto-Video Studio — Motor Automático de Efeitos Sonoros Cinematográficos (SFX)
 * Analisa as palavras e timestamps exatos do roteiro e dispara efeitos sonoros (batida na janela,
 * notificação de celular, rangido de armário/porta, trovão, batimento cardíaco, impacto grave
 * de susto e whoosh de corte) tanto no preview ao vivo quanto gravados dentro do MP4 final!
 */
(function () {
  let noiseBufferCache = null;

  function getNoiseBuffer(audioCtx) {
    if (noiseBufferCache && noiseBufferCache.sampleRate === audioCtx.sampleRate) {
      return noiseBufferCache;
    }
    const len = audioCtx.sampleRate * 3;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBufferCache = buf;
    return buf;
  }

  // Regras inteligentes em português para detectar automaticamente o momento exato de cada SFX
  const SFX_RULES = [
    {
      type: 'knock',
      label: 'Batida (toc toc)',
      re: /\b(batidas?|toc|bater|vidro|janela)\b/i
    },
    {
      type: 'phone-ping',
      label: 'Alerta de celular',
      re: /\b(celular|mensagem|apitou|notifica[çc][ãa]o|ligou|tela|whatsapp)\b/i
    },
    {
      type: 'door-creak',
      label: 'Rangido de porta/armário',
      re: /\b(arm[áa]rio|guarda-roupa|porta|cortina|fresta|abriu|trancar|rang)/i
    },
    {
      type: 'thunder',
      label: 'Trovão / tempestade',
      re: /\b(trov[ãa]o|rel[âa]mpago|tempestade|piscaram|piscar|escura|escurid[ãa]o|tsunami|onda|mar|chuva)\b/i
    },
    {
      type: 'heartbeat',
      label: 'Coração batendo',
      re: /\b(congelou|congelei|p[âa]nico|tremendo|medo|cora[çc][ãa]o|desespero|nervos[oa])\b/i
    },
    {
      type: 'boom-scare',
      label: 'Impacto grave de susto',
      re: /\b(macabra|macabro|meia-noite|jamais|figura|p[áa]lida|p[áa]lido|sorriso|piscar|criatura|entidade|sussurrou|morreu|horr[íi]vel|morte|sangue|fantasma|monstro|segredo|terr[íi]vel)\b/i
    }
  ];

  /**
   * Detecta automaticamente todos os efeitos sonoros sincronizados com os timestamps exatos das palavras.
   */
  function detectSFXEvents(script, timeline, sceneBeats = null) {
    const events = [];
    const words = timeline && Array.isArray(timeline.words) ? timeline.words : [];
    const lastByType = {};
    let lastAnyTime = -10;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const raw = String(w.text || '').trim();
      if (!raw) continue;
      const t = Math.max(0.08, Number(w.start) || 0);

      for (const rule of SFX_RULES) {
        if (!rule.re.test(raw)) continue;
        const prevType = lastByType[rule.type] ?? -99;
        // Evita excesso de efeitos empilhados (mantém a narração sempre cristalina!)
        const minTypeGap = rule.type === 'boom-scare' ? 5.5 : 4.2;
        if (t - prevType < minTypeGap) continue;
        if (t - lastAnyTime < 1.8) continue;

        events.push({
          time: t,
          type: rule.type,
          label: rule.label,
          word: raw
        });
        lastByType[rule.type] = t;
        lastAnyTime = t;
        break;
      }
    }

    // Adiciona whoosh cinematográfico super suave nos cortes de cena (quando não há outro SFX perto)
    if (Array.isArray(sceneBeats) && sceneBeats.length > 1) {
      for (let i = 1; i < sceneBeats.length; i++) {
        const cutT = Number(sceneBeats[i].start) || 0;
        if (cutT < 1.5) continue;
        const hasNear = events.some((ev) => Math.abs(ev.time - cutT) < 1.4);
        if (!hasNear && i % 2 === 1) {
          events.push({
            time: cutT,
            type: 'whoosh',
            label: 'Corte cinematográfico',
            word: ''
          });
        }
      }
    }

    events.sort((a, b) => a.time - b.time);
    return events;
  }

  // ==================== SINTETIZADORES DE SFX CINEMATOGRÁFICOS ====================
  function triggerKnock(ctx, dest, when, vol, nodes) {
    const noiseBuf = getNoiseBuffer(ctx);
    [0, 0.27, 0.54].forEach((delay, idx) => {
      const t = when + delay;
      const hitVol = vol * (idx === 2 ? 0.95 : 0.82);

      // Corpo grave de batida no vidro/madeira
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 - idx * 8, t);
      osc.frequency.exponentialRampToValueAtTime(62, t + 0.09);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(hitVol * 0.85, t + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      osc.connect(og);
      og.connect(dest);
      osc.start(t);
      osc.stop(t + 0.15);
      nodes.push(osc);

      // Estalo seco no vidro
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.Q.value = 3.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(hitVol * 0.55, t + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      src.start(t, (idx * 0.3) % 1.5, 0.09);
      nodes.push(src);
    });
  }

  function triggerPhonePing(ctx, dest, when, vol, nodes) {
    // Duplo toque limpo de notificação de mensagem
    [[0, 987.77], [0.11, 1318.51]].forEach(([delay, freq]) => {
      const t = when + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.48, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.38);
      nodes.push(osc);
    });
  }

  function triggerDoorCreak(ctx, dest, when, vol, nodes) {
    const t = when;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.45);
    osc.frequency.exponentialRampToValueAtTime(195, t + 0.95);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28, t);
    lfoGain.gain.setValueAtTime(42, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(780, t);
    bp.Q.value = 5.5;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.38, t + 0.14);
    g.gain.setValueAtTime(vol * 0.32, t + 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);

    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    lfo.start(t);
    osc.start(t);
    lfo.stop(t + 1.1);
    osc.stop(t + 1.1);
    nodes.push(osc, lfo);
  }

  function triggerThunder(ctx, dest, when, vol, nodes) {
    const t = when;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(95, t + 1.9);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.72, t + 0.08);
    g.gain.exponentialRampToValueAtTime(vol * 0.32, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);

    src.connect(lp);
    lp.connect(g);
    g.connect(dest);
    src.start(t, 0, 2.2);
    nodes.push(src);
  }

  function triggerHeartbeat(ctx, dest, when, vol, nodes) {
    // 2 ciclos rápidos "tum-tum ... tum-tum"
    [0, 0.22, 0.82, 1.04].forEach((delay, idx) => {
      const t = when + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f0 = idx % 2 === 0 ? 74 : 58;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + 0.14);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * (idx % 2 === 0 ? 0.82 : 0.62), t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
      nodes.push(osc);
    });
  }

  function triggerBoomScare(ctx, dest, when, vol, nodes) {
    const t = when;
    // Impacto sub-grave cinematográfico (estilo trailer de terror)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 1.15);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.92, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 1.5);
    nodes.push(osc);

    // Impacto metálico sinistro suave por cima
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.Q.value = 2.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(vol * 0.34, t + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    src.start(t, 0.2, 0.6);
    nodes.push(src);
  }

  function triggerWhoosh(ctx, dest, when, vol, nodes) {
    const t = when;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220, t);
    bp.frequency.exponentialRampToValueAtTime(1100, t + 0.16);
    bp.frequency.exponentialRampToValueAtTime(260, t + 0.36);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol * 0.24, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(t, 0.5, 0.42);
    nodes.push(src);
  }

  function scheduleSingleSFX(ctx, dest, type, when, vol, nodes) {
    switch (type) {
      case 'knock': triggerKnock(ctx, dest, when, vol, nodes); break;
      case 'phone-ping': triggerPhonePing(ctx, dest, when, vol, nodes); break;
      case 'door-creak': triggerDoorCreak(ctx, dest, when, vol, nodes); break;
      case 'thunder': triggerThunder(ctx, dest, when, vol, nodes); break;
      case 'heartbeat': triggerHeartbeat(ctx, dest, when, vol, nodes); break;
      case 'boom-scare': triggerBoomScare(ctx, dest, when, vol, nodes); break;
      case 'whoosh': triggerWhoosh(ctx, dest, when, vol, nodes); break;
    }
  }

  /**
   * Agenda todos os efeitos sonoros sincronizados a partir de `offsetSec`.
   */
  function startSFXLayer(audioCtx, destination, events, { offsetSec = 0, volume = 0.65 } = {}) {
    if (!audioCtx || !destination || !Array.isArray(events) || events.length === 0 || volume <= 0.01) {
      return { stop() {} };
    }
    const now = audioCtx.currentTime;
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(Math.max(0, Math.min(1.0, volume)), now);
    master.connect(destination);

    const nodes = [];
    events.forEach((ev) => {
      const rel = ev.time - offsetSec;
      if (rel < -0.05) return;
      const when = now + Math.max(0.02, rel);
      scheduleSingleSFX(audioCtx, master, ev.type, when, 0.72, nodes);
    });

    return {
      stop() {
        try {
          master.gain.cancelScheduledValues(audioCtx.currentTime);
          master.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        } catch {}
        nodes.forEach((n) => {
          try { n.stop(); } catch {}
        });
        try { master.disconnect(); } catch {}
      }
    };
  }

  function playDemoSFX(audioCtx, volume = 0.7) {
    const now = audioCtx.currentTime;
    const nodes = [];
    triggerKnock(audioCtx, audioCtx.destination, now + 0.05, volume * 0.75, nodes);
    triggerPhonePing(audioCtx, audioCtx.destination, now + 0.95, volume * 0.75, nodes);
    triggerBoomScare(audioCtx, audioCtx.destination, now + 1.65, volume * 0.85, nodes);
  }

  window.StudioSFX = {
    detectSFXEvents,
    startSFXLayer,
    playDemoSFX
  };
})();
