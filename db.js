/**
 * TikTok Auto-Video Studio — IndexedDB Storage Module
 * Persiste imagens/vídeos de fundo e a logo (PNG) localmente no navegador.
 */
(function () {
  const DB_NAME = 'TikTokAutoVideoStudioDB';
  const DB_VERSION = 1;
  const STORE_BG = 'backgrounds';
  const STORE_ASSETS = 'assets';
  const PREFS_KEY = 'tiktok_auto_video_studio_prefs_v1';

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_BG)) {
          const bgStore = db.createObjectStore(STORE_BG, { keyPath: 'id' });
          bgStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          db.createObjectStore(STORE_ASSETS, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function txStore(storeName, mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      try {
        result = fn(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(result && 'result' in result ? result.result : result);
      tx.onerror = () => reject(tx.error || (result && result.error));
    });
  }

  function createImageThumbnail(blob, maxDim = 260) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve({ thumb: c.toDataURL('image/jpeg', 0.78), width: img.width, height: img.height });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve({ thumb: '', width: 1080, height: 1920 });
      };
      img.src = url;
    });
  }

  function createVideoThumbnail(blob, maxDim = 260) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let settled = false;
      const done = (payload) => {
        if (settled) return;
        settled = true;
        URL.revokeObjectURL(url);
        resolve(payload);
      };

      video.onloadedmetadata = () => {
        try {
          video.currentTime = Math.min(0.35, (video.duration || 1) * 0.2);
        } catch {
          video.currentTime = 0;
        }
      };

      video.onseeked = () => {
        try {
          const vw = video.videoWidth || 720;
          const vh = video.videoHeight || 1280;
          const scale = Math.min(maxDim / vw, maxDim / vh, 1);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(vw * scale));
          c.height = Math.max(1, Math.round(vh * scale));
          c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
          done({
            thumb: c.toDataURL('image/jpeg', 0.75),
            width: vw,
            height: vh,
            duration: video.duration || 0
          });
        } catch {
          done({ thumb: '', width: 720, height: 1280, duration: video.duration || 0 });
        }
      };

      video.onerror = () => done({ thumb: '', width: 720, height: 1280, duration: 0 });
      setTimeout(() => done({ thumb: '', width: 720, height: 1280, duration: 0 }), 5000);
      video.src = url;
    });
  }

  async function addBackgroundFile(file) {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      throw new Error(`Formato não suportado: ${file.name}`);
    }

    const meta = isVideo
      ? await createVideoThumbnail(file)
      : await createImageThumbnail(file);

    const record = {
      id: 'bg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      name: file.name,
      type: isVideo ? 'video' : 'image',
      mimeType: file.type,
      size: file.size,
      blob: file,
      thumb: meta.thumb,
      width: meta.width,
      height: meta.height,
      duration: meta.duration || 0,
      createdAt: Date.now()
    };

    await txStore(STORE_BG, 'readwrite', (store) => store.put(record));
    return record;
  }

  async function getAllBackgrounds() {
    const list = await txStore(STORE_BG, 'readonly', (store) => store.getAll());
    return (list || []).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  async function deleteBackground(id) {
    await txStore(STORE_BG, 'readwrite', (store) => store.delete(id));
  }

  async function clearBackgrounds() {
    await txStore(STORE_BG, 'readwrite', (store) => store.clear());
  }

  async function saveLogoFile(file) {
    if (!file.type.startsWith('image/')) {
      throw new Error('Selecione uma imagem PNG, WebP ou JPG para a logo.');
    }
    const meta = await createImageThumbnail(file, 320);
    const record = {
      key: 'logo',
      name: file.name,
      mimeType: file.type,
      blob: file,
      thumb: meta.thumb,
      width: meta.width,
      height: meta.height,
      updatedAt: Date.now()
    };
    await txStore(STORE_ASSETS, 'readwrite', (store) => store.put(record));
    return record;
  }

  async function getLogo() {
    return txStore(STORE_ASSETS, 'readonly', (store) => store.get('logo'));
  }

  async function deleteLogo() {
    await txStore(STORE_ASSETS, 'readwrite', (store) => store.delete('logo'));
  }

  async function saveCustomMusicFile(file) {
    if (!file || !file.type.startsWith('audio/')) {
      throw new Error('Selecione um arquivo de áudio (.mp3, .wav, .m4a, .ogg) para a música de fundo.');
    }
    const record = {
      key: 'bgm',
      name: file.name,
      mimeType: file.type,
      size: file.size,
      blob: file,
      updatedAt: Date.now()
    };
    await txStore(STORE_ASSETS, 'readwrite', (store) => store.put(record));
    return record;
  }

  async function getCustomMusic() {
    return txStore(STORE_ASSETS, 'readonly', (store) => store.get('bgm'));
  }

  async function deleteCustomMusic() {
    await txStore(STORE_ASSETS, 'readwrite', (store) => store.delete('bgm'));
  }

  // Gera 4 fundos verticais estéticos 1080x1920 para teste imediato
  async function generateSampleBackgrounds() {
    const presets = [
      {
        name: 'Fundo Neon Cyber.jpg',
        c1: '#090d1f', c2: '#1b1045', c3: '#071c2c',
        orbs: [['#00f2ea', 260, 420, 460], ['#ff0050', 840, 1460, 520], ['#7c3aed', 540, 960, 420]]
      },
      {
        name: 'Fundo Ouro Luxo.jpg',
        c1: '#120d08', c2: '#2c1d0b', c3: '#0b0907',
        orbs: [['#f59e0b', 780, 380, 480], ['#b45309', 260, 1380, 520], ['#fde68a', 520, 880, 260]]
      },
      {
        name: 'Fundo Oceano Profundo.jpg',
        c1: '#04111d', c2: '#0b2b44', c3: '#050b14',
        orbs: [['#06b6d4', 240, 500, 480], ['#3b82f6', 820, 1300, 500], ['#10b981', 500, 1650, 380]]
      },
      {
        name: 'Fundo Sunset Cinemático.jpg',
        c1: '#180a19', c2: '#3f1128', c3: '#0e0a16',
        orbs: [['#f43f5e', 760, 480, 480], ['#f97316', 250, 1320, 480], ['#a855f7', 520, 960, 380]]
      }
    ];

    const created = [];
    for (const p of presets) {
      const c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1920;
      const ctx = c.getContext('2d');

      const g = ctx.createLinearGradient(0, 0, 1080, 1920);
      g.addColorStop(0, p.c1);
      g.addColorStop(0.5, p.c2);
      g.addColorStop(1, p.c3);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1920);

      for (const [color, x, y, r] of p.orbs) {
        const rg = ctx.createRadialGradient(x, y, 20, x, y, r);
        rg.addColorStop(0, color + 'bb');
        rg.addColorStop(0.55, color + '33');
        rg.addColorStop(1, color + '00');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, 1080, 1920);
      }

      // Sutil grade / partículas para destacar o movimento Ken Burns
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 1920; y += 96) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(1080, y);
        ctx.stroke();
      }
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = `rgba(255,255,255,${(0.08 + Math.random() * 0.25).toFixed(2)})`;
        const px = Math.random() * 1080;
        const py = Math.random() * 1920;
        const pr = 1.5 + Math.random() * 4.5;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }

      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
      const file = new File([blob], p.name, { type: 'image/jpeg' });
      const rec = await addBackgroundFile(file);
      created.push(rec);
    }
    return created;
  }

  const DEFAULT_PREFS = {
    // Fundo (Jogos 3D / Fantasia RPG / Ação HD + Modo Mundo 3D + Modo Cenas por IA)
    enable3DMode: false,      // true = Cenário 3D Inteligente com Bonequinhos (Three.js, estilo @poderirvem)
    enableAIScenes: false,    // true = Cenas Cinematográficas Geradas por IA (100% Grátis)
    aiSceneStyle: 'pixar-dark',
    aiScenePace: 'fast',      // 'fast' (4-5s viral, 12-14 cenas) | 'normal' (8s, 7-8 cenas)
    aiGeminiKey: '',
    aiHfKey: '',
    enabledPresetBgs: [
      'game-dragon-1',
      'game-dragon-2',
      'game-cyber-city',
      'game-cyber-world',
      'game-red-realm',
      'game-galaxy-city',
      'game-rollercoaster',
      'game-parkour'
    ],
    bgMode: 'cycle-random', // 'single-random' | 'cycle-random'
    bgSwitchInterval: 4,    // segundos por cena (padrão 4s)
    kenBurnsStrength: 0.08, // leve movimento suave sobre o vídeo real
    overlayOpacity: 0.28,   // contraste limpo deixando o vídeo satisfatório bem vivo

    // Logo
    logoPosition: 'top-center', // top-left, top-center, top-right, bottom-left, bottom-center, bottom-right
    logoSize: 22,               // % da largura (1080px)
    logoOpacity: 95,            // 10 a 100
    logoUserRemoved: false,

    // Voz / TTS
    ttsProvider: 'neural-free', // neural-free | webspeech | elevenlabs | openai | google | audio-file
    neuralVoice: 'auto',        // 'auto' detecta mulher->Francisca / homem->Antonio automaticamente
    neuralPitch: 0,
    speechSpeed: 1.25,
    webSpeechVoiceURI: '',
    elevenApiKey: '',
    elevenVoiceId: 'pNInz6obpgDQGcFmaJgB', // Adam (multilingual)
    elevenModelId: 'eleven_multilingual_v2',
    openaiApiKey: '',
    openaiVoice: 'onyx',
    openaiModel: 'tts-1',
    googleApiKey: '',
    googleVoice: 'pt-BR-Neural2-B',

    // Legendas
    wordsPerChunk: 3,
    subtitleSize: 82,
    subtitleHighlight: '#facc15',
    subtitlePositionY: 52, // % altura
    subtitleUppercase: true,
    subtitleOutline: 14,
    showSafeZones: false,

    // Música de Fundo (Trilha Suave) + Efeitos Sonoros Automáticos (SFX)
    musicTrack: 'aesthetic-snowfall', // none | aesthetic-snowfall | piano-emocional | lofi-suave | suspense-dark | motivacional | custom
    musicVolume: 18,                  // 0 a 50 (%)
    enableSFX: true,                  // SFX sincronizados com palavras do roteiro (batidas, celular, susto, trovão, rangido)
    sfxVolume: 68,                    // 0 a 100 (%)

    // Partes (Parte 1, 2 ou 3)
    partMode: 'single',         // 'single' | 'split-2' | 'split-3' | 'manual'
    manualPartNumber: 1,        // 1 | 2 | 3
    showPartBadge: true,
    autoCliffhanger: false,

    // Último roteiro digitado
    lastScript: ''
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const merged = { ...DEFAULT_PREFS, ...JSON.parse(raw) };
      // Se estiver online (Vercel) e ainda estava na voz antiga do navegador, promove para Voz Neural Realista
      if (
        location.protocol === 'https:' &&
        !localStorage.getItem('tiktok_studio_neural_migrated_v1') &&
        merged.ttsProvider === 'webspeech'
      ) {
        merged.ttsProvider = 'neural-free';
        localStorage.setItem('tiktok_studio_neural_migrated_v1', '1');
        savePrefs(merged);
      }
      // Migra fundos para os novos vídeos de Jogos 3D / Fantasia / Ação + velocidade 1.25x
      if (!localStorage.getItem('tiktok_studio_gaming_v3')) {
        merged.enabledPresetBgs = [...DEFAULT_PREFS.enabledPresetBgs];
        merged.speechSpeed = 1.25;
        merged.overlayOpacity = 0.28;
        merged.kenBurnsStrength = 0.08;
        localStorage.setItem('tiktok_studio_gaming_v3', '1');
        savePrefs(merged);
      }
      // Ativa seleção automática de voz (mulher->feminina / homem->masculina)
      if (!localStorage.getItem('tiktok_studio_autovoice_v4')) {
        merged.neuralVoice = 'auto';
        localStorage.setItem('tiktok_studio_autovoice_v4', '1');
        savePrefs(merged);
      }
      return merged;
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }

  window.StudioDB = {
    DEFAULT_PREFS,
    loadPrefs,
    savePrefs,
    addBackgroundFile,
    getAllBackgrounds,
    deleteBackground,
    clearBackgrounds,
    saveLogoFile,
    getLogo,
    deleteLogo,
    saveCustomMusicFile,
    getCustomMusic,
    deleteCustomMusic,
    generateSampleBackgrounds
  };
})();
