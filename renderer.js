/**
 * TikTok Auto-Video Studio — 1080x1920 Canvas Renderer & MediaRecorder Exporter
 * Compõe: Fundos aleatórios com Ken Burns + Crossfade, Overlay escuro, Logo fixa,
 * Legendas dinâmicas estilo TikTok e exportação MP4/WebM sincronizada com duração exata.
 */
(function () {
  const WIDTH = 1080;
  const HEIGHT = 1920;
  const CROSSFADE_SEC = 0.7;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickBestMimeType() {
    if (typeof MediaRecorder === 'undefined') {
      return { mimeType: '', ext: 'webm' };
    }
    const candidates = [
      { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
      { mimeType: 'video/mp4', ext: 'mp4' },
      { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mimeType: 'video/webm', ext: 'webm' }
    ];
    for (const c of candidates) {
      try {
        if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
      } catch {}
    }
    return { mimeType: '', ext: 'webm' };
  }

  function loadImageFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => resolve({ el: img, url, type: 'image', width: img.naturalWidth || 1080, height: img.naturalHeight || 1920 });
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Erro ao carregar imagem'));
      };
      img.src = url;
    });
  }

  const remoteVideoBlobCache = new Map();

  async function loadVideoFromRemoteUrl(videoUrl) {
    const isImg = /\.(jpg|jpeg|png|webp)($|\?)/i.test(videoUrl) || videoUrl.startsWith('data:image');
    let blob = remoteVideoBlobCache.get(videoUrl);
    if (!blob) {
      const res = await fetch(videoUrl);
      if (!res.ok) throw new Error('Falha ao baixar mídia de fundo (' + res.status + ')');
      blob = await res.blob();
      remoteVideoBlobCache.set(videoUrl, blob);
    }
    return isImg ? loadImageFromBlob(blob) : loadVideoFromBlob(blob);
  }

  function loadVideoFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve({
          el: video,
          url,
          type: 'video',
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720
        });
      };

      video.onloadeddata = finish;
      video.oncanplay = finish;
      video.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Erro ao carregar vídeo de fundo'));
      };
      setTimeout(finish, 6000);
      video.src = url;
    });
  }

  function makeMotionSpec(index) {
    const zoomIn = index % 2 === 0;
    const panXDir = (index % 3) - 1; // -1, 0, 1
    const panYDir = ((index + 1) % 3) - 1;
    return { zoomIn, panXDir, panYDir };
  }

  /**
   * Carrega cenas aleatórias (uploads + vídeos animados pré-definidos) + logo fixa em memória.
   */
  async function loadSceneAssets(backgroundRecords, logoRecord, prefs) {
    const loadedScenes = [];
    const use3D = !!(prefs && prefs.enable3DMode && window.Studio3D && window.Studio3D.isAvailable());
    const useAI = !!(prefs && prefs.enableAIScenes && window.StudioAIScenes);

    if (!use3D && !useAI) {
      const uploadedItems = (backgroundRecords || []).map((rec) => ({ kind: 'upload', rec }));
      const presetItems =
        window.StudioPresetBGs && Array.isArray(prefs.enabledPresetBgs)
          ? window.StudioPresetBGs.getEnabled(prefs.enabledPresetBgs).map((p) => ({ kind: 'preset', preset: p }))
          : window.StudioPresetBGs
          ? window.StudioPresetBGs.getEnabled().map((p) => ({ kind: 'preset', preset: p }))
          : [];

      const pool = shuffle([...uploadedItems, ...presetItems]);

      const selected =
        pool.length === 0
          ? []
          : prefs.bgMode === 'single-random'
          ? [pool[0]]
          : pool.slice(0, Math.min(pool.length, 6));

      // Carrega cenas em paralelo para máxima velocidade
      const tasks = selected.map(async (entry, i) => {
        try {
          if (entry.kind === 'preset') {
            if (entry.preset.videoUrl) {
              const asset = await loadVideoFromRemoteUrl(entry.preset.videoUrl);
              asset.id = entry.preset.id;
              asset.name = entry.preset.name;
              asset.motion = makeMotionSpec(i);
              return asset;
            }
            if (typeof entry.preset.draw === 'function') {
              return {
                id: entry.preset.id,
                name: entry.preset.name,
                type: 'preset-video',
                draw: entry.preset.draw,
                motion: makeMotionSpec(i)
              };
            }
          } else {
            const rec = entry.rec;
            const asset = rec.type === 'video'
              ? await loadVideoFromBlob(rec.blob)
              : await loadImageFromBlob(rec.blob);
            asset.id = rec.id;
            asset.name = rec.name;
            asset.motion = makeMotionSpec(i);
            return asset;
          }
        } catch (err) {
          console.warn('Falha ao carregar cena:', entry, err);
        }
        return null;
      });

      const resolved = await Promise.all(tasks);
      resolved.forEach((item) => {
        if (item) loadedScenes.push(item);
      });
    }

    let loadedLogo = null;
    if (logoRecord && logoRecord.blob) {
      try {
        loadedLogo = await loadImageFromBlob(logoRecord.blob);
      } catch {}
    }

    return {
      scenes: loadedScenes,
      logo: loadedLogo,
      playVideos() {
        loadedScenes.forEach((s) => {
          if (s.type === 'video') {
            s.el.play().catch(() => {});
          }
        });
      },
      pauseVideos() {
        loadedScenes.forEach((s) => {
          if (s.type === 'video') {
            try { s.el.pause(); } catch {}
          }
        });
      },
      resetVideos() {
        loadedScenes.forEach((s) => {
          if (s.type === 'video') {
            try { s.el.currentTime = Math.min(0.25, (s.el.duration || 1) * 0.05); } catch {}
          }
        });
      },
      dispose() {
        loadedScenes.forEach((s) => {
          if (s.type === 'video') {
            try { s.el.pause(); s.el.src = ''; } catch {}
          }
          if (s.url) URL.revokeObjectURL(s.url);
        });
        if (loadedLogo && loadedLogo.url) URL.revokeObjectURL(loadedLogo.url);
      }
    };
  }

  let crossfadeCanvas = null;
  function getCrossfadeCanvas() {
    if (!crossfadeCanvas) {
      crossfadeCanvas = document.createElement('canvas');
      crossfadeCanvas.width = WIDTH;
      crossfadeCanvas.height = HEIGHT;
    }
    return crossfadeCanvas;
  }

  /**
   * Desenha uma imagem, vídeo enviado ou vídeo animado pré-definido em 1080x1920.
   */
  function drawMediaKenBurns(ctx, media, sceneProgress, strength, alpha, timeSec = 0) {
    if (media.type === 'preset-video' && typeof media.draw === 'function') {
      if (alpha >= 0.99) {
        ctx.save();
        media.draw(ctx, WIDTH, HEIGHT, timeSec);
        ctx.restore();
      } else {
        const off = getCrossfadeCanvas();
        const offCtx = off.getContext('2d');
        offCtx.clearRect(0, 0, WIDTH, HEIGHT);
        media.draw(offCtx, WIDTH, HEIGHT, timeSec);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.drawImage(off, 0, 0);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    const srcW = media.width || 1080;
    const srcH = media.height || 1920;
    const baseScale = Math.max(WIDTH / srcW, HEIGHT / srcH);

    const k = Math.max(0, Math.min(0.28, Number(strength) || 0.12));
    const t = Math.max(0, Math.min(1, sceneProgress));
    // Smooth ease-in-out
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const zoom = media.motion.zoomIn
      ? 1 + k * eased
      : 1 + k * (1 - eased);

    const drawW = srcW * baseScale * zoom;
    const drawH = srcH * baseScale * zoom;

    const maxShiftX = Math.max(0, (drawW - WIDTH) * 0.42);
    const maxShiftY = Math.max(0, (drawH - HEIGHT) * 0.42);

    const offsetX = media.motion.panXDir * maxShiftX * (eased - 0.5);
    const offsetY = media.motion.panYDir * maxShiftY * (eased - 0.5);

    const dx = (WIDTH - drawW) / 2 + offsetX;
    const dy = (HEIGHT - drawH) / 2 + offsetY;

    ctx.drawImage(media.el, dx, dy, drawW, drawH);
    ctx.restore();
  }

  function drawFallbackBackground(ctx, timeSec) {
    const phase = timeSec * 0.28;
    const g = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    g.addColorStop(0, '#090b16');
    g.addColorStop(0.5, '#191233');
    g.addColorStop(1, '#081826');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const orb1x = 540 + Math.cos(phase) * 220;
    const orb1y = 580 + Math.sin(phase * 0.8) * 180;
    const rg1 = ctx.createRadialGradient(orb1x, orb1y, 30, orb1x, orb1y, 460);
    rg1.addColorStop(0, 'rgba(0, 242, 234, 0.35)');
    rg1.addColorStop(1, 'rgba(0, 242, 234, 0)');
    ctx.fillStyle = rg1;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const orb2x = 540 + Math.sin(phase * 0.9) * 240;
    const orb2y = 1360 + Math.cos(phase * 0.7) * 180;
    const rg2 = ctx.createRadialGradient(orb2x, orb2y, 30, orb2x, orb2y, 480);
    rg2.addColorStop(0, 'rgba(255, 0, 80, 0.32)');
    rg2.addColorStop(1, 'rgba(255, 0, 80, 0)');
    ctx.fillStyle = rg2;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  function drawLogo(ctx, logo, prefs) {
    if (!logo || !logo.el) return;
    const sizePct = Math.max(8, Math.min(55, Number(prefs.logoSize) || 22));
    const opacity = Math.max(0.05, Math.min(1, (Number(prefs.logoOpacity) || 90) / 100));

    const targetW = WIDTH * (sizePct / 100);
    const ratio = (logo.height || 100) / (logo.width || 100);
    const targetH = targetW * ratio;

    const padX = 56;
    const padTop = 135;
    const padBottom = 230;

    let x = (WIDTH - targetW) / 2;
    let y = padTop;

    switch (prefs.logoPosition) {
      case 'top-left':
        x = padX; y = padTop; break;
      case 'top-center':
        x = (WIDTH - targetW) / 2; y = padTop; break;
      case 'top-right':
        x = WIDTH - targetW - padX; y = padTop; break;
      case 'bottom-left':
        x = padX; y = HEIGHT - targetH - padBottom; break;
      case 'bottom-center':
        x = (WIDTH - targetW) / 2; y = HEIGHT - targetH - padBottom; break;
      case 'bottom-right':
        x = WIDTH - targetW - padX; y = HEIGHT - targetH - padBottom; break;
      default:
        x = (WIDTH - targetW) / 2; y = padTop;
    }

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 16;
    ctx.drawImage(logo.el, x, y, targetW, targetH);
    ctx.restore();
  }

  function resolveActiveSubtitle(timeline, timeSec, forcedWordIndex) {
    if (!timeline || !timeline.chunks || timeline.chunks.length === 0) return null;

    if (typeof forcedWordIndex === 'number' && forcedWordIndex >= 0) {
      for (const chunk of timeline.chunks) {
        const w = chunk.words.find((item) => item.index === forcedWordIndex);
        if (w) return { chunk, activeWord: w, wordProgress: 0.4 };
      }
      // Se já passou do último índice, mantém último chunk no finalzinho
      const lastChunk = timeline.chunks[timeline.chunks.length - 1];
      return { chunk: lastChunk, activeWord: lastChunk.words[lastChunk.words.length - 1], wordProgress: 1 };
    }

    if (timeSec < 0) return null;
    if (timeSec > timeline.speechDuration + 0.35) return null;

    for (let i = 0; i < timeline.chunks.length; i++) {
      const chunk = timeline.chunks[i];
      const nextStart = i < timeline.chunks.length - 1 ? timeline.chunks[i + 1].start : timeline.speechDuration + 0.35;
      if (timeSec >= chunk.start && timeSec <= nextStart) {
        let activeWord = chunk.words[chunk.words.length - 1];
        for (const w of chunk.words) {
          if (timeSec >= w.start && timeSec <= w.end) {
            activeWord = w;
            break;
          }
          if (timeSec < w.start) {
            activeWord = w;
            break;
          }
        }
        const wordDur = Math.max(0.05, activeWord.end - activeWord.start);
        const wordProgress = Math.max(0, Math.min(1, (timeSec - activeWord.start) / wordDur));
        return { chunk, activeWord, wordProgress };
      }
    }

    return null;
  }

  /**
   * Renderiza legendas dinâmicas estilo TikTok (2-4 palavras, fonte bold, borda preta e destaque na palavra falada).
   */
  function drawDynamicSubtitles(ctx, timeline, timeSec, forcedWordIndex, prefs) {
    const active = resolveActiveSubtitle(timeline, timeSec, forcedWordIndex);
    if (!active) return;

    const { chunk, activeWord, wordProgress } = active;
    const fontSize = Math.max(44, Math.min(120, Number(prefs.subtitleSize) || 82));
    const outline = Math.max(4, Math.min(26, Number(prefs.subtitleOutline) || 14));
    const highlightColor = prefs.subtitleHighlight || '#facc15';
    const uppercase = prefs.subtitleUppercase !== false;
    const centerY = HEIGHT * ((Number(prefs.subtitlePositionY) || 52) / 100);
    const maxLineWidth = WIDTH - 150; // 930px área segura

    ctx.save();
    ctx.font = `900 ${fontSize}px 'Montserrat', 'Poppins', 'Arial Black', Impact, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const spaceWidth = Math.max(ctx.measureText(' ').width * 1.35, 24);

    // Mede palavras e quebra em 1 ou 2 linhas balanceadas se necessário
    const measured = chunk.words.map((w) => {
      const display = uppercase ? w.text.toUpperCase() : w.text;
      return {
        word: w,
        display,
        width: ctx.measureText(display).width
      };
    });

    const lines = [];
    let currentLine = [];
    let currentLineW = 0;

    for (const item of measured) {
      const addedW = currentLine.length === 0 ? item.width : spaceWidth + item.width;
      if (currentLine.length > 0 && currentLineW + addedW > maxLineWidth) {
        lines.push({ items: currentLine, totalW: currentLineW });
        currentLine = [item];
        currentLineW = item.width;
      } else {
        currentLine.push(item);
        currentLineW += addedW;
      }
    }
    if (currentLine.length > 0) {
      lines.push({ items: currentLine, totalW: currentLineW });
    }

    const lineHeight = fontSize * 1.28;
    const blockHeight = lines.length * lineHeight;
    const startY = centerY - blockHeight / 2 + lineHeight / 2;

    // Moldura estilo documentário [ ... ] se ativado ou padrão
    if (prefs.subtitleStyle === 'documentary' || prefs.documentaryBox !== false) {
      const maxLineW = Math.max(...lines.map((l) => l.totalW));
      const cardW = Math.min(WIDTH - 100, maxLineW + 140);
      const cardH = blockHeight + 54;
      const cardX = (WIDTH - cardW) / 2;
      const cardY = centerY - cardH / 2;

      ctx.save();
      ctx.fillStyle = 'rgba(6, 10, 18, 0.82)';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 14);
      ctx.fill();

      // Colchetes técnicos [ e ]
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3.5;
      
      // Colchete esquerdo [
      ctx.beginPath();
      ctx.moveTo(cardX + 28, cardY + 14);
      ctx.lineTo(cardX + 14, cardY + 14);
      ctx.lineTo(cardX + 14, cardY + cardH - 14);
      ctx.lineTo(cardX + 28, cardY + cardH - 14);
      ctx.stroke();

      // Colchete direito ]
      ctx.beginPath();
      ctx.moveTo(cardX + cardW - 28, cardY + 14);
      ctx.lineTo(cardX + cardW - 14, cardY + 14);
      ctx.lineTo(cardX + cardW - 14, cardY + cardH - 14);
      ctx.lineTo(cardX + cardW - 28, cardY + cardH - 14);
      ctx.stroke();
      ctx.restore();
    }

    // Animação sutil de pop na palavra ativa
    const popEase = wordProgress < 0.25 ? 1 + 0.13 * (wordProgress / 0.25) : 1.13 - 0.05 * ((wordProgress - 0.25) / 0.75);

    lines.forEach((line, lIdx) => {
      const y = startY + lIdx * lineHeight;
      let cursorX = (WIDTH - line.totalW) / 2;

      line.items.forEach((item) => {
        const wordCenterX = cursorX + item.width / 2;
        const isActive = activeWord && item.word.index === activeWord.index;

        ctx.save();
        ctx.translate(wordCenterX, y);
        if (isActive) {
          ctx.scale(popEase, popEase);
        }

        // Sombra projetada para alto contraste
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 6;

        // Contorno preto grosso (outline estilo TikTok)
        ctx.lineWidth = outline;
        ctx.strokeStyle = '#000000';
        ctx.strokeText(item.display, 0, 0);

        // Preenchimento (destaque na palavra falada)
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = isActive ? highlightColor : '#ffffff';
        ctx.fillText(item.display, 0, 0);

        ctx.restore();
        cursorX += item.width + spaceWidth;
      });
    });

    ctx.restore();
  }

  function drawSafeZonesGuide(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 242, 234, 0.45)';
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 120, WIDTH - 96, HEIGHT - 340);

    // Zona dos botões laterais do TikTok (direita)
    ctx.fillStyle = 'rgba(255, 0, 80, 0.12)';
    ctx.fillRect(WIDTH - 150, HEIGHT - 820, 140, 560);
    // Zona inferior da legenda nativa do TikTok
    ctx.fillRect(0, HEIGHT - 220, WIDTH, 220);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '600 22px Inter, sans-serif';
    ctx.fillText('ÁREA SEGURA TIKTOK (NÃO SAI NO VÍDEO)', 64, 152);
    ctx.restore();
  }

  function drawPartBadge(ctx, badgeText, prefs, hasLogo) {
    if (!badgeText || prefs.showPartBadge === false) return;

    const text = String(badgeText).toUpperCase().trim();
    if (!text) return;

    ctx.save();
    ctx.font = `900 38px 'Montserrat', 'Inter', 'Arial Black', sans-serif`;
    const textW = ctx.measureText(text).width;
    const padX = 36;
    const pillW = textW + padX * 2;
    const pillH = 74;
    const x = (WIDTH - pillW) / 2;

    // Evita sobrepor a logo se ela estiver no topo centro
    const logoOnTopCenter = hasLogo && prefs.logoPosition === 'top-center';
    const y = logoOnTopCenter ? 335 : 190;
    const r = pillH / 2;

    // Sombra suave
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;

    // Pill arredondada
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + pillW - r, y);
    ctx.arcTo(x + pillW, y, x + pillW, y + r, r);
    ctx.arcTo(x + pillW, y + pillH, x + pillW - r, y + pillH, r);
    ctx.lineTo(x + r, y + pillH);
    ctx.arcTo(x, y + pillH, x, y + r, r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();

    ctx.fillStyle = 'rgba(10, 12, 22, 0.86)';
    ctx.fill();

    // Borda gradiente estilo TikTok (ciano -> rosa)
    ctx.shadowColor = 'transparent';
    const grad = ctx.createLinearGradient(x, y, x + pillW, y);
    grad.addColorStop(0, '#25f4ee');
    grad.addColorStop(1, '#fe2c55');
    ctx.lineWidth = 5;
    ctx.strokeStyle = grad;
    ctx.stroke();

    // Texto centralizado
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, WIDTH / 2, y + pillH / 2 + 2);
    ctx.restore();
  }

  /**
   * Renderiza 1 frame completo em 1080x1920.
   */
  function renderFrame({ ctx, timeSec, totalDuration, assets, timeline, forcedWordIndex, prefs, isExport, partBadgeText, storyboard3D = null, aiScenes = null }) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    const renderedAI =
      !!(prefs && prefs.enableAIScenes && window.StudioAIScenes && Array.isArray(aiScenes) && aiScenes.length > 0) &&
      window.StudioAIScenes.drawAISceneFrame(ctx, WIDTH, HEIGHT, timeSec, aiScenes);

    const rendered3D =
      !renderedAI &&
      !!(prefs && prefs.enable3DMode && window.Studio3D && window.Studio3D.isAvailable()) &&
      window.Studio3D.draw3DScene(ctx, timeSec, storyboard3D);

    if (!renderedAI && !rendered3D) {
      const scenes = assets ? assets.scenes : [];
      if (scenes.length === 0) {
        drawFallbackBackground(ctx, timeSec);
      } else if (scenes.length === 1 || prefs.bgMode === 'single-random') {
        const sceneDur = Math.max(2, totalDuration || 10);
        const progress = (timeSec % sceneDur) / sceneDur;
        drawMediaKenBurns(ctx, scenes[0], progress, prefs.kenBurnsStrength, 1, timeSec);
      } else {
        const interval = Math.max(2, Number(prefs.bgSwitchInterval) || 5);
        const rawIdx = Math.floor(timeSec / interval);
        const sceneIdx = rawIdx % scenes.length;
        const localTime = timeSec - rawIdx * interval;
        const progress = localTime / interval;

        drawMediaKenBurns(ctx, scenes[sceneIdx], progress, prefs.kenBurnsStrength, 1, timeSec);

        // Crossfade suave no final da cena para a próxima
        const timeLeft = interval - localTime;
        if (timeLeft < CROSSFADE_SEC) {
          const nextIdx = (sceneIdx + 1) % scenes.length;
          const fadeAlpha = 1 - timeLeft / CROSSFADE_SEC;
          drawMediaKenBurns(ctx, scenes[nextIdx], 0.02 * fadeAlpha, prefs.kenBurnsStrength, fadeAlpha, timeSec);
        }
      }
    }

    // Overlay de escurecimento para contraste das legendas (Cenas IA e Modo 3D já aplicam vinheta cinematográfica limpa)
    if (!renderedAI && !rendered3D) {
      const overlayAlpha = Math.max(0, Math.min(0.88, Number(prefs.overlayOpacity) || 0.45));
      if (overlayAlpha > 0) {
        const vg = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, WIDTH * 0.25, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.72);
        vg.addColorStop(0, `rgba(5, 7, 14, ${(overlayAlpha * 0.75).toFixed(3)})`);
        vg.addColorStop(1, `rgba(5, 7, 14, ${Math.min(0.92, overlayAlpha * 1.25).toFixed(3)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }

    // Logo fixa (marca d'água)
    if (assets && assets.logo) {
      drawLogo(ctx, assets.logo, prefs);
    }

    // Selo de Parte (PARTE 1 / 2 / 3)
    if (partBadgeText) {
      drawPartBadge(ctx, partBadgeText, prefs, !!(assets && assets.logo));
    }

    // Legendas dinâmicas sincronizadas
    drawDynamicSubtitles(ctx, timeline, timeSec, forcedWordIndex, prefs);

    // Guias de área segura (somente no preview)
    if (!isExport && prefs.showSafeZones) {
      drawSafeZonesGuide(ctx);
    }
  }

  /**
   * Exporta o vídeo final (MP4/WebM 1080x1920) garantindo 100% da duração do áudio.
   */
  async function exportVideo({
    canvas,
    track,
    assets,
    prefs,
    musicBuffer = null,
    sfxEvents = null,
    partBadgeText = '',
    storyboard3D = null,
    aiScenes = null,
    captureTabAudio = false,
    onProgress,
    signal
  }) {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Seu navegador não suporta gravação de vídeo via MediaRecorder. Use Chrome ou Edge.');
    }

    const ctx = canvas.getContext('2d');
    const format = pickBestMimeType();
    const audioCtx = window.StudioTTS.getAudioContext();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    let displayStream = null;
    let audioSourceNode = null;
    let musicLayerCtrl = null;
    let sfxLayerCtrl = null;
    let exportAudioDest = null;
    let webSpeechCtrl = null;
    let recorder = null;
    let rafId = null;
    let backupTimer = null;

    const combinedStream = new MediaStream();
    const canvasStream = canvas.captureStream(30);
    canvasStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));

    // Configura faixa de áudio (Voz + Trilha de Fundo Suave mixadas!)
    if (track.mode === 'audio-buffer' && track.audioBuffer) {
      exportAudioDest = audioCtx.createMediaStreamDestination();
      audioSourceNode = audioCtx.createBufferSource();
      audioSourceNode.buffer = track.audioBuffer;
      audioSourceNode.playbackRate.value = track.playbackRate || 1.0;
      audioSourceNode.connect(exportAudioDest);
      exportAudioDest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    } else if (track.mode === 'webspeech' && captureTabAudio) {
      try {
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: 'browser' },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          },
          preferCurrentTab: true
        });
        const audioTracks = displayStream.getAudioTracks();
        if (audioTracks.length === 0) {
          displayStream.getTracks().forEach((t) => t.stop());
          throw new Error('Você não marcou "Compartilhar áudio da guia". Tente novamente marcando essa opção.');
        }
        audioTracks.forEach((t) => combinedStream.addTrack(t));
      } catch (err) {
        if (displayStream) displayStream.getTracks().forEach((t) => t.stop());
        throw err;
      }
    } else if (musicBuffer && window.StudioMusic && (Number(prefs.musicVolume) || 0) > 0) {
      exportAudioDest = audioCtx.createMediaStreamDestination();
      exportAudioDest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    }

    const recOptions = {
      videoBitsPerSecond: 12000000,
      audioBitsPerSecond: 192000
    };
    if (format.mimeType) recOptions.mimeType = format.mimeType;

    const chunks = [];
    recorder = new MediaRecorder(combinedStream, recOptions);
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const stopEverything = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (backupTimer) { clearInterval(backupTimer); backupTimer = null; }
      if (webSpeechCtrl) { webSpeechCtrl.stop(); webSpeechCtrl = null; }
      if (audioSourceNode) {
        try { audioSourceNode.stop(); } catch {}
        audioSourceNode = null;
      }
      if (musicLayerCtrl) {
        musicLayerCtrl.stop();
        musicLayerCtrl = null;
      }
      if (sfxLayerCtrl) {
        sfxLayerCtrl.stop();
        sfxLayerCtrl = null;
      }
      if (assets) assets.pauseVideos();
      canvasStream.getTracks().forEach((t) => t.stop());
      if (displayStream) {
        displayStream.getTracks().forEach((t) => t.stop());
        displayStream = null;
      }
    };

    return new Promise((resolve, reject) => {
      let finished = false;
      let forcedWordIndex = null;
      let startPerf = performance.now();
      let startAudioTime = audioCtx.currentTime;
      let audioEndedAt = null;
      let webSpeechDone = false;

      const finishRecording = () => {
        if (finished) return;
        finished = true;
        if (recorder && recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stopEverything();
        }
      };

      const abortHandler = () => {
        if (finished) return;
        finished = true;
        try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch {}
        stopEverything();
        reject(new Error('Exportação cancelada pelo usuário.'));
      };

      if (signal) {
        if (signal.aborted) { abortHandler(); return; }
        signal.addEventListener('abort', abortHandler, { once: true });
      }

      recorder.onstop = () => {
        if (signal) signal.removeEventListener('abort', abortHandler);
        stopEverything();
        if (signal && signal.aborted) return;
        const blob = new Blob(chunks, { type: format.mimeType || 'video/webm' });
        resolve({
          blob,
          ext: format.ext,
          mimeType: format.mimeType || 'video/webm',
          duration: (performance.now() - startPerf) / 1000
        });
      };

      recorder.onerror = (e) => {
        if (signal) signal.removeEventListener('abort', abortHandler);
        stopEverything();
        reject(new Error('Falha no gravador de vídeo: ' + (e.error ? e.error.message : 'erro desconhecido')));
      };

      // Reinicia vídeos de fundo para começar do frame 0
      if (assets) {
        assets.resetVideos();
        assets.playVideos();
      }

      // Renderiza frame inicial antes de dar start
      renderFrame({
        ctx,
        timeSec: 0,
        totalDuration: track.totalDuration,
        assets,
        timeline: track.timeline,
        forcedWordIndex: track.mode === 'webspeech' ? 0 : null,
        prefs,
        isExport: true,
        partBadgeText,
        storyboard3D,
        aiScenes
      });

      startPerf = performance.now();
      startAudioTime = audioCtx.currentTime;
      recorder.start(250);

      // Dispara música de fundo suave mixada junto com a narração (com Fade-In e Fade-Out!)
      const bgmVol = Math.max(0, Math.min(0.6, (Number(prefs.musicVolume) || 0) / 100));
      if (musicBuffer && window.StudioMusic && bgmVol > 0) {
        const musicTarget = exportAudioDest || (track.mode === 'webspeech' && captureTabAudio ? audioCtx.destination : null);
        if (musicTarget) {
          musicLayerCtrl = window.StudioMusic.startMusicLayer(audioCtx, musicTarget, musicBuffer, {
            volume: bgmVol,
            offsetSec: 0,
            totalDuration: track.totalDuration
          });
        }
      }

      // Dispara efeitos sonoros automáticos (SFX) sincronizados com as palavras do roteiro!
      const sfxVol = Math.max(0, Math.min(1.0, (Number(prefs.sfxVolume ?? 68)) / 100));
      if (prefs.enableSFX !== false && window.StudioSFX && Array.isArray(sfxEvents) && sfxEvents.length > 0 && sfxVol > 0) {
        const sfxTarget = exportAudioDest || (track.mode === 'webspeech' && captureTabAudio ? audioCtx.destination : null);
        if (sfxTarget) {
          sfxLayerCtrl = window.StudioSFX.startSFXLayer(audioCtx, sfxTarget, sfxEvents, {
            volume: sfxVol,
            offsetSec: 0
          });
        }
      }

      // Dispara áudio conforme o modo
      if (track.mode === 'audio-buffer' && audioSourceNode) {
        audioSourceNode.onended = () => {
          audioEndedAt = performance.now();
        };
        audioSourceNode.start(0);
      } else if (track.mode === 'webspeech' && captureTabAudio) {
        forcedWordIndex = 0;
        webSpeechCtrl = window.StudioTTS.playWebSpeechSynced({
          script: track.script,
          speed: prefs.speechSpeed,
          voiceURI: prefs.webSpeechVoiceURI,
          onWordIndex: (wIdx) => { forcedWordIndex = wIdx; },
          onComplete: () => { webSpeechDone = true; },
          onError: (err) => {
            finished = true;
            try { if (recorder.state !== 'inactive') recorder.stop(); } catch {}
            stopEverything();
            reject(err);
          }
        });
      }

      const tick = () => {
        if (finished) return;

        const elapsed =
          track.mode === 'audio-buffer'
            ? Math.max(0, audioCtx.currentTime - startAudioTime)
            : (performance.now() - startPerf) / 1000;

        renderFrame({
          ctx,
          timeSec: elapsed,
          totalDuration: track.totalDuration,
          assets,
          timeline: track.timeline,
          forcedWordIndex: track.mode === 'webspeech' && captureTabAudio ? forcedWordIndex : null,
          prefs,
          isExport: true,
          partBadgeText,
          storyboard3D,
          aiScenes
        });

        if (onProgress) {
          const estTotal = Math.max(track.totalDuration, elapsed + 0.1);
          const pct = track.mode === 'webspeech' && captureTabAudio && !webSpeechDone
            ? Math.min(96, Math.round((elapsed / estTotal) * 100))
            : Math.min(99, Math.round((elapsed / Math.max(0.5, track.totalDuration)) * 100));
          onProgress(pct, elapsed, track.totalDuration);
        }

        // Condição de parada: NUNCA antes da narração terminar por completo!
        if (track.mode === 'audio-buffer') {
          if (audioEndedAt !== null && performance.now() - audioEndedAt >= window.StudioTTS.TAIL_PAD_SEC * 1000) {
            if (onProgress) onProgress(100, elapsed, elapsed);
            finishRecording();
            return;
          }
        } else if (track.mode === 'webspeech' && captureTabAudio) {
          if (webSpeechDone) {
            if (onProgress) onProgress(100, elapsed, elapsed);
            finishRecording();
            return;
          }
        } else {
          // Modo sem áudio (silent fallback)
          if (elapsed >= track.totalDuration) {
            if (onProgress) onProgress(100, track.totalDuration, track.totalDuration);
            finishRecording();
            return;
          }
        }
      };

      const rafLoop = () => {
        if (finished) return;
        tick();
        rafId = requestAnimationFrame(rafLoop);
      };
      rafId = requestAnimationFrame(rafLoop);
      // Safety timer SOMENTE se a aba ficar oculta (evita duplo-render/engasgos quando visível!)
      backupTimer = setInterval(() => {
        if (document.hidden) tick();
      }, 33);
    });
  }

  window.StudioRenderer = {
    WIDTH,
    HEIGHT,
    pickBestMimeType,
    loadSceneAssets,
    renderFrame,
    exportVideo
  };
})();
