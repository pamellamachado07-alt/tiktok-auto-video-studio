/**
 * TikTok Auto-Video Studio — Modo 3: Cenas Cinematográficas por IA (100% Grátis)
 * Analisa cada frase do roteiro em português, cria um storyboard com prompts cinematográficos
 * sob medida, gera imagens HD verticais 9:16 via /api/ai-image (gratuito) e aplica movimento
 * de câmera + efeitos atmosféricos em tempo real (chuva, poeira, relâmpago, tensão).
 */
(function () {
  const STYLES = [
    {
      id: 'pixar-dark',
      name: '🎬 Animação 3D Pixar Sombria (Viral)',
      suffix: '3D Pixar Disney stylized cinematic animation movie still, expressive 3D character, dramatic volumetric lighting, rich textures, Unreal Engine 5 Octane render, ultra crisp 8k, vertical 9:16 framing, no text, no subtitles, no watermark'
    },
    {
      id: 'horror-cinema',
      name: '👻 Terror Cinemático Realista (Filme 8K)',
      suffix: 'A24 atmospheric horror movie still, hyper-realistic 8k cinema camera, dramatic shadows, eerie moonlight and volumetric mist, suspenseful film grading, vertical 9:16 composition, no text, no subtitles, no watermark'
    },
    {
      id: 'roblox-hd',
      name: '🧱 Diorama 3D Estilizado HD (Blender Pro)',
      suffix: 'high-end stylized 3D cartoon diorama render in Blender Cycles, expressive stylized blocky character with glossy eyes, vibrant global illumination, cinematic depth of field, 4k sharp render, vertical 9:16, no text, no watermark'
    },
    {
      id: 'anime-dark',
      name: '🎌 Anime Dark Cinematográfico',
      suffix: 'high-budget dark cinematic anime movie frame, dramatic Makoto Shinkai atmospheric lighting, vivid shadows, haunting mystery mood, sharp anime illustration, vertical 9:16, no text, no subtitles, no watermark'
    }
  ];

  function getStyles() {
    return STYLES;
  }

  function getStyleById(id) {
    return STYLES.find((s) => s.id === id) || STYLES[0];
  }

  function detectProtagonist(script) {
    const isFemale =
      window.StudioTTS && typeof window.StudioTTS.detectScriptGender === 'function'
        ? window.StudioTTS.detectScriptGender(script) === 'female'
        : false;
    return isFemale
      ? 'a young Brazilian woman with dark wavy hair wearing a dark blue hoodie'
      : 'a young Brazilian man with short dark hair wearing a navy blue hoodie';
  }

  /**
   * Converte o trecho em português em uma descrição visual cinematográfica rica em inglês,
   * variando enquadramentos automaticamente para manter cortes rápidos super dinâmicos.
   */
  const CAMERA_ANGLES = [
    'dramatic wide cinematic shot',
    'tense medium close-up shot',
    'suspenseful over-the-shoulder angle',
    'cinematic low-angle shot',
    'intense close-up portrait framing',
    'atmospheric side-angle shot'
  ];

  function buildVisualPrompt(ptText, protagonist, isHorrorStory, progress, styleObj, sceneIdx = 0) {
    const s = String(ptText || '').toLowerCase();
    const angle = CAMERA_ANGLES[sceneIdx % CAMERA_ANGLES.length];
    let sceneDesc = '';
    let vfx = 'dust';
    let motion = sceneIdx % 2 === 0 ? 'zoom-in' : 'pan-right';

    if (/durante o dia|manhã|manha|sol|colorid|viaduto|vizinhos simpátic/.test(s)) {
      sceneDesc = `Wide cinematic establishing shot of ${protagonist} walking along a charming sunny Brazilian suburban street with colorful painted houses, lush green trees, cars passing under a concrete overpass bridge, bright blue sky with soft clouds`;
      vfx = 'none';
      motion = 'zoom-in';
    } else if (/armário|armario|guarda-roupa|lado de dentro/.test(s)) {
      sceneDesc = `Terrifying dramatic close-up inside a dark moonlit bedroom, a wooden wardrobe closet door slowly creaking slightly ajar, pitch black gap inside revealing two eerie faint glowing eyes staring out in the darkness, dramatic cold blue and faint crimson rim lighting, pure suspense`;
      vfx = 'horror-red';
      motion = 'dramatic-push';
    } else if (/morreu|três anos|tres anos|horrível|horrivel|lembrei/.test(s)) {
      sceneDesc = `Haunting dramatic close-up of ${protagonist} pale with pure shock in a dimly lit bedroom, eyes wide open realizing a chilling truth, cold blue shadows and eerie vignette behind, framed old family photo blurred on nightstand`;
      vfx = 'horror-red';
      motion = 'dramatic-push';
    } else if (/celular|mensagem|apitou|tela|mãe|mae/.test(s)) {
      sceneDesc = `${angle} of ${protagonist} sitting on a bed in a pitch dark bedroom at midnight, face illuminated by the eerie blue glow of a smartphone screen held in trembling hands, wide shocked terrified eyes, deep bedroom shadows behind`;
      vfx = 'dust';
      motion = 'zoom-in';
    } else if (/figura|pálid|palid|sorriso|sem piscar|criatura|entidade|monstro|vulto|rosto|própria voz|propria voz/.test(s)) {
      sceneDesc = sceneIdx % 2 === 0
        ? `Bone-chilling horror reveal shot, an unnaturally tall gaunt pale shadow figure in a dark coat standing beneath a flickering foggy streetlamp at midnight, hollow dark eyes and an unsettling wide eerie smile staring straight ahead through dark mist, dramatic red and cold blue rim lighting`
        : `Extreme haunting close-up of a terrifying pale shadowy creature face emerging from dense dark midnight fog, hollow dark eyes with tiny white pinpoints and an impossible eerie grin, dramatic crimson and moonlight rim lighting`;
      vfx = 'horror-red';
      motion = 'dramatic-push';
    } else if (/janela|vidro|cortina|fresta|batidas|toc, toc/.test(s)) {
      sceneDesc = `${angle} of ${protagonist} trembling inside a dark bedroom peeking cautiously through slightly parted window curtains at midnight, misty dark street outside the glass window with a faint shadowy silhouette lurking near a flickering streetlamp, eerie moonlight beams`;
      vfx = 'rain-night';
      motion = 'dramatic-push';
    } else if (/poste|piscaram|piscar|rua inteira|escura|meia-noite|regra|silêncio|silencio/.test(s)) {
      sceneDesc = `${angle} of a deserted quiet suburban street at midnight, old streetlamps flickering in thick rolling mist, dark silhouettes of houses with unlit windows, ${protagonist} standing alone on the wet sidewalk looking back nervously, full moon in dark cloudy sky`;
      vfx = 'rain-night';
      motion = 'pan-right';
    } else if (/corri|trancar|porta|congelei|pânico|panico|tremend/.test(s)) {
      sceneDesc = `Dramatic intense close-up of ${protagonist} frozen in absolute terror inside a dimly lit dark bedroom hallway, hand gripping a wooden door handle, sweating face with wide horrified eyes looking toward a dark doorway, dramatic shadows and cinematic tension`;
      vfx = 'horror-red';
      motion = 'zoom-out';
    } else if (/tsunami|onda|mar|praia|oceano|água|agua/.test(s)) {
      sceneDesc = `Epic dramatic wide shot of a towering dark ocean wave rising on the horizon near a coastal town under stormy dark clouds, dramatic sea spray and cinematic scale`;
      vfx = 'rain-night';
      motion = 'zoom-out';
    } else if (/floresta|mata|árvore|arvore|estrada|trilha/.test(s)) {
      sceneDesc = `Mysterious misty dark forest path at twilight with towering silhouetted trees, ${protagonist} walking carefully with a flashlight beam cutting through dense fog`;
      vfx = 'dust';
      motion = 'zoom-in';
    } else if (/escola|corredor|hospital|quarto|casa|sala/.test(s)) {
      sceneDesc = `${angle} of ${protagonist} inside a dimly lit quiet room at night, dramatic shadows stretching across wooden floor, moody window light`;
      vfx = 'dust';
      motion = 'pan-left';
    } else if (isHorrorStory || progress > 0.35) {
      sceneDesc = `${angle} of ${protagonist} in a shadowy foggy neighborhood at night, mysterious flickering streetlamp light, haunting eerie atmosphere`;
      vfx = 'rain-night';
      motion = sceneIdx % 2 === 0 ? 'zoom-in' : 'pan-right';
    } else {
      sceneDesc = `${angle} featuring ${protagonist} in an atmospheric detailed city neighborhood at golden hour, expressive emotion, rich depth of field`;
      vfx = 'none';
      motion = 'zoom-in';
    }

    return {
      prompt: `${sceneDesc}, ${styleObj.suffix}`,
      vfx,
      motion
    };
  }

  /**
   * Divide o roteiro em cenas cinematográficas sincronizadas:
   * - pace='fast' (padrão viral): 11 a 14 cenas trocando a cada ~4-5 segundos!
   * - pace='normal': 7 a 8 cenas trocando a cada ~8 segundos.
   */
  function planScenes(script, timeline, styleId = 'pixar-dark', pace = 'fast') {
    const clean = String(script || '').replace(/\r\n/g, '\n').trim();
    const totalDur = (timeline && timeline.totalDuration) || 40;
    const speechDur = (timeline && timeline.speechDuration) || totalDur;
    const styleObj = getStyleById(styleId);
    const protagonist = detectProtagonist(clean);
    const fullLower = clean.toLowerCase();
    const isHorrorStory = /meia-noite|macabr|terror|sombri|escur|assust|sussurr|rosto|pálid|palid|vulto|morte|fantasma|monstro|batidas|armário|armario|escondid/.test(fullLower);

    const rawSentences = (clean.match(/[^.!?\n]+[.!?…]*/g) || [clean])
      .map((s) => s.trim())
      .filter(Boolean);

    const isFast = pace !== 'normal';
    const secPerScene = isFast ? 4.8 : 8.2;
    const maxScenes = isFast ? 14 : 8;
    const minScenes = isFast ? Math.min(rawSentences.length, 6) : Math.min(rawSentences.length, 4);
    const desiredCount = Math.max(minScenes, Math.min(maxScenes, Math.round(speechDur / secPerScene)));

    // Expande frases muito longas por vírgula se precisarmos de mais cenas para manter o ritmo de 4-5s!
    let atomicUnits = [];
    rawSentences.forEach((sent) => {
      const words = sent.split(/\s+/).filter(Boolean);
      if (isFast && words.length >= 22 && sent.includes(',')) {
        const mid = Math.floor(sent.length / 2);
        const commaIdx = sent.indexOf(',', Math.floor(mid * 0.65));
        if (commaIdx > 12 && commaIdx < sent.length - 12) {
          atomicUnits.push(sent.slice(0, commaIdx + 1).trim());
          atomicUnits.push(sent.slice(commaIdx + 1).trim());
          return;
        }
      }
      atomicUnits.push(sent);
    });

    let groups = [];
    if (atomicUnits.length <= desiredCount) {
      groups = atomicUnits;
    } else {
      for (let i = 0; i < desiredCount; i++) {
        const a = Math.floor((i * atomicUnits.length) / desiredCount);
        const b = Math.floor(((i + 1) * atomicUnits.length) / desiredCount);
        const joined = atomicUnits.slice(a, Math.max(a + 1, b)).join(' ').trim();
        if (joined) groups.push(joined);
      }
    }
    if (groups.length === 0) groups = ['Uma história misteriosa começa na cidade.'];

    const weights = groups.map((g) => Math.max(4, g.split(/\s+/).length));
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    let cursor = 0;

    return groups.map((ptText, idx) => {
      const dur = (weights[idx] / sumW) * speechDur;
      const start = cursor;
      const end = idx === groups.length - 1 ? totalDur + 1 : cursor + dur;
      cursor += dur;
      const progress = idx / Math.max(1, groups.length - 1);
      const spec = buildVisualPrompt(ptText, protagonist, isHorrorStory, progress, styleObj, idx);
      return {
        index: idx,
        ptText,
        start,
        end,
        prompt: spec.prompt,
        vfx: spec.vfx,
        motion: spec.motion,
        seed: 1000 + idx * 7919 + (clean.length % 997),
        img: null,
        dataUrl: '',
        provider: '',
        status: 'pending'
      };
    });
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Falha ao decodificar imagem gerada'));
      img.src = dataUrl;
    });
  }

  async function generateSingleScene(beat, prefs) {
    const apiEndpoint = (typeof window !== 'undefined' && (window.location.protocol === 'file:' || !window.location.host)) ? 'http://localhost:3000/api/ai-image' : '/api/ai-image';
    const res = await fetch(apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: beat.prompt,
        width: 768,
        height: 1344,
        seed: beat.seed,
        geminiKey: (prefs && prefs.aiGeminiKey) || '',
        hfKey: (prefs && prefs.aiHfKey) || ''
      })
    });

    if (!res.ok) {
      let msg = 'Erro HTTP ' + res.status;
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) msg = errJson.error;
      } catch {}
      throw new Error(msg);
    }

    const data = await res.json();
    if (!data || !data.imageBase64) {
      throw new Error('Servidor não retornou imagem.');
    }
    const dataUrl = `data:${data.mimeType || 'image/jpeg'};base64,${data.imageBase64}`;
    const img = await loadImageFromDataUrl(dataUrl);
    beat.img = img;
    beat.dataUrl = dataUrl;
    beat.provider = data.provider || 'free-ai';
    beat.status = 'ready';
    return beat;
  }

  async function generateAllScenes(beats, prefs, onProgress) {
    let done = 0;
    const total = beats.length;
    const concurrency = 2;
    let cursor = 0;

    async function worker() {
      while (cursor < total) {
        const myIdx = cursor++;
        const beat = beats[myIdx];
        if (beat.img && beat.status === 'ready') {
          done++;
          if (onProgress) onProgress(done, total, beat);
          continue;
        }
        beat.status = 'generating';
        if (onProgress) onProgress(done, total, beat);
        if (myIdx > 0) await new Promise((r) => setTimeout(r, 250));
        try {
          await generateSingleScene(beat, prefs);
        } catch (err) {
          console.warn(`Cena IA #${myIdx + 1} falhou, tentando novamente...`, err);
          await new Promise((r) => setTimeout(r, 700));
          try {
            beat.seed += 1337;
            await generateSingleScene(beat, prefs);
          } catch (err2) {
            beat.status = 'error';
            beat.error = err2.message;
          }
        }
        done++;
        if (onProgress) onProgress(done, total, beat);
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
    return beats;
  }

  /**
   * Desenha a cena IA ativa com movimento cinematográfico suave (Ken Burns 3D), crossfade e VFX ao vivo!
   */
  function drawImageWithMotion(ctx, img, width, height, progress, motion, alpha, timeSec) {
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const srcW = img.naturalWidth || img.width || 768;
    const srcH = img.naturalHeight || img.height || 1344;
    const baseScale = Math.max(width / srcW, height / srcH);
    const t = Math.max(0, Math.min(1, progress));
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    let zoom = 1.0 + 0.14 * eased;
    let panX = 0;
    let panY = 0;

    if (motion === 'dramatic-push') {
      zoom = 1.02 + 0.22 * eased;
      panY = -18 * eased;
    } else if (motion === 'zoom-out') {
      zoom = 1.18 - 0.14 * eased;
    } else if (motion === 'pan-right') {
      zoom = 1.14;
      panX = (eased - 0.5) * 85;
    } else if (motion === 'pan-left') {
      zoom = 1.14;
      panX = (0.5 - eased) * 85;
    } else {
      zoom = 1.0 + 0.14 * eased;
    }

    // Respiração suave de câmera cinematográfica (handheld)
    const breathX = Math.sin(timeSec * 1.4) * 5;
    const breathY = Math.cos(timeSec * 1.1) * 5;

    const drawW = srcW * baseScale * zoom;
    const drawH = srcH * baseScale * zoom;
    const dx = (width - drawW) / 2 + panX + breathX;
    const dy = (height - drawH) / 2 + panY + breathY;

    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  }

  function drawSceneVFX(ctx, width, height, timeSec, vfx) {
    ctx.save();
    if (vfx === 'rain-night') {
      // Gotas finas de chuva em tempo real + relâmpago raro sutil
      ctx.strokeStyle = 'rgba(200, 228, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 65; i++) {
        const x = ((i * 197 + timeSec * 160) % (width + 200)) - 100;
        const y = ((i * 313 + timeSec * 1350) % (height + 160)) - 80;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 14, y + 48);
      }
      ctx.stroke();

      const lightning = Math.sin(timeSec * 3.7) * Math.sin(timeSec * 11.3);
      if (lightning > 0.96) {
        ctx.fillStyle = 'rgba(210, 232, 255, 0.16)';
        ctx.fillRect(0, 0, width, height);
      }
    } else if (vfx === 'horror-red') {
      // Partículas sombrias + pulso avermelhado sinistro nas bordas
      const pulse = 0.14 + Math.sin(timeSec * 4.2) * 0.06;
      const rg = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, height * 0.72);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, `rgba(140, 8, 28, ${pulse.toFixed(3)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(255, 190, 190, 0.28)';
      for (let i = 0; i < 24; i++) {
        const x = ((i * 173 + Math.sin(timeSec * 0.8 + i) * 45) % width + width) % width;
        const y = (((i * 251 - timeSec * 42) % height) + height) % height;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (vfx === 'dust') {
      ctx.fillStyle = 'rgba(220, 235, 255, 0.22)';
      for (let i = 0; i < 22; i++) {
        const x = ((i * 191 + Math.sin(timeSec * 0.6 + i) * 35) % width + width) % width;
        const y = (((i * 227 - timeSec * 24) % height) + height) % height;
        ctx.beginPath();
        ctx.arc(x, y, 1.8 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Vinheta cinematográfica limpa
    const vg = ctx.createRadialGradient(width / 2, height / 2, width * 0.34, width / 2, height / 2, height * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4, 6, 14, 0.44)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function drawAISceneFrame(ctx, width, height, timeSec, beats) {
    if (!Array.isArray(beats) || beats.length === 0) return false;
    const readyBeats = beats.filter((b) => b && b.img);
    if (readyBeats.length === 0) return false;

    let activeIdx = 0;
    for (let i = 0; i < beats.length; i++) {
      if (timeSec >= beats[i].start && timeSec < beats[i].end) {
        activeIdx = i;
        break;
      }
      if (i === beats.length - 1 && timeSec >= beats[i].start) {
        activeIdx = i;
      }
    }

    let beat = beats[activeIdx];
    if (!beat || !beat.img) {
      beat = readyBeats[activeIdx % readyBeats.length];
    }

    const dur = Math.max(0.8, beat.end - beat.start);
    const localT = Math.max(0, timeSec - beat.start);
    const progress = Math.max(0, Math.min(1, localT / dur));

    drawImageWithMotion(ctx, beat.img, width, height, progress, beat.motion, 1.0, timeSec);

    // Crossfade cinematográfico ágil (0.38s) para ritmo viral de cortes rápidos!
    const fadeWindow = 0.38;
    const timeLeft = dur - localT;
    if (timeLeft < fadeWindow && activeIdx + 1 < beats.length && beats[activeIdx + 1].img) {
      const nextBeat = beats[activeIdx + 1];
      const fadeAlpha = Math.max(0, Math.min(1, 1 - timeLeft / fadeWindow));
      drawImageWithMotion(ctx, nextBeat.img, width, height, 0.02 * fadeAlpha, nextBeat.motion, fadeAlpha, timeSec);
    }

    // Micro flash cinematográfico no início de cenas de impacto/terror
    if (localT < 0.16 && activeIdx > 0 && beat.vfx === 'horror-red') {
      ctx.save();
      ctx.fillStyle = `rgba(255, 235, 235, ${((1 - localT / 0.16) * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    drawSceneVFX(ctx, width, height, timeSec, beat.vfx);
    return true;
  }

  window.StudioAIScenes = {
    getStyles,
    getStyleById,
    planScenes,
    generateSingleScene,
    generateAllScenes,
    drawAISceneFrame
  };
})();
