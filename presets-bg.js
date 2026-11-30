/**
 * TikTok Auto-Video Studio — Vídeos Prontos em HD (Jogos 3D / Fantasia RPG / Ação + Satisfatórios)
 * Todos carregados diretamente em HD com CORS liberado (zero taint no Canvas).
 */
(function () {
  const PRESETS = [
    // === CENÁRIOS DOCUMENTÁRIO HIPER-REALISTAS 4K (ALTA RETENÇÃO) ===
    {
      id: 'real-chamber',
      name: 'Câmara de Silêncio Microsoft (-20.6dB)',
      tag: 'Realista 4K / Mistério',
      defaultOn: true,
      videoUrl: 'backgrounds/real_anechoic_chamber.mp4',
      thumbUrl: 'backgrounds/real_anechoic_chamber.jpg'
    },
    {
      id: 'real-brine-pool',
      name: 'Lago Submarino Abissal (1.000m)',
      tag: 'Realista 4K / Oceano',
      defaultOn: true,
      videoUrl: 'backgrounds/real_brine_pool_underwater.mp4',
      thumbUrl: 'backgrounds/real_brine_pool_underwater.jpg'
    },
    {
      id: 'real-blackhole',
      name: 'Buraco Negro Supermassivo (Interestelar)',
      tag: 'Realista 4K / Espaço',
      defaultOn: true,
      videoUrl: 'backgrounds/real_blackhole.jpg',
      thumbUrl: 'backgrounds/real_blackhole.jpg'
    },
    {
      id: 'real-mariana-trench',
      name: 'Fossa das Marianas (11.000m Profundidade)',
      tag: 'Realista 4K / Abismo',
      defaultOn: true,
      videoUrl: 'backgrounds/real_mariana_trench.jpg',
      thumbUrl: 'backgrounds/real_mariana_trench.jpg'
    },
    // === JOGOS 3D / FANTASIA RPG (ESTILO PERFECT WORLD) / AÇÃO ===
    {
      id: 'game-dragon-1',
      name: 'Dragão 3D Sobre Nuvens',
      tag: 'Fantasia RPG HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/45223/45223-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/45223/45223-thumb-360-0.jpg'
    },
    {
      id: 'game-dragon-2',
      name: 'Voo de Dragão Épico',
      tag: 'MMORPG / Fantasia',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/45224/45224-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/45224/45224-thumb-360-0.jpg'
    },
    {
      id: 'game-cyber-city',
      name: 'Explorando Cidade 3D',
      tag: 'Gameplay 3D HD',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/12772/12772-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/12772/12772-thumb-360-0.jpg'
    },
    {
      id: 'game-cyber-world',
      name: 'Mundo Aberto Futurista',
      tag: 'Jogo 3D HD',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/12778/12778-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/12778/12778-thumb-360-0.jpg'
    },
    {
      id: 'game-red-realm',
      name: 'Reino Flutuante 3D',
      tag: 'Mundo Virtual HD',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/14192/14192-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/14192/14192-thumb-360-0.jpg'
    },
    {
      id: 'game-galaxy-city',
      name: 'Cidade Virtual & Galáxia',
      tag: 'RPG / Sci-Fi HD',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/19213/19213-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/19213/19213-thumb-360-0.jpg'
    },
    {
      id: 'game-rollercoaster',
      name: 'Montanha-Russa POV',
      tag: 'Ação / Retenção',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/45180/45180-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/45180/45180-thumb-360-0.jpg'
    },
    {
      id: 'game-parkour',
      name: 'Parkour Urbano Real',
      tag: 'Ação / Parkour HD',
      defaultOn: true,
      videoUrl: 'https://assets.mixkit.co/videos/21755/21755-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/21755/21755-thumb-360-0.jpg'
    },
    {
      id: 'game-digital-space',
      name: 'Mundos Digitais 3D',
      tag: 'Cyber / Game HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/17995/17995-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/17995/17995-thumb-360-0.jpg'
    },
    {
      id: 'game-neon-arena',
      name: 'Arena Neon Loop 3D',
      tag: 'Arcade / Game HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/30284/30284-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/30284/30284-thumb-360-0.jpg'
    },
    // === SATISFATÓRIOS HD ===
    {
      id: 'sat-ink-swirl',
      name: 'Tinta Colorida na Água',
      tag: 'Satisfatório HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/47176/47176-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/47176/47176-thumb-360-0.jpg'
    },
    {
      id: 'sat-thick-fluid',
      name: 'Tinta em Líquido Grosso',
      tag: 'Slime / Fluido HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/44821/44821-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/44821/44821-thumb-360-0.jpg'
    },
    {
      id: 'sat-paint-mix',
      name: 'Misturando Tinta na Paleta',
      tag: 'ASMR Visual HD',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/41611/41611-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/41611/41611-thumb-360-0.jpg'
    },
    {
      id: 'sat-fractal-3d',
      name: 'Espaço Fractal 3D Real',
      tag: 'Fatos & Mistérios',
      defaultOn: false,
      videoUrl: 'https://assets.mixkit.co/videos/30628/30628-720.mp4',
      thumbUrl: 'https://assets.mixkit.co/videos/30628/30628-thumb-360-0.jpg'
    }
  ];

  function getAll() {
    return PRESETS;
  }

  function getDefaultIds() {
    return PRESETS.filter((p) => p.defaultOn).map((p) => p.id);
  }

  function getEnabled(enabledIds) {
    const allIds = new Set(PRESETS.map((p) => p.id));
    const list = Array.isArray(enabledIds) ? enabledIds.filter((id) => allIds.has(id)) : [];
    const activeSet = new Set(list.length > 0 ? list : (Array.isArray(enabledIds) && enabledIds.length === 0 ? [] : getDefaultIds()));
    return PRESETS.filter((p) => activeSet.has(p.id));
  }

  function getThumbnail(preset) {
    return preset.thumbUrl || '';
  }

  window.StudioPresetBGs = {
    getAll,
    getDefaultIds,
    getEnabled,
    getThumbnail
  };
})();
