/**
 * TikTok Auto-Video Studio — Main UI & Playback Controller
 */
(function () {
  const { StudioDB, StudioTTS, StudioMusic, StudioRenderer } = window;

  let prefs = StudioDB.loadPrefs();
  let backgrounds = [];
  let logoRecord = null;
  let customMusicRecord = null;
  let uploadedAudioFile = null;

  // Estado do projeto montado atual
  let loadedAssets = null;
  let currentTrack = null;
  let currentStoryboard3D = null;
  let currentAIScenes = null;
  let currentAIScenesKey = '';
  let currentSFXEvents = [];
  let isGeneratingAI = false;
  let previewTime = 0;
  let isPlaying = false;
  let isExporting = false;
  let exportAbortCtrl = null;
  let lastExportUrl = null;
  let lastExportFilename = '';

  // Controles de reprodução do preview
  let previewRafId = null;
  let live3DIdleRafId = null;
  let live3DIdleStartPerf = performance.now();
  let previewAudioSource = null;
  let previewMusicCtrl = null;
  let previewSfxCtrl = null;
  let testMusicCtrl = null;
  let previewAudioStartCtx = 0;
  let previewAudioOffset = 0;
  let previewWebSpeechCtrl = null;
  let previewForcedWordIdx = null;
  let previewStartPerf = 0;

  // DOM References
  const $ = (id) => document.getElementById(id);
  const canvas = $('studio-canvas');
  const ctx = canvas.getContext('2d');

  const storageStatusText = $('storage-status-text');
  const bgCountBadge = $('bg-count-badge');
  const enableAIScenesToggle = $('enable-ai-scenes-toggle');
  const aiScenesInfo = $('ai-scenes-info');
  const aiStyleSelect = $('ai-style-select');
  const aiPaceSelect = $('ai-pace-select');
  const generateAIScenesBtn = $('generate-ai-scenes-btn');
  const aiScenesGrid = $('ai-scenes-grid');
  const aiHfKeyInput = $('ai-hf-key-input');
  const aiGeminiKeyInput = $('ai-gemini-key-input');
  const quickAIBtn = $('quick-ai-btn');
  const enable3DModeToggle = $('enable-3d-mode-toggle');
  const storyboard3DInfo = $('storyboard-3d-info');
  const quick3DBtn = $('quick-3d-btn');
  const presetBgGrid = $('preset-bg-grid');
  const presetsAllBtn = $('presets-all-btn');
  const presetsNoneBtn = $('presets-none-btn');
  const bgDropzone = $('bg-dropzone');
  const bgFileInput = $('bg-file-input');
  const bgGallery = $('bg-gallery');
  const genSamplesBtn = $('gen-samples-btn');
  const clearBgBtn = $('clear-bg-btn');

  const bgModeSelect = $('bg-mode-select');
  const bgIntervalField = $('bg-interval-field');
  const bgIntervalRange = $('bg-interval-range');
  const bgIntervalVal = $('bg-interval-val');
  const kenBurnsRange = $('kenburns-range');
  const kenBurnsVal = $('kenburns-val');
  const overlayRange = $('overlay-range');
  const overlayVal = $('overlay-val');

  const logoPreviewImg = $('logo-preview-img');
  const logoPreviewName = $('logo-preview-name');
  const logoPreviewDims = $('logo-preview-dims');
  const uploadLogoBtn = $('upload-logo-btn');
  const logoFileInput = $('logo-file-input');
  const restoreDefaultLogoBtn = $('restore-default-logo-btn');
  const removeLogoBtn = $('remove-logo-btn');
  const logoPosGrid = $('logo-pos-grid');
  const logoSizeRange = $('logo-size-range');
  const logoSizeVal = $('logo-size-val');
  const logoOpacityRange = $('logo-opacity-range');
  const logoOpacityVal = $('logo-opacity-val');

  const ttsProviderSelect = $('tts-provider-select');
  const neuralVoiceSelect = $('neural-voice-select');
  const neuralPitchRange = $('neural-pitch-range');
  const neuralPitchVal = $('neural-pitch-val');
  const testNeuralVoiceBtn = $('test-neural-voice-btn');
  const webSpeechVoiceSelect = $('webspeech-voice-select');
  const elevenKeyInput = $('eleven-key-input');
  const elevenVoiceInput = $('eleven-voice-input');
  const elevenVoiceSelect = $('eleven-voice-select');
  const elevenModelSelect = $('eleven-model-select');
  const loadElevenVoicesBtn = $('load-eleven-voices-btn');
  const openaiKeyInput = $('openai-key-input');
  const openaiVoiceSelect = $('openai-voice-select');
  const openaiModelSelect = $('openai-model-select');
  const googleKeyInput = $('google-key-input');
  const googleVoiceSelect = $('google-voice-select');
  const uploadAudioBtn = $('upload-audio-btn');
  const audioFileInput = $('audio-file-input');
  const uploadedAudioName = $('uploaded-audio-name');

  const speedRange = $('speed-range');
  const speedVal = $('speed-val');
  const speedPresets = $('speed-presets');
  const musicTrackSelect = $('music-track-select');
  const testMusicBtn = $('test-music-btn');
  const customMusicBox = $('custom-music-box');
  const uploadMusicBtn = $('upload-music-btn');
  const removeMusicBtn = $('remove-music-btn');
  const musicFileInput = $('music-file-input');
  const customMusicName = $('custom-music-name');
  const musicVolRange = $('music-vol-range');
  const musicVolVal = $('music-vol-val');
  const enableSfxToggle = $('enable-sfx-toggle');
  const sfxVolRange = $('sfx-vol-range');
  const sfxVolVal = $('sfx-vol-val');
  const testSfxBtn = $('test-sfx-btn');
  const chunkPresets = $('chunk-presets');
  const highlightSwatches = $('highlight-swatches');
  const highlightColorPicker = $('highlight-color-picker');
  const subSizeRange = $('sub-size-range');
  const subSizeVal = $('sub-size-val');
  const subPosRange = $('sub-pos-range');
  const subPosVal = $('sub-pos-val');
  const subOutlineRange = $('sub-outline-range');
  const subOutlineVal = $('sub-outline-val');
  const subUppercaseToggle = $('sub-uppercase-toggle');
  const safeZonesToggle = $('safe-zones-toggle');

  const scriptInput = $('script-input');
  const sampleScriptBtn = $('sample-script-btn');
  const clearScriptBtn = $('clear-script-btn');
  const statWords = $('stat-words');
  const statChunks = $('stat-chunks');
  const statDuration = $('stat-duration');
  const statBatchCount = $('stat-batch-count');
  const activeProviderLabel = $('active-provider-label');

  const buildVideoBtn = $('build-video-btn');
  const rerollBgBtn = $('reroll-bg-btn');
  const renderStatusText = $('render-status-text');
  const renderPctText = $('render-pct-text');
  const renderProgressFill = $('render-progress-fill');
  const exportVideoBtn = $('export-video-btn');
  const batchExportBtn = $('batch-export-btn');
  const exportAllPartsBtn = $('export-all-parts-btn');
  const cancelExportBtn = $('cancel-export-btn');
  const batchLogList = $('batch-log-list');
  const exportReadyBox = $('export-ready-box');
  const exportFileMeta = $('export-file-meta');
  const redownloadBtn = $('redownload-btn');

  // Partes (Parte 1 / 2 / 3)
  const partModePresets = $('part-mode-presets');
  const showPartBadgeToggle = $('show-part-badge-toggle');
  const splitPartsPanel = $('split-parts-panel');
  const splitPartsTabs = $('split-parts-tabs');
  const partPreviewText = $('part-preview-text');
  const autoCliffhangerToggle = $('auto-cliffhanger-toggle');
  const manualPartPanel = $('manual-part-panel');
  const manualPartPresets = $('manual-part-presets');
  let activePartIndex = 0; // 0, 1 ou 2 quando em modo split-2 / split-3

  const recIndicator = $('rec-indicator');
  const playPauseBtn = $('play-pause-btn');
  const restartPreviewBtn = $('restart-preview-btn');
  const previewTimeLabel = $('preview-time-label');
  const previewSeekRange = $('preview-seek-range');

  const webSpeechModal = $('webspeech-export-modal');
  const modalExportTabAudioBtn = $('modal-export-tab-audio-btn');
  const modalExportSilentBtn = $('modal-export-silent-btn');
  const modalCloseBtn = $('modal-close-btn');
  const toastEl = $('toast');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function setProgress(pct, text) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    renderProgressFill.style.width = `${clamped}%`;
    renderPctText.textContent = `${clamped}%`;
    if (text !== undefined) renderStatusText.textContent = text;
  }

  function getEnabledPresetCount() {
    if (!window.StudioPresetBGs) return 0;
    return window.StudioPresetBGs.getEnabled(prefs.enabledPresetBgs).length;
  }

  function updateStorageBadge() {
    const presetCount = getEnabledPresetCount();
    const total = backgrounds.length + presetCount;
    bgCountBadge.textContent = prefs.enableAIScenes ? 'IA' : (prefs.enable3DMode ? '3D' : total);
    const logoText = logoRecord ? 'Logo salva' : 'Sem logo';
    if (prefs.enableAIScenes) {
      const ready = Array.isArray(currentAIScenes) ? currentAIScenes.filter((b) => b && b.img).length : 0;
      storageStatusText.textContent = `🎨 Cenas IA ativas${ready ? ' (' + ready + ')' : ''} • ${logoText}`;
    } else if (prefs.enable3DMode) {
      storageStatusText.textContent = `🧱 Mundo 3D ativo • ${logoText}`;
    } else {
      storageStatusText.textContent = `${total} fundo(s) ativo(s) • ${logoText}`;
    }
  }

  function update3DModeUI() {
    const on3D = !!prefs.enable3DMode;
    const onAI = !!prefs.enableAIScenes;
    if (enable3DModeToggle) enable3DModeToggle.checked = on3D;
    if (enableAIScenesToggle) enableAIScenesToggle.checked = onAI;

    const count3D = Array.isArray(currentStoryboard3D) ? currentStoryboard3D.length : 0;
    if (storyboard3DInfo) {
      storyboard3DInfo.textContent = on3D
        ? (count3D > 0 ? `Ativo • ${count3D} cenas 3D` : 'Ativo')
        : 'Desativado';
    }
    if (quick3DBtn) {
      quick3DBtn.textContent = on3D ? '🧱 Mundo 3D: ON' : '🧱 Mundo 3D: OFF';
      quick3DBtn.style.borderColor = on3D ? 'rgba(37, 244, 238, 0.75)' : '';
      quick3DBtn.style.color = on3D ? '#25f4ee' : '';
      quick3DBtn.style.background = on3D ? 'rgba(37, 244, 238, 0.14)' : '';
    }

    const aiTotal = Array.isArray(currentAIScenes) ? currentAIScenes.length : 0;
    const aiReady = Array.isArray(currentAIScenes) ? currentAIScenes.filter((b) => b && b.img).length : 0;
    if (aiScenesInfo) {
      aiScenesInfo.textContent = onAI
        ? (aiReady > 0 ? `Ativo • ${aiReady}/${aiTotal} cenas` : 'Ativo • pronto p/ gerar')
        : 'Desativado';
    }
    if (quickAIBtn) {
      quickAIBtn.textContent = onAI ? '🎨 Cenas IA: ON' : '🎨 Cenas IA: OFF';
      quickAIBtn.style.borderColor = onAI ? 'rgba(168, 85, 247, 0.85)' : '';
      quickAIBtn.style.color = onAI ? '#e9d5ff' : '';
      quickAIBtn.style.background = onAI ? 'rgba(168, 85, 247, 0.22)' : '';
    }
    updateStorageBadge();
  }

  function renderAIScenesGrid() {
    if (!aiScenesGrid) return;
    if (!Array.isArray(currentAIScenes) || currentAIScenes.length === 0) {
      aiScenesGrid.style.display = 'none';
      aiScenesGrid.innerHTML = '';
      return;
    }
    aiScenesGrid.style.display = 'grid';
    aiScenesGrid.innerHTML = '';
    currentAIScenes.forEach((beat, idx) => {
      const item = document.createElement('div');
      item.className = 'media-item';
      item.title = `Cena ${idx + 1}: ${beat.ptText || ''}`;
      if (beat.dataUrl) {
        const img = document.createElement('img');
        img.src = beat.dataUrl;
        img.alt = `Cena IA ${idx + 1}`;
        item.appendChild(img);
      } else {
        const ph = document.createElement('div');
        ph.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:#cbd5e1;background:#0f172a;text-align:center;padding:4px;';
        ph.textContent = beat.status === 'generating' ? '⏳ Gerando...' : (beat.status === 'error' ? '⚠️ Erro' : `Cena ${idx + 1}`);
        item.appendChild(ph);
      }
      const badge = document.createElement('span');
      badge.className = 'media-type';
      badge.textContent = `#${idx + 1}`;
      item.appendChild(badge);

      const regen = document.createElement('button');
      regen.className = 'media-del';
      regen.type = 'button';
      regen.title = 'Gerar nova imagem para esta cena';
      regen.textContent = '↻';
      regen.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (isGeneratingAI || isExporting) return;
        beat.seed += 2027;
        beat.status = 'generating';
        beat.dataUrl = '';
        beat.img = null;
        renderAIScenesGrid();
        try {
          await window.StudioAIScenes.generateSingleScene(beat, prefs);
          showToast(`Cena IA #${idx + 1} atualizada!`);
        } catch (err) {
          beat.status = 'error';
          showToast(`Erro na cena #${idx + 1}: ${err.message}`);
        }
        renderAIScenesGrid();
        update3DModeUI();
        if (!isPlaying) drawStaticPreview();
      });
      item.appendChild(regen);
      aiScenesGrid.appendChild(item);
    });
  }

  function rescaleAIScenesTimeline(beats, timeline) {
    if (!Array.isArray(beats) || beats.length === 0 || !timeline) return beats;
    const totalDur = timeline.totalDuration || 40;
    const speechDur = timeline.speechDuration || totalDur;
    const weights = beats.map((b) => Math.max(4, String(b.ptText || '').split(/\s+/).length));
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    let cursor = 0;
    beats.forEach((b, idx) => {
      const dur = (weights[idx] / sumW) * speechDur;
      b.start = cursor;
      b.end = idx === beats.length - 1 ? totalDur + 1 : cursor + dur;
      cursor += dur;
    });
    return beats;
  }

  async function ensureAIScenesReady(scriptText, timeline, forceRegenerate = false, onStatus = null) {
    if (!window.StudioAIScenes) return null;
    const styleId = prefs.aiSceneStyle || 'pixar-dark';
    const pace = prefs.aiScenePace || 'fast';
    const key = `${String(scriptText || '').trim()}::${styleId}::${pace}`;
    const hasReady = Array.isArray(currentAIScenes) && currentAIScenes.some((b) => b && b.img);

    if (!forceRegenerate && key === currentAIScenesKey && hasReady) {
      rescaleAIScenesTimeline(currentAIScenes, timeline);
      update3DModeUI();
      return currentAIScenes;
    }

    isGeneratingAI = true;
    if (generateAIScenesBtn) {
      generateAIScenesBtn.disabled = true;
      generateAIScenesBtn.textContent = '⏳ Gerando Cenas IA...';
    }
    try {
      const beats = window.StudioAIScenes.planScenes(scriptText, timeline, styleId, pace);
      currentAIScenes = beats;
      currentAIScenesKey = key;
      renderAIScenesGrid();
      update3DModeUI();

      await window.StudioAIScenes.generateAllScenes(beats, prefs, (done, total) => {
        renderAIScenesGrid();
        update3DModeUI();
        if (onStatus) onStatus(done, total);
        if (!isPlaying && !isExporting && done > 0) drawStaticPreview();
      });

      const okCount = beats.filter((b) => b && b.img).length;
      if (okCount === 0) {
        throw new Error('Os servidores gratuitos de imagem IA não responderam agora. Tente novamente em instantes ou adicione uma chave gratuita.');
      }
      return beats;
    } finally {
      isGeneratingAI = false;
      if (generateAIScenesBtn) {
        generateAIScenesBtn.disabled = false;
        generateAIScenesBtn.textContent = '✨ Gerar / Regerar Cenas IA';
      }
      renderAIScenesGrid();
      update3DModeUI();
    }
  }

  function rebuildStoryboard3D(scriptText, timeline) {
    if (prefs.enable3DMode && window.Studio3D && window.Studio3D.isAvailable()) {
      currentStoryboard3D = window.Studio3D.buildStoryboard(scriptText || '', timeline || null);
    } else {
      currentStoryboard3D = null;
    }
    update3DModeUI();
    return currentStoryboard3D;
  }

  function renderPresetBackgrounds() {
    if (!presetBgGrid || !window.StudioPresetBGs) return;
    const all = window.StudioPresetBGs.getAll();
    const enabledSet = new Set(Array.isArray(prefs.enabledPresetBgs) ? prefs.enabledPresetBgs : window.StudioPresetBGs.getDefaultIds());
    presetBgGrid.innerHTML = '';

    all.forEach((p) => {
      const isOn = enabledSet.has(p.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'preset-bg-card' + (isOn ? ' active' : '');
      card.innerHTML = `
        <img class="preset-bg-thumb" src="${window.StudioPresetBGs.getThumbnail(p)}" alt="${p.name}" />
        <span class="preset-bg-check">✓</span>
        <div class="preset-bg-info">
          <div class="preset-bg-name">${p.name}</div>
          <div class="preset-bg-tag">${p.tag} • MP4 HD</div>
        </div>
      `;
      card.addEventListener('click', async () => {
        if (enabledSet.has(p.id)) enabledSet.delete(p.id);
        else enabledSet.add(p.id);
        prefs.enabledPresetBgs = Array.from(enabledSet);
        StudioDB.savePrefs(prefs);
        renderPresetBackgrounds();
        updateStorageBadge();
        await reloadVisualAssets();
      });
      presetBgGrid.appendChild(card);
    });
    updateStorageBadge();
  }

  // ==================== TABS ====================
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = $('pane-' + btn.dataset.tab);
      if (pane) pane.classList.add('active');
    });
  });

  // ==================== SYNC PREFS TO UI ====================
  function applyPrefsToUI() {
    if (aiStyleSelect) aiStyleSelect.value = prefs.aiSceneStyle || 'pixar-dark';
    if (aiPaceSelect) aiPaceSelect.value = prefs.aiScenePace || 'fast';
    if (aiHfKeyInput) aiHfKeyInput.value = prefs.aiHfKey || '';
    if (aiGeminiKeyInput) aiGeminiKeyInput.value = prefs.aiGeminiKey || '';
    if (enableSfxToggle) enableSfxToggle.checked = prefs.enableSFX !== false;
    const sVol = Number(prefs.sfxVolume ?? 68);
    if (sfxVolRange) sfxVolRange.value = sVol;
    if (sfxVolVal) sfxVolVal.textContent = `${sVol}%`;
    update3DModeUI();
    bgModeSelect.value = prefs.bgMode;
    bgIntervalField.style.display = prefs.bgMode === 'cycle-random' ? 'flex' : 'none';
    bgIntervalRange.value = prefs.bgSwitchInterval;
    bgIntervalVal.textContent = `${prefs.bgSwitchInterval}s`;

    const kbPct = Math.round((prefs.kenBurnsStrength || 0.14) * 100);
    kenBurnsRange.value = kbPct;
    kenBurnsVal.textContent = `${kbPct}%`;

    const ovPct = Math.round((prefs.overlayOpacity || 0.48) * 100);
    overlayRange.value = ovPct;
    overlayVal.textContent = `${ovPct}%`;

    logoPosGrid.querySelectorAll('.pos-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.pos === prefs.logoPosition);
    });
    logoSizeRange.value = prefs.logoSize;
    logoSizeVal.textContent = `${prefs.logoSize}%`;
    logoOpacityRange.value = prefs.logoOpacity;
    logoOpacityVal.textContent = `${prefs.logoOpacity}%`;

    ttsProviderSelect.value = prefs.ttsProvider;
    updateProviderVisibility();

    neuralVoiceSelect.value = prefs.neuralVoice || 'auto';
    const pitchNum = Number(prefs.neuralPitch) || 0;
    neuralPitchRange.value = pitchNum;
    neuralPitchVal.textContent = `${pitchNum >= 0 ? '+' : ''}${pitchNum} Hz`;

    elevenKeyInput.value = prefs.elevenApiKey || '';
    elevenVoiceInput.value = prefs.elevenVoiceId || 'pNInz6obpgDQGcFmaJgB';
    elevenModelSelect.value = prefs.elevenModelId || 'eleven_multilingual_v2';
    openaiKeyInput.value = prefs.openaiApiKey || '';
    openaiVoiceSelect.value = prefs.openaiVoice || 'onyx';
    openaiModelSelect.value = prefs.openaiModel || 'tts-1';
    googleKeyInput.value = prefs.googleApiKey || '';
    googleVoiceSelect.value = prefs.googleVoice || 'pt-BR-Neural2-B';

    speedRange.value = prefs.speechSpeed;
    speedVal.textContent = `${Number(prefs.speechSpeed).toFixed(2)}x`;
    speedPresets.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.toggle('active', Math.abs(Number(c.dataset.speed) - Number(prefs.speechSpeed)) < 0.01);
    });

    musicTrackSelect.value = prefs.musicTrack || 'aesthetic-snowfall';
    customMusicBox.classList.toggle('active', musicTrackSelect.value === 'custom');
    const mVol = Number(prefs.musicVolume ?? 18);
    musicVolRange.value = mVol;
    musicVolVal.textContent = `${mVol}%`;

    chunkPresets.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.chunk) === Number(prefs.wordsPerChunk));
    });

    highlightColorPicker.value = prefs.subtitleHighlight;
    highlightSwatches.querySelectorAll('.swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color.toLowerCase() === (prefs.subtitleHighlight || '').toLowerCase());
    });

    subSizeRange.value = prefs.subtitleSize;
    subSizeVal.textContent = `${prefs.subtitleSize}px`;
    subPosRange.value = prefs.subtitlePositionY;
    subPosVal.textContent = `${prefs.subtitlePositionY}%`;
    subOutlineRange.value = prefs.subtitleOutline;
    subOutlineVal.textContent = `${prefs.subtitleOutline}px`;
    subUppercaseToggle.checked = prefs.subtitleUppercase !== false;
    safeZonesToggle.checked = !!prefs.showSafeZones;

    showPartBadgeToggle.checked = prefs.showPartBadge !== false;
    autoCliffhangerToggle.checked = !!prefs.autoCliffhanger;
    partModePresets.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.pmode === (prefs.partMode || 'single'));
    });
    manualPartPresets.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.pnum) === Number(prefs.manualPartNumber || 1));
    });

    if (prefs.lastScript && !scriptInput.value) {
      scriptInput.value = prefs.lastScript;
    }

    updateScriptStats();
  }

  function updateProviderVisibility() {
    const p = prefs.ttsProvider;
    ['neural-free', 'webspeech', 'elevenlabs', 'openai', 'google', 'audio-file'].forEach((id) => {
      const box = $('provider-' + id);
      if (box) box.classList.toggle('active', id === p);
    });

    const labels = {
      'neural-free': '✨ Voz Neural Realista (pt-BR HD)',
      webspeech: '💻 Voz Local do Navegador',
      elevenlabs: '⚡ ElevenLabs API',
      openai: '🤖 OpenAI TTS',
      google: '☁️ Google Cloud TTS',
      'audio-file': '🎵 Áudio Upload'
    };
    activeProviderLabel.textContent = labels[p] || p;
  }

  function populateWebVoices() {
    const voices = StudioTTS.getAvailableWebVoices();
    webSpeechVoiceSelect.innerHTML = '';
    if (voices.length === 0) {
      webSpeechVoiceSelect.innerHTML = '<option value="">Voz padrão do sistema (pt-BR)</option>';
      return;
    }

    voices.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})`;
      webSpeechVoiceSelect.appendChild(opt);
    });

    if (prefs.webSpeechVoiceURI && voices.some((v) => v.voiceURI === prefs.webSpeechVoiceURI)) {
      webSpeechVoiceSelect.value = prefs.webSpeechVoiceURI;
    } else {
      webSpeechVoiceSelect.value = voices[0].voiceURI;
      prefs.webSpeechVoiceURI = voices[0].voiceURI;
      StudioDB.savePrefs(prefs);
    }
  }

  // ==================== GALLERY & LOGO RENDERING ====================
  function renderBackgroundGallery() {
    updateStorageBadge();
    if (backgrounds.length === 0) {
      bgGallery.innerHTML = '<div class="media-empty">Nenhum fundo salvo ainda. Suba imagens/vídeos ou clique em "✨ 4 Prontos".</div>';
      return;
    }

    bgGallery.innerHTML = '';
    backgrounds.forEach((rec) => {
      const item = document.createElement('div');
      item.className = 'media-item';
      item.title = rec.name;

      const img = document.createElement('img');
      img.src = rec.thumb || '';
      img.alt = rec.name;
      item.appendChild(img);

      const badge = document.createElement('span');
      badge.className = 'media-type';
      badge.textContent = rec.type === 'video' ? 'VID' : 'IMG';
      item.appendChild(badge);

      const del = document.createElement('button');
      del.className = 'media-del';
      del.textContent = '✕';
      del.title = 'Remover da biblioteca';
      del.addEventListener('click', async (e) => {
        e.stopPropagation();
        await StudioDB.deleteBackground(rec.id);
        backgrounds = backgrounds.filter((b) => b.id !== rec.id);
        renderBackgroundGallery();
        await reloadVisualAssets();
        showToast('Fundo removido da biblioteca.');
      });
      item.appendChild(del);

      bgGallery.appendChild(item);
    });
  }

  function renderLogoPreview() {
    updateStorageBadge();
    if (!logoRecord) {
      logoPreviewImg.style.display = 'none';
      logoPreviewName.textContent = 'Nenhuma logo salva';
      logoPreviewDims.textContent = 'Clique abaixo para enviar seu PNG';
      removeLogoBtn.disabled = true;
      return;
    }
    logoPreviewImg.src = logoRecord.thumb;
    logoPreviewImg.style.display = 'block';
    logoPreviewName.textContent = logoRecord.name;
    logoPreviewDims.textContent = `${logoRecord.width}×${logoRecord.height}px • Salva automaticamente`;
    removeLogoBtn.disabled = false;
  }

  async function handleBackgroundFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    let added = 0;
    for (const file of files) {
      try {
        const rec = await StudioDB.addBackgroundFile(file);
        backgrounds.push(rec);
        added++;
      } catch (err) {
        showToast(err.message);
      }
    }

    if (added > 0) {
      renderBackgroundGallery();
      await reloadVisualAssets();
      showToast(`${added} fundo(s) salvo(s) na biblioteca!`);
    }
  }

  // ==================== PARTES (PARTE 1, 2 OU 3) ====================
  function getPartCount() {
    if (prefs.partMode === 'split-2') return 2;
    if (prefs.partMode === 'split-3') return 3;
    return 1;
  }

  function splitScriptIntoParts(rawScript, count) {
    const clean = String(rawScript || '').replace(/\r\n/g, '\n').trim();
    if (!clean || count <= 1) return [clean];

    // Divide em frases preservando pontuação
    const sentences = (clean.match(/[^.!?\n]+[.!?…]*/g) || [])
      .map((s) => s.trim())
      .filter(Boolean);

    let parts = [];
    if (sentences.length >= count) {
      const weights = sentences.map((s) => Math.max(1, s.split(/\s+/).length));
      const totalW = weights.reduce((a, b) => a + b, 0);
      let startIdx = 0;
      let accW = 0;

      for (let p = 0; p < count; p++) {
        if (p === count - 1) {
          parts.push(sentences.slice(startIdx).join(' '));
          break;
        }
        const targetW = ((p + 1) * totalW) / count;
        const maxEnd = sentences.length - (count - 1 - p);
        let bestEnd = startIdx + 1;
        let bestDiff = Infinity;
        let running = accW;

        for (let i = startIdx; i < maxEnd; i++) {
          running += weights[i];
          const diff = Math.abs(running - targetW);
          if (diff <= bestDiff) {
            bestDiff = diff;
            bestEnd = i + 1;
          }
        }
        for (let i = startIdx; i < bestEnd; i++) accW += weights[i];
        parts.push(sentences.slice(startIdx, bestEnd).join(' '));
        startIdx = bestEnd;
      }
    } else {
      // Fallback: divide equilibradamente por palavras se não houver pontuação suficiente
      const words = clean.split(/\s+/).filter(Boolean);
      const perPart = Math.max(1, Math.ceil(words.length / count));
      for (let p = 0; p < count; p++) {
        const slice = words.slice(p * perPart, (p + 1) * perPart);
        parts.push(slice.join(' '));
      }
    }

    // Gancho opcional "Continua na parte 2 / 3..."
    if (prefs.autoCliffhanger) {
      parts = parts.map((txt, idx) => {
        if (!txt || idx >= count - 1) return txt;
        const nextNum = idx + 2;
        const sep = /[.!?…]$/.test(txt) ? ' ' : '. ';
        return `${txt}${sep}Continua na parte ${nextNum}!`;
      });
    }

    return parts;
  }

  function getPartsArray() {
    const count = getPartCount();
    return splitScriptIntoParts(scriptInput.value, count);
  }

  function getActivePartScript() {
    const count = getPartCount();
    if (count === 1) return scriptInput.value.trim();
    const parts = getPartsArray();
    activePartIndex = Math.max(0, Math.min(count - 1, activePartIndex));
    return (parts[activePartIndex] || '').trim();
  }

  function getActivePartBadge(overrideIdx = null) {
    if (prefs.showPartBadge === false) return '';
    const mode = prefs.partMode || 'single';
    if (mode === 'single') return '';
    if (mode === 'manual') {
      return `PARTE ${prefs.manualPartNumber || 1}`;
    }
    const count = getPartCount();
    const idx = overrideIdx !== null ? overrideIdx : activePartIndex;
    return `PARTE ${idx + 1} / ${count}`;
  }

  function getActivePartFileSuffix(overrideIdx = null) {
    const mode = prefs.partMode || 'single';
    if (mode === 'single') return '';
    if (mode === 'manual') return `-parte-${prefs.manualPartNumber || 1}`;
    const count = getPartCount();
    const idx = overrideIdx !== null ? overrideIdx : activePartIndex;
    return `-parte-${idx + 1}-de-${count}`;
  }

  function renderPartsUI() {
    const mode = prefs.partMode || 'single';
    const count = getPartCount();
    const isSplit = count > 1;

    splitPartsPanel.style.display = isSplit ? 'flex' : 'none';
    manualPartPanel.style.display = mode === 'manual' ? 'flex' : 'none';
    exportAllPartsBtn.style.display = isSplit ? 'inline-flex' : 'none';

    if (isSplit) {
      const parts = getPartsArray();
      activePartIndex = Math.max(0, Math.min(count - 1, activePartIndex));
      splitPartsTabs.innerHTML = '';

      parts.forEach((txt, idx) => {
        const wCount = StudioTTS.tokenizeScript(txt).length;
        const estDur = StudioTTS.estimateWebSpeechDuration(txt, prefs.speechSpeed) + StudioTTS.TAIL_PAD_SEC;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'part-tab-btn' + (idx === activePartIndex ? ' active' : '');
        btn.innerHTML = `<span>🎬 Parte ${idx + 1}/${count}</span><small>${wCount} pal. • ~${formatTime(estDur)}</small>`;
        btn.addEventListener('click', () => {
          if (activePartIndex === idx) return;
          stopPreview();
          activePartIndex = idx;
          currentTrack = null;
          exportVideoBtn.disabled = true;
          playPauseBtn.disabled = true;
          restartPreviewBtn.disabled = true;
          previewSeekRange.disabled = true;
          updateScriptStats();
          showToast(`Selecionada Parte ${idx + 1} de ${count}. Clique em "Montar Vídeo"!`);
        });
        splitPartsTabs.appendChild(btn);
      });

      const activeTxt = parts[activePartIndex] || '';
      partPreviewText.textContent = activeTxt
        ? `Parte ${activePartIndex + 1}/${count}: "${activeTxt}"`
        : 'Cole o roteiro acima para ver a divisão automática em partes.';

      buildVideoBtn.textContent = `⚡ Montar Parte ${activePartIndex + 1} de ${count}`;
      exportAllPartsBtn.textContent = `📦 Baixar Todas as ${count} Partes`;
    } else if (mode === 'manual') {
      buildVideoBtn.textContent = `⚡ Montar Vídeo (Parte ${prefs.manualPartNumber || 1})`;
    } else {
      buildVideoBtn.textContent = '⚡ Montar Vídeo';
    }
  }

  // ==================== MODO LOTE (ROTEIROS SEPARADOS POR ---) ====================
  function parseBatchScripts(rawText) {
    return String(rawText || '')
      .split(/\r?\n\s*---\s*\r?\n|^---\s*\r?\n|\r?\n\s*---$/m)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function updateBatchIndicator() {
    const scripts = parseBatchScripts(scriptInput.value);
    if (scripts.length >= 2) {
      statBatchCount.style.display = 'inline-flex';
      statBatchCount.textContent = `📦 Lote: ${scripts.length} roteiros (---)`;
      batchExportBtn.textContent = `🚀 Gerar em Lote (${scripts.length} vídeos)`;
    } else {
      statBatchCount.style.display = 'none';
      batchExportBtn.textContent = '🚀 Gerar em Lote (---)';
    }
  }

  async function runBatchExportScripts() {
    if (isExporting) return;
    const scripts = parseBatchScripts(scriptInput.value);
    if (scripts.length === 0) {
      showToast('Cole seus roteiros separados por --- primeiro!');
      scriptInput.focus();
      return;
    }
    if (prefs.ttsProvider === 'webspeech') {
      showToast('Use a ✨ Voz Neural Realista para gerar vídeos em lote com áudio embutido!');
      return;
    }

    // Garante alternância automática dos fundos a cada 4 segundos durante o lote
    prefs.bgMode = 'cycle-random';
    prefs.bgSwitchInterval = 4;
    bgModeSelect.value = 'cycle-random';
    bgIntervalField.style.display = 'flex';
    bgIntervalRange.value = 4;
    bgIntervalVal.textContent = '4s';
    StudioDB.savePrefs(prefs);

    stopPreview();
    stopLive3DIdleLoop();
    isExporting = true;
    exportAbortCtrl = new AbortController();
    buildVideoBtn.disabled = true;
    exportVideoBtn.disabled = true;
    batchExportBtn.disabled = true;
    exportAllPartsBtn.disabled = true;
    playPauseBtn.disabled = true;
    restartPreviewBtn.disabled = true;
    previewSeekRange.disabled = true;
    cancelExportBtn.style.display = 'inline-flex';
    recIndicator.classList.add('visible');
    exportReadyBox.classList.remove('visible');

    batchLogList.style.display = 'flex';
    batchLogList.innerHTML = '';

    const logEls = scripts.map((_, idx) => {
      const div = document.createElement('div');
      div.className = 'batch-log-item';
      div.textContent = `⏳ Vídeo ${String(idx + 1).padStart(2, '0')}/${scripts.length} — Na fila`;
      batchLogList.appendChild(div);
      return div;
    });

    let completed = 0;
    const totalCount = scripts.length;

    const BATCH_MUSIC_ROTATION = [
      'aesthetic-snowfall',
      'suspense-dark',
      'lofi-suave',
      'motivacional',
      'piano-emocional'
    ];

    try {
      for (let i = 0; i < totalCount; i++) {
        if (exportAbortCtrl.signal.aborted) break;
        const script = scripts[i];
        const numStr = String(i + 1).padStart(2, '0');

        // Varia automaticamente o som de fundo em cada vídeo do lote (se música estiver ativada e não for custom)
        let videoMusicTrack = prefs.musicTrack;
        if (prefs.musicTrack !== 'none' && prefs.musicTrack !== 'custom') {
          videoMusicTrack = BATCH_MUSIC_ROTATION[i % BATCH_MUSIC_ROTATION.length];
        }
        const videoMusicBuffer = StudioMusic && videoMusicTrack !== 'none' && (Number(prefs.musicVolume) || 0) > 0
          ? await StudioMusic.getMusicBuffer({ ...prefs, musicTrack: videoMusicTrack }, customMusicRecord)
          : null;

        logEls[i].className = 'batch-log-item running';
        logEls[i].textContent = `🎙️ Vídeo ${numStr}/${totalCount} — Gerando voz + trilha (${videoMusicTrack}) + fundos...`;
        setProgress(Math.round((i / totalCount) * 100), `Lote ${numStr}/${totalCount}: Gerando narração neural...`);

        await reloadVisualAssets();
        const track = await StudioTTS.prepareNarration({
          script,
          prefs,
          uploadedAudioFile,
          onStatus: (msg) => {
            setProgress(Math.round(((i + 0.12) / totalCount) * 100), `Lote ${numStr}/${totalCount}: ${msg}`);
          }
        });
        currentTrack = track;
        const batchStoryboard3D = rebuildStoryboard3D(script, track.timeline);
        let batchAIScenes = null;
        if (prefs.enableAIScenes && window.StudioAIScenes) {
          batchAIScenes = await ensureAIScenesReady(script, track.timeline, true, (done, tot) => {
            logEls[i].textContent = `🎨 Vídeo ${numStr}/${totalCount} — Gerando cena IA ${done}/${tot}...`;
            setProgress(Math.round(((i + 0.15 + 0.2 * (done / Math.max(1, tot))) / totalCount) * 100), `Lote ${numStr}/${totalCount}: Cena IA ${done}/${tot}...`);
          });
        }

        const batchSFXEvents =
          prefs.enableSFX !== false && window.StudioSFX
            ? window.StudioSFX.detectSFXEvents(script, track.timeline, batchAIScenes || batchStoryboard3D)
            : [];

        const batchBadge = prefs.partMode === 'manual' ? getActivePartBadge() : '';
        const batchSuffix = prefs.partMode === 'manual' ? getActivePartFileSuffix() : '';

        const result = await StudioRenderer.exportVideo({
          canvas,
          track,
          assets: loadedAssets,
          prefs,
          musicBuffer: videoMusicBuffer,
          sfxEvents: batchSFXEvents,
          partBadgeText: batchBadge,
          storyboard3D: batchStoryboard3D,
          aiScenes: batchAIScenes,
          captureTabAudio: false,
          signal: exportAbortCtrl.signal,
          onProgress: (pct, elapsed, total) => {
            const globalPct = Math.round(((i + pct / 100) / totalCount) * 100);
            const msg = `Lote ${numStr}/${totalCount} • Renderizando... ${formatTime(elapsed)} / ${formatTime(Math.max(elapsed, total))}`;
            setProgress(globalPct, msg);
            logEls[i].textContent = `🎬 Vídeo ${numStr}/${totalCount} — ${pct}% (${formatTime(elapsed)} / ${formatTime(Math.max(elapsed, total))})`;
          }
        });

        const url = URL.createObjectURL(result.blob);
        const filename = `tiktok-video-${numStr}${batchSuffix}.${result.ext}`;
        triggerDownload(url, filename);
        if (lastExportUrl) URL.revokeObjectURL(lastExportUrl);
        lastExportUrl = url;
        lastExportFilename = filename;
        completed++;

        const voiceNote = track.voiceLabel ? ` • ${track.voiceLabel}` : '';
        logEls[i].className = 'batch-log-item done';
        logEls[i].textContent = `✅ Vídeo ${numStr}/${totalCount} baixado — ${filename} (${formatTime(result.duration)}${voiceNote} • trilha: ${videoMusicTrack} • ${formatBytes(result.blob.size)})`;

        // Pausa breve entre downloads para o navegador registrar cada arquivo corretamente
        await new Promise((r) => setTimeout(r, 900));
      }

      if (completed > 0) {
        exportFileMeta.textContent = `Lote concluído! ${completed}/${totalCount} vídeos baixados com sucesso.`;
        exportReadyBox.classList.add('visible');
        setProgress(100, `✅ Lote concluído! ${completed}/${totalCount} vídeos baixados.`);
        showToast(`Lote concluído! ${completed} vídeo(s) baixado(s)!`);
      }
    } catch (err) {
      console.error(err);
      setProgress(0, err.message || 'Geração em lote interrompida.');
      showToast(err.message || 'Geração em lote interrompida.');
    } finally {
      isExporting = false;
      exportAbortCtrl = null;
      buildVideoBtn.disabled = false;
      exportVideoBtn.disabled = !currentTrack;
      batchExportBtn.disabled = false;
      exportAllPartsBtn.disabled = false;
      playPauseBtn.disabled = !currentTrack;
      restartPreviewBtn.disabled = !currentTrack;
      previewSeekRange.disabled = !currentTrack;
      cancelExportBtn.style.display = 'none';
      recIndicator.classList.remove('visible');
      drawStaticPreview();
    }
  }

  // ==================== SCRIPT STATS & LIVE STILL PREVIEW ====================
  function getPreviewTimeline() {
    if (currentTrack && currentTrack.timeline) return currentTrack.timeline;
    const batch = parseBatchScripts(scriptInput.value);
    const text = (batch.length >= 2 ? batch[0] : getActivePartScript()) || 'SEU ROTEIRO APARECE AQUI';
    const est = StudioTTS.estimateWebSpeechDuration(text, prefs.speechSpeed);
    return StudioTTS.buildTimeline(text, est, prefs.wordsPerChunk);
  }

  function updateScriptStats(resetTime = false) {
    updateBatchIndicator();
    renderPartsUI();
    const batch = parseBatchScripts(scriptInput.value);
    const text = batch.length >= 2 ? batch[0] : getActivePartScript();
    const tokens = StudioTTS.tokenizeScript(text);
    const estSpeech = StudioTTS.estimateWebSpeechDuration(text, prefs.speechSpeed);
    const tl = StudioTTS.buildTimeline(text, estSpeech, prefs.wordsPerChunk);

    statWords.textContent = `${tokens.length} ${tokens.length === 1 ? 'palavra' : 'palavras'}`;
    statChunks.textContent = `${tl.chunks.length} ${tl.chunks.length === 1 ? 'bloco' : 'blocos'}`;

    if (currentTrack && currentTrack.mode === 'audio-buffer') {
      statDuration.textContent = `Duração exata: ${formatTime(currentTrack.totalDuration)}`;
    } else {
      statDuration.textContent = `Duração est.: ${formatTime(tl.totalDuration)}`;
    }

    if (resetTime) {
      previewTime = 0;
    } else if (previewTime > (tl.totalDuration || 10)) {
      previewTime = Math.max(0, (tl.totalDuration || 10) - 0.5);
    }

    if (currentTrack && currentTrack.mode === 'webspeech') {
      currentTrack = StudioTTS.prepareWebSpeechTrack(text || 'Preview', prefs);
    } else if (currentTrack && currentTrack.mode === 'audio-buffer' && text) {
      currentTrack.timeline = StudioTTS.buildTimeline(text, currentTrack.speechDuration, prefs.wordsPerChunk);
    }
    rebuildStoryboard3D(text, currentTrack ? currentTrack.timeline : tl);
    if (!isPlaying && !isExporting) {
      drawStaticPreview();
    }
  }

  async function reloadVisualAssets() {
    if (loadedAssets) {
      loadedAssets.dispose();
      loadedAssets = null;
    }
    loadedAssets = await StudioRenderer.loadSceneAssets(backgrounds, logoRecord, prefs);
    if (!isPlaying && !isExporting) {
      drawStaticPreview();
    }
  }

  function stopLive3DIdleLoop() {
    if (live3DIdleRafId) {
      cancelAnimationFrame(live3DIdleRafId);
      live3DIdleRafId = null;
    }
  }

  function syncLive3DIdleLoop() {
    const hasReadyAI =
      !!prefs.enableAIScenes &&
      window.StudioAIScenes &&
      Array.isArray(currentAIScenes) &&
      currentAIScenes.some((b) => b && b.img);
    const has3D =
      !!prefs.enable3DMode &&
      window.Studio3D &&
      window.Studio3D.isAvailable();
    const shouldRun = (hasReadyAI || has3D) && !isPlaying && !isExporting;

    if (!shouldRun) {
      stopLive3DIdleLoop();
      return;
    }
    if (live3DIdleRafId) return;

    live3DIdleStartPerf = performance.now();
    const baseTime = currentTrack ? previewTime : 0;

    const step = (now) => {
      if ((!prefs.enable3DMode && !prefs.enableAIScenes) || isPlaying || isExporting) {
        live3DIdleRafId = null;
        return;
      }
      const tl = getPreviewTimeline();
      const total = Math.max(4, tl.totalDuration || 12);
      // Quando ainda não montou ou está parado no início, circula suavemente pelas cenas em tempo real!
      const elapsed = (now - live3DIdleStartPerf) / 1000;
      const liveT = currentTrack ? ((baseTime + elapsed) % total) : (elapsed % total);

      StudioRenderer.renderFrame({
        ctx,
        timeSec: liveT,
        totalDuration: total,
        assets: loadedAssets,
        timeline: tl,
        forcedWordIndex: null,
        prefs,
        isExport: false,
        partBadgeText: getActivePartBadge(),
        storyboard3D: currentStoryboard3D,
        aiScenes: currentAIScenes
      });
      live3DIdleRafId = requestAnimationFrame(step);
    };
    live3DIdleRafId = requestAnimationFrame(step);
  }

  function drawStaticPreview() {
    const tl = getPreviewTimeline();
    const maxDur = tl.totalDuration || 10;
    const t = Math.min(Math.max(previewTime || 0, 0), maxDur);
    StudioRenderer.renderFrame({
      ctx,
      timeSec: t,
      totalDuration: maxDur,
      assets: loadedAssets,
      timeline: tl,
      forcedWordIndex: currentTrack ? previewForcedWordIdx : null,
      prefs,
      isExport: false,
      partBadgeText: getActivePartBadge(),
      storyboard3D: currentStoryboard3D,
      aiScenes: currentAIScenes
    });
    syncLive3DIdleLoop();
  }

  // ==================== BUILD VIDEO FLOW ====================
  async function buildVideo(autoPlay = true) {
    const script = getActivePartScript();
    if (!script) {
      showToast('Cole seu roteiro primeiro!');
      scriptInput.focus();
      return;
    }

    stopPreview();
    buildVideoBtn.disabled = true;
    exportVideoBtn.disabled = true;
    exportAllPartsBtn.disabled = true;
    exportReadyBox.classList.remove('visible');
    const badgeNow = getActivePartBadge();
    setProgress(12, `Preparando narração${badgeNow ? ' (' + badgeNow + ')' : ''} e sincronizando legendas...`);

    try {
      setProgress(25, 'Sorteando fundos da biblioteca e carregando logo...');
      await reloadVisualAssets();

      currentTrack = await StudioTTS.prepareNarration({
        script,
        prefs,
        uploadedAudioFile,
        onStatus: (msg) => setProgress(45, msg)
      });

      if (prefs.enableAIScenes && window.StudioAIScenes) {
        setProgress(52, '🎨 Gerando cenas cinematográficas por IA (100% grátis)...');
        await ensureAIScenesReady(script, currentTrack.timeline, false, (done, total) => {
          const pct = 52 + Math.round((done / Math.max(1, total)) * 44);
          setProgress(pct, `🎨 Gerando cena cinematográfica por IA (${done}/${total})...`);
        });
      }

      previewTime = 0;
      previewForcedWordIdx = null;
      playPauseBtn.disabled = false;
      restartPreviewBtn.disabled = false;
      previewSeekRange.disabled = false;
      previewSeekRange.value = 0;
      exportVideoBtn.disabled = false;

      updatePreviewTimeUI(0, currentTrack.totalDuration);
      updateScriptStats();
      rebuildStoryboard3D(script, currentTrack.timeline);
      currentSFXEvents =
        prefs.enableSFX !== false && window.StudioSFX
          ? window.StudioSFX.detectSFXEvents(script, currentTrack.timeline, currentAIScenes || currentStoryboard3D)
          : [];
      drawStaticPreview();

      const fmt = StudioRenderer.pickBestMimeType();
      const partTxt = badgeNow ? ` (${badgeNow})` : '';
      exportVideoBtn.textContent = `⬇️ Baixar Vídeo${partTxt} (.${fmt.ext.toUpperCase()})`;

      const aiReadyCount = Array.isArray(currentAIScenes) ? currentAIScenes.filter((b) => b && b.img).length : 0;
      const sceneCount = prefs.enableAIScenes
        ? `${aiReadyCount} cenas IA`
        : prefs.enable3DMode
        ? (currentStoryboard3D ? `${currentStoryboard3D.length} cenas 3D` : 'Mundo 3D')
        : `${(loadedAssets ? loadedAssets.scenes.length : 0) || 'fundo padrão'} cena(s)`;
      const sfxTag = currentSFXEvents.length > 0 ? ` • 🔊 ${currentSFXEvents.length} SFX` : '';
      const modeLabel =
        currentTrack.mode === 'audio-buffer'
          ? `Áudio pronto (${formatTime(currentTrack.totalDuration)} exatos) • ${sceneCount}${sfxTag}`
          : `Voz pronta (~${formatTime(currentTrack.totalDuration)}) • ${sceneCount}${sfxTag}`;

      setProgress(100, `Vídeo montado${partTxt}! ${modeLabel}.`);
      showToast(`Vídeo${partTxt} montado! Confira no preview ou clique em Baixar.`);

      if (autoPlay) {
        startPreview(0);
      }
    } catch (err) {
      console.error(err);
      setProgress(0, 'Erro: ' + err.message);
      showToast(err.message);
    } finally {
      buildVideoBtn.disabled = false;
      exportAllPartsBtn.disabled = false;
    }
  }

  // ==================== PREVIEW PLAYBACK ====================
  function updatePreviewTimeUI(current, total) {
    const safeTotal = Math.max(0.1, total || 0.1);
    previewTimeLabel.textContent = `${formatTime(current)} / ${formatTime(safeTotal)}`;
    previewSeekRange.value = Math.min(1000, Math.round((current / safeTotal) * 1000));
  }

  function stopPreview() {
    isPlaying = false;
    playPauseBtn.textContent = '▶ Reproduzir';
    if (previewRafId) { cancelAnimationFrame(previewRafId); previewRafId = null; }
    stopLive3DIdleLoop();
    if (previewAudioSource) {
      try { previewAudioSource.onended = null; previewAudioSource.stop(); } catch {}
      previewAudioSource = null;
    }
    if (previewMusicCtrl) {
      previewMusicCtrl.stop();
      previewMusicCtrl = null;
    }
    if (previewSfxCtrl) {
      previewSfxCtrl.stop();
      previewSfxCtrl = null;
    }
    if (testMusicCtrl) {
      testMusicCtrl.stop();
      testMusicCtrl = null;
      if (testMusicBtn) testMusicBtn.textContent = '🔊 Ouvir Trilha';
    }
    if (previewWebSpeechCtrl) {
      previewWebSpeechCtrl.stop();
      previewWebSpeechCtrl = null;
    }
    if (loadedAssets) loadedAssets.pauseVideos();
    if (!isExporting) syncLive3DIdleLoop();
  }

  async function startPreview(fromSec = 0) {
    if (!currentTrack || isExporting) return;
    stopPreview();
    stopLive3DIdleLoop();

    isPlaying = true;
    playPauseBtn.textContent = '⏸ Pausar';
    previewForcedWordIdx = null;

    if (loadedAssets) {
      if (fromSec <= 0.05) loadedAssets.resetVideos();
      loadedAssets.playVideos();
    }

    // Inicia música de fundo suave no preview (se habilitada)
    const bgmVol = Math.max(0, Math.min(0.6, (Number(prefs.musicVolume) || 0) / 100));
    if (StudioMusic && bgmVol > 0 && prefs.musicTrack !== 'none') {
      try {
        const audioCtx = StudioTTS.getAudioContext();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        const musicBuf = await StudioMusic.getMusicBuffer(prefs, customMusicRecord);
        if (isPlaying && musicBuf) {
          previewMusicCtrl = StudioMusic.startMusicLayer(audioCtx, audioCtx.destination, musicBuf, {
            volume: bgmVol,
            offsetSec: fromSec,
            totalDuration: Math.max(1, currentTrack.totalDuration - fromSec)
          });
        }
      } catch {}
    }

    // Inicia efeitos sonoros automáticos (SFX) sincronizados no preview!
    const sfxVol = Math.max(0, Math.min(1.0, (Number(prefs.sfxVolume ?? 68)) / 100));
    if (prefs.enableSFX !== false && window.StudioSFX && sfxVol > 0) {
      try {
        const audioCtx = StudioTTS.getAudioContext();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        const evs =
          currentSFXEvents && currentSFXEvents.length > 0
            ? currentSFXEvents
            : window.StudioSFX.detectSFXEvents(currentTrack.script, currentTrack.timeline, currentAIScenes || currentStoryboard3D);
        if (isPlaying && evs.length > 0) {
          previewSfxCtrl = window.StudioSFX.startSFXLayer(audioCtx, audioCtx.destination, evs, {
            offsetSec: fromSec,
            volume: sfxVol
          });
        }
      } catch {}
    }

    if (currentTrack.mode === 'audio-buffer' && currentTrack.audioBuffer) {
      const audioCtx = StudioTTS.getAudioContext();
      if (audioCtx.state === 'suspended') await audioCtx.resume();

      const rate = currentTrack.playbackRate || 1.0;
      const clampedStart = Math.max(0, Math.min(currentTrack.speechDuration - 0.05, fromSec));
      const bufferOffset = clampedStart * rate;

      previewAudioSource = audioCtx.createBufferSource();
      previewAudioSource.buffer = currentTrack.audioBuffer;
      previewAudioSource.playbackRate.value = rate;
      previewAudioSource.connect(audioCtx.destination);

      previewAudioOffset = clampedStart;
      previewAudioStartCtx = audioCtx.currentTime;
      let endedAt = null;

      previewAudioSource.onended = () => {
        endedAt = performance.now();
      };
      previewAudioSource.start(0, Math.max(0, Math.min(currentTrack.audioBuffer.duration - 0.02, bufferOffset)));

      const loop = () => {
        if (!isPlaying) return;
        const elapsed = previewAudioOffset + (audioCtx.currentTime - previewAudioStartCtx);
        previewTime = Math.min(currentTrack.totalDuration, elapsed);

        StudioRenderer.renderFrame({
          ctx,
          timeSec: previewTime,
          totalDuration: currentTrack.totalDuration,
          assets: loadedAssets,
          timeline: currentTrack.timeline,
          forcedWordIndex: null,
          prefs,
          isExport: false,
          partBadgeText: getActivePartBadge(),
          storyboard3D: currentStoryboard3D,
          aiScenes: currentAIScenes
        });
        updatePreviewTimeUI(previewTime, currentTrack.totalDuration);

        if (endedAt !== null && performance.now() - endedAt >= StudioTTS.TAIL_PAD_SEC * 1000) {
          stopPreview();
          previewTime = 0;
          updatePreviewTimeUI(currentTrack.totalDuration, currentTrack.totalDuration);
          return;
        }
        previewRafId = requestAnimationFrame(loop);
      };
      previewRafId = requestAnimationFrame(loop);
    } else {
      // Web Speech API sincronizado em tempo real
      previewTime = 0;
      previewForcedWordIdx = 0;
      previewStartPerf = performance.now();

      previewWebSpeechCtrl = StudioTTS.playWebSpeechSynced({
        script: currentTrack.script,
        speed: prefs.speechSpeed,
        voiceURI: prefs.webSpeechVoiceURI,
        onWordIndex: (wIdx) => { previewForcedWordIdx = wIdx; },
        onComplete: () => {
          stopPreview();
          updatePreviewTimeUI(previewTime, Math.max(previewTime, currentTrack.totalDuration));
        },
        onError: (err) => {
          stopPreview();
          showToast(err.message);
        }
      });

      const loop = () => {
        if (!isPlaying) return;
        previewTime = (performance.now() - previewStartPerf) / 1000;
        const displayTotal = Math.max(currentTrack.totalDuration, previewTime);

        StudioRenderer.renderFrame({
          ctx,
          timeSec: previewTime,
          totalDuration: displayTotal,
          assets: loadedAssets,
          timeline: currentTrack.timeline,
          forcedWordIndex: previewForcedWordIdx,
          prefs,
          isExport: false,
          partBadgeText: getActivePartBadge(),
          storyboard3D: currentStoryboard3D,
          aiScenes: currentAIScenes
        });
        updatePreviewTimeUI(previewTime, displayTotal);
        previewRafId = requestAnimationFrame(loop);
      };
      previewRafId = requestAnimationFrame(loop);
    }
  }

  // ==================== EXPORT & DOWNLOAD ====================
  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function runExport(captureTabAudio = false) {
    if (!currentTrack || isExporting) return;
    stopPreview();
    stopLive3DIdleLoop();

    isExporting = true;
    exportAbortCtrl = new AbortController();
    buildVideoBtn.disabled = true;
    exportVideoBtn.disabled = true;
    exportAllPartsBtn.disabled = true;
    playPauseBtn.disabled = true;
    restartPreviewBtn.disabled = true;
    previewSeekRange.disabled = true;
    cancelExportBtn.style.display = 'inline-flex';
    recIndicator.classList.add('visible');
    exportReadyBox.classList.remove('visible');
    const badge = getActivePartBadge();
    setProgress(1, `Renderizando vídeo 1080×1920${badge ? ' (' + badge + ')' : ''} em tempo real (não feche esta aba)...`);

    try {
      const musicBuffer = StudioMusic && prefs.musicTrack !== 'none' && (Number(prefs.musicVolume) || 0) > 0
        ? await StudioMusic.getMusicBuffer(prefs, customMusicRecord)
        : null;

      const exportSFXEvents =
        prefs.enableSFX !== false && window.StudioSFX
          ? window.StudioSFX.detectSFXEvents(currentTrack.script, currentTrack.timeline, currentAIScenes || currentStoryboard3D)
          : [];

      const result = await StudioRenderer.exportVideo({
        canvas,
        track: currentTrack,
        assets: loadedAssets,
        prefs,
        musicBuffer,
        sfxEvents: exportSFXEvents,
        partBadgeText: badge,
        storyboard3D: currentStoryboard3D,
        aiScenes: currentAIScenes,
        captureTabAudio,
        signal: exportAbortCtrl.signal,
        onProgress: (pct, elapsed, total) => {
          setProgress(pct, `Renderizando${badge ? ' ' + badge : ''} 1080×1920... ${formatTime(elapsed)} / ${formatTime(Math.max(elapsed, total))}`);
        }
      });

      if (lastExportUrl) URL.revokeObjectURL(lastExportUrl);
      lastExportUrl = URL.createObjectURL(result.blob);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
      lastExportFilename = `tiktok-studio${getActivePartFileSuffix()}-${stamp}.${result.ext}`;

      exportFileMeta.textContent = `${lastExportFilename} • ${formatTime(result.duration)} • ${formatBytes(result.blob.size)}`;
      exportReadyBox.classList.add('visible');
      setProgress(100, `Exportação concluída! Download iniciado (${formatBytes(result.blob.size)}).`);

      triggerDownload(lastExportUrl, lastExportFilename);
      showToast(`Vídeo${badge ? ' ' + badge : ''} 1080×1920 gerado e baixado!`);
    } catch (err) {
      console.error(err);
      setProgress(0, err.message || 'Exportação interrompida.');
      showToast(err.message || 'Falha ao exportar vídeo.');
    } finally {
      isExporting = false;
      exportAbortCtrl = null;
      buildVideoBtn.disabled = false;
      exportVideoBtn.disabled = !currentTrack;
      exportAllPartsBtn.disabled = false;
      playPauseBtn.disabled = !currentTrack;
      restartPreviewBtn.disabled = !currentTrack;
      previewSeekRange.disabled = !currentTrack;
      cancelExportBtn.style.display = 'none';
      recIndicator.classList.remove('visible');
      drawStaticPreview();
    }
  }

  async function runBatchExportAllParts() {
    const count = getPartCount();
    const parts = getPartsArray();
    if (count <= 1 || isExporting) return;
    if (!scriptInput.value.trim()) {
      showToast('Cole seu roteiro primeiro!');
      return;
    }
    if (prefs.ttsProvider === 'webspeech') {
      showToast('Para baixar todas as partes automaticamente de uma vez, use a ✨ Voz Neural Realista!');
      return;
    }

    stopPreview();
    stopLive3DIdleLoop();
    isExporting = true;
    exportAbortCtrl = new AbortController();
    buildVideoBtn.disabled = true;
    exportVideoBtn.disabled = true;
    exportAllPartsBtn.disabled = true;
    playPauseBtn.disabled = true;
    restartPreviewBtn.disabled = true;
    previewSeekRange.disabled = true;
    cancelExportBtn.style.display = 'inline-flex';
    recIndicator.classList.add('visible');
    exportReadyBox.classList.remove('visible');

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
    let completed = 0;

    try {
      const musicBuffer = StudioMusic && prefs.musicTrack !== 'none' && (Number(prefs.musicVolume) || 0) > 0
        ? await StudioMusic.getMusicBuffer(prefs, customMusicRecord)
        : null;

      for (let i = 0; i < count; i++) {
        if (exportAbortCtrl.signal.aborted) break;
        const partScript = (parts[i] || '').trim();
        if (!partScript) continue;

        activePartIndex = i;
        renderPartsUI();
        const badge = getActivePartBadge(i);
        setProgress(Math.round((i / count) * 100), `Gerando voz e fundos da ${badge}...`);

        await reloadVisualAssets();
        const track = await StudioTTS.prepareNarration({
          script: partScript,
          prefs,
          uploadedAudioFile,
          onStatus: (msg) => setProgress(Math.round(((i + 0.15) / count) * 100), `${badge}: ${msg}`)
        });
        currentTrack = track;
        const partStoryboard3D = rebuildStoryboard3D(partScript, track.timeline);
        let partAIScenes = null;
        if (prefs.enableAIScenes && window.StudioAIScenes) {
          partAIScenes = await ensureAIScenesReady(partScript, track.timeline, true, (done, tot) => {
            setProgress(Math.round(((i + 0.25 * (done / Math.max(1, tot))) / count) * 100), `${badge}: Cena IA ${done}/${tot}...`);
          });
        }

        const partSFXEvents =
          prefs.enableSFX !== false && window.StudioSFX
            ? window.StudioSFX.detectSFXEvents(partScript, track.timeline, partAIScenes || partStoryboard3D)
            : [];

        const result = await StudioRenderer.exportVideo({
          canvas,
          track,
          assets: loadedAssets,
          prefs,
          musicBuffer,
          sfxEvents: partSFXEvents,
          partBadgeText: badge,
          storyboard3D: partStoryboard3D,
          aiScenes: partAIScenes,
          captureTabAudio: false,
          signal: exportAbortCtrl.signal,
          onProgress: (pct, elapsed, total) => {
            const globalPct = Math.round(((i + pct / 100) / count) * 100);
            setProgress(globalPct, `Renderizando ${badge}... ${formatTime(elapsed)} / ${formatTime(Math.max(elapsed, total))}`);
          }
        });

        const url = URL.createObjectURL(result.blob);
        const filename = `tiktok-studio${getActivePartFileSuffix(i)}-${stamp}.${result.ext}`;
        triggerDownload(url, filename);
        if (lastExportUrl) URL.revokeObjectURL(lastExportUrl);
        lastExportUrl = url;
        lastExportFilename = filename;
        completed++;

        await new Promise((r) => setTimeout(r, 700));
      }

      if (completed > 0) {
        exportFileMeta.textContent = `${completed} partes baixadas com sucesso! Último: ${lastExportFilename}`;
        exportReadyBox.classList.add('visible');
        setProgress(100, `✅ Todas as ${completed} partes foram geradas e baixadas!`);
        showToast(`Todas as ${completed} partes foram baixadas!`);
      }
    } catch (err) {
      console.error(err);
      setProgress(0, err.message || 'Exportação em lote interrompida.');
      showToast(err.message || 'Exportação interrompida.');
    } finally {
      isExporting = false;
      exportAbortCtrl = null;
      buildVideoBtn.disabled = false;
      exportVideoBtn.disabled = !currentTrack;
      exportAllPartsBtn.disabled = false;
      playPauseBtn.disabled = !currentTrack;
      restartPreviewBtn.disabled = !currentTrack;
      previewSeekRange.disabled = !currentTrack;
      cancelExportBtn.style.display = 'none';
      recIndicator.classList.remove('visible');
      drawStaticPreview();
    }
  }

  // ==================== EVENT LISTENERS ====================
  // Drag & Drop / Upload de Fundos
  bgDropzone.addEventListener('click', () => bgFileInput.click());
  bgFileInput.addEventListener('change', (e) => {
    handleBackgroundFiles(e.target.files);
    bgFileInput.value = '';
  });
  bgDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    bgDropzone.classList.add('dragover');
  });
  bgDropzone.addEventListener('dragleave', () => bgDropzone.classList.remove('dragover'));
  bgDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    bgDropzone.classList.remove('dragover');
    handleBackgroundFiles(e.dataTransfer.files);
  });

  genSamplesBtn.addEventListener('click', async () => {
    genSamplesBtn.disabled = true;
    genSamplesBtn.textContent = 'Gerando...';
    try {
      const created = await StudioDB.generateSampleBackgrounds();
      backgrounds.push(...created);
      renderBackgroundGallery();
      await reloadVisualAssets();
      showToast('4 fundos verticais 1080×1920 gerados e salvos!');
    } finally {
      genSamplesBtn.disabled = false;
      genSamplesBtn.textContent = '✨ 4 Prontos';
    }
  });

  clearBgBtn.addEventListener('click', async () => {
    if (backgrounds.length === 0) return;
    if (!confirm('Remover todas as imagens e vídeos de fundo salvos?')) return;
    await StudioDB.clearBackgrounds();
    backgrounds = [];
    renderBackgroundGallery();
    await reloadVisualAssets();
    showToast('Biblioteca de fundos limpa.');
  });

  // Modo Mundo 3D de Bonequinhos (Three.js) e Modo 3: Cenas Cinematográficas por IA
  async function set3DModeEnabled(enabled) {
    prefs.enable3DMode = !!enabled;
    if (prefs.enable3DMode) prefs.enableAIScenes = false;
    StudioDB.savePrefs(prefs);
    const batch = parseBatchScripts(scriptInput.value);
    const text = batch.length >= 2 ? batch[0] : getActivePartScript();
    rebuildStoryboard3D(text, currentTrack ? currentTrack.timeline : getPreviewTimeline());
    await reloadVisualAssets();
    drawStaticPreview();
    showToast(prefs.enable3DMode ? '🧱 Modo Mundo 3D de Bonequinhos ATIVADO!' : '🎬 Voltando para vídeos de fundo HD.');
  }

  async function setAIScenesEnabled(enabled) {
    prefs.enableAIScenes = !!enabled;
    if (prefs.enableAIScenes) prefs.enable3DMode = false;
    StudioDB.savePrefs(prefs);
    update3DModeUI();
    await reloadVisualAssets();
    drawStaticPreview();
    showToast(
      prefs.enableAIScenes
        ? '🎨 Cenas Cinematográficas por IA ATIVADAS! Clique em "Montar Vídeo" ou "Gerar Cenas IA".'
        : '🎬 Modo Cenas IA desativado.'
    );
  }

  if (enableAIScenesToggle) {
    enableAIScenesToggle.addEventListener('change', () => setAIScenesEnabled(enableAIScenesToggle.checked));
  }
  if (quickAIBtn) {
    quickAIBtn.addEventListener('click', () => setAIScenesEnabled(!prefs.enableAIScenes));
  }
  if (aiStyleSelect) {
    aiStyleSelect.addEventListener('change', () => {
      prefs.aiSceneStyle = aiStyleSelect.value;
      currentAIScenesKey = '';
      StudioDB.savePrefs(prefs);
    });
  }
  if (aiPaceSelect) {
    aiPaceSelect.addEventListener('change', () => {
      prefs.aiScenePace = aiPaceSelect.value;
      currentAIScenesKey = '';
      StudioDB.savePrefs(prefs);
    });
  }
  if (enableSfxToggle) {
    enableSfxToggle.addEventListener('change', () => {
      prefs.enableSFX = enableSfxToggle.checked;
      StudioDB.savePrefs(prefs);
      showToast(prefs.enableSFX ? '🔊 Efeitos sonoros (SFX) ativados para todos os vídeos!' : '🔇 Efeitos sonoros (SFX) desativados.');
    });
  }
  if (sfxVolRange) {
    sfxVolRange.addEventListener('input', () => {
      prefs.sfxVolume = Number(sfxVolRange.value);
      if (sfxVolVal) sfxVolVal.textContent = `${prefs.sfxVolume}%`;
      StudioDB.savePrefs(prefs);
    });
  }
  if (testSfxBtn) {
    testSfxBtn.addEventListener('click', async () => {
      if (!window.StudioSFX) return;
      const audioCtx = StudioTTS.getAudioContext();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      window.StudioSFX.playDemoSFX(audioCtx, Math.max(0.3, (Number(prefs.sfxVolume ?? 68)) / 100));
      showToast('🔊 Tocando amostra de SFX (batidas, celular e impacto de susto)!');
    });
  }
  if (aiHfKeyInput) {
    aiHfKeyInput.addEventListener('input', () => {
      prefs.aiHfKey = aiHfKeyInput.value;
      StudioDB.savePrefs(prefs);
    });
  }
  if (aiGeminiKeyInput) {
    aiGeminiKeyInput.addEventListener('input', () => {
      prefs.aiGeminiKey = aiGeminiKeyInput.value;
      StudioDB.savePrefs(prefs);
    });
  }
  if (generateAIScenesBtn) {
    generateAIScenesBtn.addEventListener('click', async () => {
      const script = getActivePartScript();
      if (!script) {
        showToast('Cole seu roteiro primeiro!');
        scriptInput.focus();
        return;
      }
      if (!prefs.enableAIScenes) {
        prefs.enableAIScenes = true;
        prefs.enable3DMode = false;
        StudioDB.savePrefs(prefs);
        update3DModeUI();
      }
      try {
        const tl = currentTrack ? currentTrack.timeline : getPreviewTimeline();
        setProgress(10, '🎨 Gerando cenas cinematográficas por IA (grátis)...');
        await ensureAIScenesReady(script, tl, true, (done, total) => {
          setProgress(10 + Math.round((done / Math.max(1, total)) * 88), `🎨 Gerando cena IA ${done}/${total}...`);
        });
        setProgress(100, '🎨 Cenas cinematográficas por IA prontas!');
        showToast('Cenas IA geradas! Confira no preview ou clique em Montar Vídeo.');
        drawStaticPreview();
      } catch (err) {
        setProgress(0, 'Erro IA: ' + err.message);
        showToast(err.message);
      }
    });
  }

  if (enable3DModeToggle) {
    enable3DModeToggle.addEventListener('change', () => set3DModeEnabled(enable3DModeToggle.checked));
  }
  if (quick3DBtn) {
    quick3DBtn.addEventListener('click', () => set3DModeEnabled(!prefs.enable3DMode));
  }

  // Controles de Fundo
  bgModeSelect.addEventListener('change', async () => {
    prefs.bgMode = bgModeSelect.value;
    bgIntervalField.style.display = prefs.bgMode === 'cycle-random' ? 'flex' : 'none';
    StudioDB.savePrefs(prefs);
    await reloadVisualAssets();
  });

  bgIntervalRange.addEventListener('input', () => {
    prefs.bgSwitchInterval = Number(bgIntervalRange.value);
    bgIntervalVal.textContent = `${prefs.bgSwitchInterval}s`;
    StudioDB.savePrefs(prefs);
  });

  kenBurnsRange.addEventListener('input', () => {
    const v = Number(kenBurnsRange.value);
    prefs.kenBurnsStrength = v / 100;
    kenBurnsVal.textContent = `${v}%`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  overlayRange.addEventListener('input', () => {
    const v = Number(overlayRange.value);
    prefs.overlayOpacity = v / 100;
    overlayVal.textContent = `${v}%`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  // Controles de Logo
  async function loadDefaultChannelLogo(forceSave = false) {
    try {
      let blob = null;
      try {
        let res = await fetch('./logo-sedector.png', { cache: 'no-store' });
        if (!res.ok) res = await fetch('./logo-default.png', { cache: 'no-store' });
        if (!res.ok) res = await fetch('http://localhost:3000/logo-sedector.png');
        if (!res.ok) res = await fetch('http://localhost:3000/logo-default.png');
        if (res.ok) blob = await res.blob();
      } catch {}

      if (!blob) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#25f4ee';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(256, 256, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(256, 256, 190, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(225, 175);
        ctx.lineTo(225, 337);
        ctx.lineTo(330, 256);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 38px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STUDIO', 256, 125);

        ctx.fillStyle = '#25f4ee';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText('9:16 HD', 256, 385);

        blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
      }

      const file = new File([blob], 'logo-default.png', { type: 'image/png' });
      logoRecord = await StudioDB.saveLogoFile(file);
      prefs.logoUserRemoved = false;
      StudioDB.savePrefs(prefs);
      renderLogoPreview();
      if (forceSave) {
        await reloadVisualAssets();
        showToast('Logo padrão restaurada e salva!');
      }
      return true;
    } catch {
      return false;
    }
  }

  uploadLogoBtn.addEventListener('click', () => logoFileInput.click());
  logoFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      logoRecord = await StudioDB.saveLogoFile(file);
      prefs.logoUserRemoved = false;
      StudioDB.savePrefs(prefs);
      renderLogoPreview();
      await reloadVisualAssets();
      showToast('Logo salva! Será aplicada em todos os vídeos.');
    } catch (err) {
      showToast(err.message);
    }
    logoFileInput.value = '';
  });

  restoreDefaultLogoBtn.addEventListener('click', () => loadDefaultChannelLogo(true));

  removeLogoBtn.addEventListener('click', async () => {
    await StudioDB.deleteLogo();
    logoRecord = null;
    prefs.logoUserRemoved = true;
    StudioDB.savePrefs(prefs);
    renderLogoPreview();
    await reloadVisualAssets();
    showToast('Logo removida.');
  });

  logoPosGrid.querySelectorAll('.pos-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.logoPosition = btn.dataset.pos;
      logoPosGrid.querySelectorAll('.pos-btn').forEach((b) => b.classList.toggle('active', b === btn));
      StudioDB.savePrefs(prefs);
      if (!isPlaying) drawStaticPreview();
    });
  });

  logoSizeRange.addEventListener('input', () => {
    prefs.logoSize = Number(logoSizeRange.value);
    logoSizeVal.textContent = `${prefs.logoSize}%`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  logoOpacityRange.addEventListener('input', () => {
    prefs.logoOpacity = Number(logoOpacityRange.value);
    logoOpacityVal.textContent = `${prefs.logoOpacity}%`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  // Controles de Voz / TTS
  ttsProviderSelect.addEventListener('change', () => {
    prefs.ttsProvider = ttsProviderSelect.value;
    updateProviderVisibility();
    StudioDB.savePrefs(prefs);
  });

  neuralVoiceSelect.addEventListener('change', () => {
    prefs.neuralVoice = neuralVoiceSelect.value;
    StudioDB.savePrefs(prefs);
  });

  neuralPitchRange.addEventListener('input', () => {
    const p = Number(neuralPitchRange.value) || 0;
    prefs.neuralPitch = p;
    neuralPitchVal.textContent = `${p >= 0 ? '+' : ''}${p} Hz`;
    StudioDB.savePrefs(prefs);
  });

  let activeTestSource = null;
  testNeuralVoiceBtn.addEventListener('click', async () => {
    if (activeTestSource) {
      try { activeTestSource.stop(); } catch {}
      activeTestSource = null;
    }
    testNeuralVoiceBtn.disabled = true;
    testNeuralVoiceBtn.textContent = 'Gerando...';
    try {
      activeTestSource = await StudioTTS.testNeuralVoice(
        neuralVoiceSelect.value,
        prefs.speechSpeed,
        prefs.neuralPitch,
        scriptInput.value
      );
      showToast('Reproduzindo amostra da voz neural!');
    } catch (err) {
      showToast(err.message);
    } finally {
      testNeuralVoiceBtn.disabled = false;
      testNeuralVoiceBtn.textContent = '🔊 Testar Voz';
    }
  });

  webSpeechVoiceSelect.addEventListener('change', () => {
    prefs.webSpeechVoiceURI = webSpeechVoiceSelect.value;
    StudioDB.savePrefs(prefs);
  });

  elevenKeyInput.addEventListener('input', () => { prefs.elevenApiKey = elevenKeyInput.value; StudioDB.savePrefs(prefs); });
  elevenVoiceInput.addEventListener('input', () => { prefs.elevenVoiceId = elevenVoiceInput.value; StudioDB.savePrefs(prefs); });
  elevenModelSelect.addEventListener('change', () => { prefs.elevenModelId = elevenModelSelect.value; StudioDB.savePrefs(prefs); });
  elevenVoiceSelect.addEventListener('change', () => {
    elevenVoiceInput.value = elevenVoiceSelect.value;
    prefs.elevenVoiceId = elevenVoiceSelect.value;
    StudioDB.savePrefs(prefs);
  });

  loadElevenVoicesBtn.addEventListener('click', async () => {
    loadElevenVoicesBtn.disabled = true;
    loadElevenVoicesBtn.textContent = 'Buscando...';
    try {
      const voices = await StudioTTS.fetchElevenLabsVoices(elevenKeyInput.value);
      elevenVoiceSelect.innerHTML = '';
      voices.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = `${v.name} (${v.category || 'voz'})`;
        elevenVoiceSelect.appendChild(opt);
      });
      elevenVoiceSelect.style.display = 'block';
      if (voices.length > 0) {
        elevenVoiceSelect.value = voices[0].id;
        elevenVoiceInput.value = voices[0].id;
        prefs.elevenVoiceId = voices[0].id;
        StudioDB.savePrefs(prefs);
      }
      showToast(`${voices.length} vozes da ElevenLabs carregadas!`);
    } catch (err) {
      showToast(err.message);
    } finally {
      loadElevenVoicesBtn.disabled = false;
      loadElevenVoicesBtn.textContent = 'Carregar minhas vozes';
    }
  });

  openaiKeyInput.addEventListener('input', () => { prefs.openaiApiKey = openaiKeyInput.value; StudioDB.savePrefs(prefs); });
  openaiVoiceSelect.addEventListener('change', () => { prefs.openaiVoice = openaiVoiceSelect.value; StudioDB.savePrefs(prefs); });
  openaiModelSelect.addEventListener('change', () => { prefs.openaiModel = openaiModelSelect.value; StudioDB.savePrefs(prefs); });

  googleKeyInput.addEventListener('input', () => { prefs.googleApiKey = googleKeyInput.value; StudioDB.savePrefs(prefs); });
  googleVoiceSelect.addEventListener('change', () => { prefs.googleVoice = googleVoiceSelect.value; StudioDB.savePrefs(prefs); });

  uploadAudioBtn.addEventListener('click', () => audioFileInput.click());
  audioFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    uploadedAudioFile = file;
    uploadedAudioName.textContent = `Selecionado: ${file.name} (${formatBytes(file.size)})`;
    showToast('Áudio pronto! Agora clique em "Montar Vídeo".');
  });

  function setSpeed(val) {
    const s = Math.max(0.85, Math.min(1.4, Number(val) || 1.0));
    prefs.speechSpeed = s;
    speedRange.value = s;
    speedVal.textContent = `${s.toFixed(2)}x`;
    speedPresets.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.toggle('active', Math.abs(Number(c.dataset.speed) - s) < 0.01);
    });
    StudioDB.savePrefs(prefs);
    updateScriptStats();
  }

  speedRange.addEventListener('input', () => setSpeed(speedRange.value));
  speedPresets.querySelectorAll('.preset-chip').forEach((c) => {
    c.addEventListener('click', () => setSpeed(c.dataset.speed));
  });

  // Controles de Legendas
  chunkPresets.querySelectorAll('.preset-chip').forEach((c) => {
    c.addEventListener('click', () => {
      prefs.wordsPerChunk = Number(c.dataset.chunk);
      chunkPresets.querySelectorAll('.preset-chip').forEach((x) => x.classList.toggle('active', x === c));
      StudioDB.savePrefs(prefs);
      if (currentTrack && currentTrack.mode === 'audio-buffer') {
        currentTrack.timeline = StudioTTS.buildTimeline(scriptInput.value, currentTrack.speechDuration, prefs.wordsPerChunk);
      }
      updateScriptStats();
    });
  });

  function setHighlightColor(hex) {
    prefs.subtitleHighlight = hex;
    highlightColorPicker.value = hex;
    highlightSwatches.querySelectorAll('.swatch').forEach((s) => {
      s.classList.toggle('active', s.dataset.color.toLowerCase() === hex.toLowerCase());
    });
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  }

  highlightSwatches.querySelectorAll('.swatch').forEach((s) => {
    s.addEventListener('click', () => setHighlightColor(s.dataset.color));
  });
  highlightColorPicker.addEventListener('input', () => setHighlightColor(highlightColorPicker.value));

  subSizeRange.addEventListener('input', () => {
    prefs.subtitleSize = Number(subSizeRange.value);
    subSizeVal.textContent = `${prefs.subtitleSize}px`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  subPosRange.addEventListener('input', () => {
    prefs.subtitlePositionY = Number(subPosRange.value);
    subPosVal.textContent = `${prefs.subtitlePositionY}%`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  subOutlineRange.addEventListener('input', () => {
    prefs.subtitleOutline = Number(subOutlineRange.value);
    subOutlineVal.textContent = `${prefs.subtitleOutline}px`;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  subUppercaseToggle.addEventListener('change', () => {
    prefs.subtitleUppercase = subUppercaseToggle.checked;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  safeZonesToggle.addEventListener('change', () => {
    prefs.showSafeZones = safeZonesToggle.checked;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  // Música de Fundo Suave
  function renderCustomMusicUI() {
    if (!customMusicRecord) {
      customMusicName.textContent = 'Nenhuma música própria salva ainda.';
      removeMusicBtn.disabled = true;
    } else {
      customMusicName.textContent = `Salva: ${customMusicRecord.name} (${formatBytes(customMusicRecord.size)})`;
      removeMusicBtn.disabled = false;
    }
  }

  musicTrackSelect.addEventListener('change', () => {
    prefs.musicTrack = musicTrackSelect.value;
    customMusicBox.classList.toggle('active', prefs.musicTrack === 'custom');
    StudioDB.savePrefs(prefs);
    if (testMusicCtrl) {
      testMusicCtrl.stop();
      testMusicCtrl = null;
      testMusicBtn.textContent = '🔊 Ouvir Trilha';
    }
  });

  musicVolRange.addEventListener('input', () => {
    prefs.musicVolume = Number(musicVolRange.value);
    musicVolVal.textContent = `${prefs.musicVolume}%`;
    StudioDB.savePrefs(prefs);
  });

  uploadMusicBtn.addEventListener('click', () => musicFileInput.click());
  musicFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      customMusicRecord = await StudioDB.saveCustomMusicFile(file);
      prefs.musicTrack = 'custom';
      musicTrackSelect.value = 'custom';
      customMusicBox.classList.add('active');
      StudioDB.savePrefs(prefs);
      renderCustomMusicUI();
      showToast('Música de fundo salva! Será aplicada automaticamente nos vídeos.');
    } catch (err) {
      showToast(err.message);
    }
    musicFileInput.value = '';
  });

  removeMusicBtn.addEventListener('click', async () => {
    await StudioDB.deleteCustomMusic();
    customMusicRecord = null;
    renderCustomMusicUI();
    showToast('Música própria removida.');
  });

  testMusicBtn.addEventListener('click', async () => {
    if (testMusicCtrl) {
      testMusicCtrl.stop();
      testMusicCtrl = null;
      testMusicBtn.textContent = '🔊 Ouvir Trilha';
      return;
    }
    if (prefs.musicTrack === 'none') {
      showToast('Selecione um estilo de trilha primeiro!');
      return;
    }
    if (prefs.musicTrack === 'custom' && !customMusicRecord) {
      showToast('Suba uma música MP3/WAV primeiro!');
      return;
    }
    testMusicBtn.disabled = true;
    testMusicBtn.textContent = 'Carregando...';
    try {
      const audioCtx = StudioTTS.getAudioContext();
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const buf = await StudioMusic.getMusicBuffer(prefs, customMusicRecord);
      if (buf) {
        testMusicCtrl = StudioMusic.startMusicLayer(audioCtx, audioCtx.destination, buf, {
          volume: Math.max(0.25, (Number(prefs.musicVolume) || 18) / 100),
          offsetSec: 0,
          totalDuration: 12
        });
        testMusicBtn.textContent = '⏹ Parar Trilha';
        setTimeout(() => {
          if (testMusicCtrl) {
            testMusicCtrl.stop();
            testMusicCtrl = null;
            testMusicBtn.textContent = '🔊 Ouvir Trilha';
          }
        }, 12200);
      }
    } catch (err) {
      showToast('Erro ao tocar trilha: ' + err.message);
      testMusicBtn.textContent = '🔊 Ouvir Trilha';
    } finally {
      testMusicBtn.disabled = false;
    }
  });

  // Partes (Parte 1 / 2 / 3)
  partModePresets.querySelectorAll('.preset-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopPreview();
      prefs.partMode = btn.dataset.pmode;
      activePartIndex = 0;
      currentTrack = null;
      exportVideoBtn.disabled = true;
      playPauseBtn.disabled = true;
      restartPreviewBtn.disabled = true;
      previewSeekRange.disabled = true;
      partModePresets.querySelectorAll('.preset-chip').forEach((c) => c.classList.toggle('active', c === btn));
      StudioDB.savePrefs(prefs);
      updateScriptStats();
    });
  });

  manualPartPresets.querySelectorAll('.preset-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.manualPartNumber = Number(btn.dataset.pnum) || 1;
      manualPartPresets.querySelectorAll('.preset-chip').forEach((c) => c.classList.toggle('active', c === btn));
      StudioDB.savePrefs(prefs);
      updateScriptStats();
    });
  });

  showPartBadgeToggle.addEventListener('change', () => {
    prefs.showPartBadge = showPartBadgeToggle.checked;
    StudioDB.savePrefs(prefs);
    if (!isPlaying) drawStaticPreview();
  });

  autoCliffhangerToggle.addEventListener('change', () => {
    prefs.autoCliffhanger = autoCliffhangerToggle.checked;
    StudioDB.savePrefs(prefs);
    updateScriptStats();
  });

  exportAllPartsBtn.addEventListener('click', runBatchExportAllParts);
  batchExportBtn.addEventListener('click', runBatchExportScripts);

  // Roteiro & Ações Principais
  let scriptInputDebounceTimer = null;
  scriptInput.addEventListener('input', () => {
    prefs.lastScript = scriptInput.value;
    StudioDB.savePrefs(prefs);

    // Atualização leve imediata da contagem de palavras e lotes
    const raw = scriptInput.value || '';
    const words = raw.trim().split(/\s+/).filter(Boolean).length;
    statWords.textContent = `${words} ${words === 1 ? 'palavra' : 'palavras'}`;
    updateBatchIndicator();

    // Debounce de 400ms: só reconstrói cena e canvas quando o usuário faz uma pausa na digitação
    clearTimeout(scriptInputDebounceTimer);
    scriptInputDebounceTimer = setTimeout(() => {
      updateScriptStats(false);
    }, 400);
  });

  sampleScriptBtn.addEventListener('click', () => {
    scriptInput.value =
      'Você sabia que a maioria das pessoas perde tempo editando vídeo por horas? ' +
      'Com um fluxo automatizado, você só cola o roteiro e aperta um botão. ' +
      'O fundo se move sozinho, sua logo já entra na posição certa e as legendas prendem a atenção do começo ao fim. ' +
      'Salve esse vídeo e teste hoje mesmo!';
    prefs.lastScript = scriptInput.value;
    StudioDB.savePrefs(prefs);
    updateScriptStats(true);
    showToast('Roteiro de exemplo colado!');
  });

  clearScriptBtn.addEventListener('click', () => {
    scriptInput.value = '';
    prefs.lastScript = '';
    StudioDB.savePrefs(prefs);
    updateScriptStats(true);
  });

  buildVideoBtn.addEventListener('click', () => buildVideo(true));

  presetsAllBtn.addEventListener('click', async () => {
    if (!window.StudioPresetBGs) return;
    prefs.enabledPresetBgs = window.StudioPresetBGs.getAll().map((p) => p.id);
    StudioDB.savePrefs(prefs);
    renderPresetBackgrounds();
    await reloadVisualAssets();
    showToast('Todos os 8 vídeos animados ativados!');
  });

  presetsNoneBtn.addEventListener('click', async () => {
    prefs.enabledPresetBgs = [];
    StudioDB.savePrefs(prefs);
    renderPresetBackgrounds();
    await reloadVisualAssets();
    showToast('Fundos prontos desmarcados (usando apenas seus envios).');
  });

  rerollBgBtn.addEventListener('click', async () => {
    if (backgrounds.length + getEnabledPresetCount() === 0) {
      showToast('Ative algum vídeo pronto ou suba um fundo na aba Fundos!');
      return;
    }
    await reloadVisualAssets();
    showToast('Novo(s) fundo(s) sorteado(s)!');
  });

  // Controles do Player Preview
  playPauseBtn.addEventListener('click', () => {
    if (!currentTrack) return;
    if (isPlaying) stopPreview();
    else startPreview(currentTrack.mode === 'audio-buffer' ? previewTime : 0);
  });

  restartPreviewBtn.addEventListener('click', () => {
    if (!currentTrack) return;
    previewTime = 0;
    previewForcedWordIdx = null;
    startPreview(0);
  });

  previewSeekRange.addEventListener('input', () => {
    if (!currentTrack) return;
    const ratio = Number(previewSeekRange.value) / 1000;
    previewTime = ratio * currentTrack.totalDuration;
    previewForcedWordIdx = null;
    updatePreviewTimeUI(previewTime, currentTrack.totalDuration);
    if (isPlaying && currentTrack.mode === 'audio-buffer') {
      startPreview(previewTime);
    } else if (!isPlaying) {
      stopLive3DIdleLoop();
      drawStaticPreview();
    }
  });

  // Exportação & Modal WebSpeech
  exportVideoBtn.addEventListener('click', () => {
    if (!currentTrack) return;
    if (currentTrack.mode === 'webspeech') {
      webSpeechModal.classList.add('open');
    } else {
      runExport(false);
    }
  });

  modalExportTabAudioBtn.addEventListener('click', () => {
    webSpeechModal.classList.remove('open');
    runExport(true);
  });

  modalExportSilentBtn.addEventListener('click', () => {
    webSpeechModal.classList.remove('open');
    runExport(false);
  });

  modalCloseBtn.addEventListener('click', () => webSpeechModal.classList.remove('open'));
  webSpeechModal.addEventListener('click', (e) => {
    if (e.target === webSpeechModal) webSpeechModal.classList.remove('open');
  });

  cancelExportBtn.addEventListener('click', () => {
    if (exportAbortCtrl) exportAbortCtrl.abort();
  });

  redownloadBtn.addEventListener('click', () => {
    if (lastExportUrl && lastExportFilename) {
      triggerDownload(lastExportUrl, lastExportFilename);
    }
  });

  // ==================== ONLINE LINK PILL ====================
  const copyOnlineLinkBtn = $('copy-online-link-btn');
  let publicOnlineUrl = '';

  async function checkPublicUrl() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    const isLocalHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!isLocalHost && location.origin.startsWith('https://')) {
      publicOnlineUrl = location.origin;
      if (copyOnlineLinkBtn) copyOnlineLinkBtn.style.display = 'inline-flex';
      return;
    }
    try {
      const res = await fetch('/api/public-url', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const url = (data.url || '').trim();
      if (url && copyOnlineLinkBtn) {
        publicOnlineUrl = url;
        copyOnlineLinkBtn.style.display = 'inline-flex';
      }
    } catch {}
  }

  if (copyOnlineLinkBtn) {
    copyOnlineLinkBtn.addEventListener('click', () => {
      if (!publicOnlineUrl) return;
      navigator.clipboard.writeText(publicOnlineUrl).then(() => {
        showToast('Link online copiado: ' + publicOnlineUrl);
      }).catch(() => {
        prompt('Copie seu link online:', publicOnlineUrl);
      });
    });
  }

  // ==================== INIT ====================
  async function init() {
    applyPrefsToUI();
    populateWebVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = populateWebVoices;
    }

    try {
      backgrounds = await StudioDB.getAllBackgrounds();
      logoRecord = await StudioDB.getLogo();
      customMusicRecord = await StudioDB.getCustomMusic();
    } catch (err) {
      console.error('Erro ao abrir IndexedDB:', err);
      showToast('Aviso: armazenamento local indisponível neste modo.');
    }

    // Pré-carrega automaticamente a logo oficial do canal Sedector se não houver logo salva
    if (!logoRecord && !prefs.logoUserRemoved) {
      await loadDefaultChannelLogo(false);
    }

    renderPresetBackgrounds();
    renderBackgroundGallery();
    renderLogoPreview();
    renderCustomMusicUI();
    await reloadVisualAssets();
    drawStaticPreview();
    checkPublicUrl();
    setInterval(checkPublicUrl, 10000);
  }

  init();
})();
