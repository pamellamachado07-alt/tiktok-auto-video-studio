/**
 * TikTok Auto-Video Studio — Motor 3D HD em Tempo Real (Estilo @poderirvem Pro)
 * Renderiza cenários 3D PBR de alta definição (Cidade Dia/Noite/Terror, Viaduto, Quarto com Armário),
 * céu dinâmico com nuvens/estrelas, iluminação volumétrica e bonequinhos 3D detalhados com
 * piscar automático, roupas texturizadas e expressões sincronizadas em tempo real com o roteiro.
 */
(function () {
  const WIDTH = 1080;
  const HEIGHT = 1920;

  let initialized = false;
  let renderer = null;
  let scene = null;
  let camera = null;

  // Iluminação e Céu
  let sunLight = null;
  let hemiLight = null;
  let rimLight = null;
  let redHorrorLight = null;
  let skyDomeMat = null;
  let skyTextures = {};
  let cloudGroup = null;
  let starField = null;
  let moonGroup = null;

  // Atores e objetos animados
  let hero = null;
  let entity = null;
  let interiorHero = null;
  let interiorEntity = null;
  let closetRightDoor = null;
  let closetEyesGroup = null;
  let phoneScreenMat = null;
  let bedsideLampLight = null;
  let bedsideBulbMat = null;
  let roomMainLight = null;
  let outsideWindowLight = null;
  let townsfolk = [];
  let cars = [];
  let streetLampLights = [];
  let streetLampBulbs = [];
  let streetLampCones = [];
  let houseWindowMats = [];
  let giantWallGroup = null;

  // Cache de texturas
  const faceTextureCache = new Map();
  let textures = {};

  function configureSRGB(tex, repeatX = 1, repeatY = 1) {
    tex.encoding = THREE.sRGBEncoding;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // ==================== GERADORES DE TEXTURAS PBR HD ====================
  function createSkyTexture(topHex, midHex, botHex) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, topHex);
    g.addColorStop(0.45, midHex);
    g.addColorStop(0.62, botHex);
    g.addColorStop(1.0, botHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 512);
    return configureSRGB(new THREE.CanvasTexture(c));
  }

  function createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#47b85e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      ctx.fillStyle = i % 3 === 0 ? '#57c96e' : i % 3 === 1 ? '#3ca352' : '#65d67a';
      ctx.fillRect(x, y, 4 + (i % 5), 10 + (i % 8));
    }
    return configureSRGB(new THREE.CanvasTexture(c), 18, 18);
  }

  function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#242b38';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const x = (i * 97) % 512;
      const y = (i * 193) % 512;
      const v = 32 + (i % 24);
      ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Faixas brancas laterais nítidas
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.fillRect(16, 0, 12, 512);
    ctx.fillRect(484, 0, 12, 512);
    return configureSRGB(new THREE.CanvasTexture(c), 1, 14);
  }

  function createSidewalkTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4dce6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#9aa7b8';
    ctx.lineWidth = 4;
    for (let x = 0; x <= 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    }
    for (let i = 0; i < 800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.06)';
      ctx.fillRect((i * 53) % 256, (i * 111) % 256, 3, 3);
    }
    return configureSRGB(new THREE.CanvasTexture(c), 1, 32);
  }

  function createSidingTexture(baseHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y, 256, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(0, y + 3, 256, 2);
    }
    return configureSRGB(new THREE.CanvasTexture(c), 2, 2);
  }

  function createWoodFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(0, 0, 512, 512);
    const tones = ['#73472a', '#5e3920', '#7c4d2e', '#643d22'];
    for (let y = 0; y < 512; y += 42) {
      ctx.fillStyle = tones[(y / 42) % tones.length];
      ctx.fillRect(0, y, 512, 40);
      ctx.fillStyle = 'rgba(20,10,4,0.35)';
      ctx.fillRect(0, y + 40, 512, 2);
      const splitX = ((y * 37) % 340) + 60;
      ctx.fillRect(splitX, y, 2, 42);
    }
    return configureSRGB(new THREE.CanvasTexture(c), 3, 3);
  }

  function createWallpaperTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#273549';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 14, 256);
    }
    return configureSRGB(new THREE.CanvasTexture(c), 4, 2);
  }

  function createJacketTexture(primaryHex, accentHex = '#ffffff') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, primaryHex);
    g.addColorStop(1, '#111827');
    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, 256, 256);

    // Sombra suave de tecido
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, 215, 256, 41);

    // Gola / decote da jaqueta
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(86, 0);
    ctx.lineTo(170, 0);
    ctx.lineTo(128, 42);
    ctx.closePath();
    ctx.fill();

    // Zíper central detalhado
    ctx.fillStyle = 'rgba(15,23,42,0.45)';
    ctx.fillRect(123, 38, 10, 218);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(126, 38, 4, 218);

    // Cordões do moletom
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(106, 24); ctx.lineTo(104, 88);
    ctx.moveTo(150, 24); ctx.lineTo(152, 88);
    ctx.stroke();

    // Bolso canguru frontal
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(42, 146, 172, 62, 12) : ctx.rect(42, 146, 172, 62);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();

    return configureSRGB(new THREE.CanvasTexture(c));
  }

  function createPhoneScreenTexture(alertMode = true) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 256, 512);
    // Hora 00:07
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('00:07', 128, 118);

    if (alertMode) {
      // Balão de notificação estilo mensagem urgente
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(18, 185, 220, 145);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.strokeRect(18, 185, 220, 145);

      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.fillText('MÃE • AGORA', 128, 224);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('NÃO ABRE A', 128, 266);
      ctx.fillText('JANELA!!', 128, 300);
    }
    return configureSRGB(new THREE.CanvasTexture(c));
  }

  function createSignTexture(text) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, 1024, 320);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 18;
    ctx.strokeRect(18, 18, 988, 284);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 124px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 512, 166);
    return configureSRGB(new THREE.CanvasTexture(c));
  }

  // ==================== ROSTOS 2D HD (512x512) COM PISCAR & EXPRESSÕES ====================
  function createFaceTexture(mood = 'neutral', skinHex = '#f7c9a6', blink = false) {
    const key = `${mood}_${skinHex}_${blink ? 'b' : 'o'}`;
    if (faceTextureCache.has(key)) return faceTextureCache.get(key);

    const S = 512;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');

    if (mood === 'horror') {
      // Rosto macabro pálido hiper-detalhado (estilo animação viral de terror)
      const bg = ctx.createRadialGradient(256, 230, 30, 256, 256, 300);
      bg.addColorStop(0, '#eef2f7');
      bg.addColorStop(0.7, '#cfd6e2');
      bg.addColorStop(1, '#8c94a6');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, S, S);

      // Rachaduras sutis e manchas de sombra ao redor dos olhos
      ctx.fillStyle = 'rgba(10, 8, 18, 0.55)';
      ctx.beginPath();
      ctx.ellipse(162, 232, 62, 84, -0.1, 0, Math.PI * 2);
      ctx.ellipse(350, 232, 62, 84, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Estrias negras escorrendo
      ctx.fillStyle = 'rgba(8, 6, 14, 0.78)';
      ctx.beginPath();
      ctx.ellipse(162, 290, 24, 90, 0.06, 0, Math.PI * 2);
      ctx.ellipse(350, 290, 24, 90, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Órbitas negras fundas
      ctx.fillStyle = '#040407';
      ctx.beginPath();
      ctx.ellipse(162, 218, 52, 64, -0.08, 0, Math.PI * 2);
      ctx.ellipse(350, 218, 52, 64, 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Pupilas brilhantes minúsculas encarando direto na câmera
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(162, 214, 9, 0, Math.PI * 2);
      ctx.arc(350, 214, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Sorriso impossível largo de orelha a orelha com dentes sutis
      ctx.fillStyle = '#050408';
      ctx.beginPath();
      ctx.moveTo(92, 342);
      ctx.quadraticCurveTo(256, 466, 420, 342);
      ctx.quadraticCurveTo(256, 386, 92, 342);
      ctx.fill();

      ctx.strokeStyle = 'rgba(220, 226, 236, 0.65)';
      ctx.lineWidth = 4;
      for (let tx = 132; tx <= 380; tx += 28) {
        ctx.beginPath();
        ctx.moveTo(tx, 362);
        ctx.lineTo(tx, 404);
        ctx.stroke();
      }
    } else {
      // Base de pele com iluminação facial suave (volume 3D!)
      const skinGrad = ctx.createRadialGradient(256, 220, 40, 256, 260, 310);
      skinGrad.addColorStop(0, skinHex);
      skinGrad.addColorStop(0.82, skinHex);
      skinGrad.addColorStop(1, '#d69d76');
      ctx.fillStyle = skinGrad;
      ctx.fillRect(0, 0, S, S);

      // Bochechas rosadas suaves
      if (mood === 'happy' || mood === 'neutral') {
        const blushL = ctx.createRadialGradient(112, 306, 6, 112, 306, 46);
        blushL.addColorStop(0, 'rgba(244, 114, 134, 0.52)');
        blushL.addColorStop(1, 'rgba(244, 114, 134, 0)');
        ctx.fillStyle = blushL;
        ctx.beginPath(); ctx.arc(112, 306, 46, 0, Math.PI * 2); ctx.fill();

        const blushR = ctx.createRadialGradient(400, 306, 6, 400, 306, 46);
        blushR.addColorStop(0, 'rgba(244, 114, 134, 0.52)');
        blushR.addColorStop(1, 'rgba(244, 114, 134, 0)');
        ctx.fillStyle = blushR;
        ctx.beginPath(); ctx.arc(400, 306, 46, 0, Math.PI * 2); ctx.fill();
      }

      // Narizinho cartoon suave
      ctx.fillStyle = 'rgba(148, 86, 52, 0.28)';
      ctx.beginPath();
      ctx.ellipse(256, 286, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#18181b';
      ctx.fillStyle = '#18181b';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawStylizedEye = (cx, cy, radius, pupilScale = 1, scared = false) => {
        if (blink && !scared) {
          ctx.strokeStyle = '#18181b';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.arc(cx, cy + 8, radius * 0.72, 1.15 * Math.PI, 1.85 * Math.PI);
          ctx.stroke();
          return;
        }
        // Sclera branca nítida
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius, radius * (scared ? 1.18 : 1.08), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = scared ? 10 : 8;
        ctx.stroke();

        // Íris colorida expressiva
        const irisR = radius * (scared ? 0.34 : 0.62) * pupilScale;
        ctx.fillStyle = scared ? '#0f172a' : '#2b1b12';
        ctx.beginPath();
        ctx.arc(cx, cy + (scared ? 0 : 2), irisR, 0, Math.PI * 2);
        ctx.fill();

        // Pupila
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(cx, cy + (scared ? 0 : 2), irisR * 0.62, 0, Math.PI * 2);
        ctx.fill();

        // Brilho duplo estilo animação Pixar/Roblox HD
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - irisR * 0.34, cy - irisR * 0.34, Math.max(4, irisR * 0.32), 0, Math.PI * 2);
        ctx.fill();
        if (!scared) {
          ctx.beginPath();
          ctx.arc(cx + irisR * 0.3, cy + irisR * 0.32, Math.max(2.5, irisR * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
      };

      if (mood === 'happy') {
        drawStylizedEye(168, 224, 40, 1.05, false);
        drawStylizedEye(344, 224, 40, 1.05, false);
        // Sobrancelhas leves
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(126, 162); ctx.quadraticCurveTo(168, 146, 208, 164);
        ctx.moveTo(304, 164); ctx.quadraticCurveTo(344, 146, 386, 162);
        ctx.stroke();
        // Sorriso aberto com língua
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.arc(256, 326, 62, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(206, 336, 100, 16);
      } else if (mood === 'worried') {
        drawStylizedEye(168, 232, 38, 0.9, false);
        drawStylizedEye(344, 232, 38, 0.9, false);
        // Sobrancelhas inclinadas de tensão
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(118, 180); ctx.lineTo(208, 152);
        ctx.moveTo(394, 180); ctx.lineTo(304, 152);
        ctx.stroke();
        // Boca apreensiva
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(194, 362);
        ctx.quadraticCurveTo(226, 340, 256, 358);
        ctx.quadraticCurveTo(286, 376, 318, 354);
        ctx.stroke();
      } else if (mood === 'scared' || mood === 'shocked') {
        drawStylizedEye(168, 226, 52, 0.85, true);
        drawStylizedEye(344, 226, 52, 0.85, true);
        // Sobrancelhas altas de pavor
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(110, 152); ctx.quadraticCurveTo(166, 114, 214, 154);
        ctx.moveTo(298, 154); ctx.quadraticCurveTo(346, 114, 402, 152);
        ctx.stroke();
        // Sombra azulada de susto na testa
        const fearG = ctx.createLinearGradient(0, 0, 0, 140);
        fearG.addColorStop(0, 'rgba(30, 58, 138, 0.35)');
        fearG.addColorStop(1, 'rgba(30, 58, 138, 0)');
        ctx.fillStyle = fearG;
        ctx.fillRect(0, 0, S, 140);
        // Gota de suor brilhante
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(432, 140);
        ctx.quadraticCurveTo(462, 198, 432, 216);
        ctx.quadraticCurveTo(402, 198, 432, 140);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(426, 186, 6, 0, Math.PI * 2);
        ctx.fill();
        // Boca aberta gritando
        ctx.fillStyle = '#450a0a';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.ellipse(256, 366, mood === 'shocked' ? 48 : 38, mood === 'shocked' ? 60 : 48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        drawStylizedEye(168, 228, 38, 1.0, false);
        drawStylizedEye(344, 228, 38, 1.0, false);
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(128, 168); ctx.lineTo(206, 168);
        ctx.moveTo(306, 168); ctx.lineTo(384, 168);
        ctx.stroke();
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(202, 344);
        ctx.quadraticCurveTo(256, 368, 310, 344);
        ctx.stroke();
      }
    }

    const tex = configureSRGB(new THREE.CanvasTexture(c));
    faceTextureCache.set(key, tex);
    return tex;
  }

  // ==================== BONECO 3D DETALHADO (ESTILO ROBLOX/PIXAR PRO) ====================
  function createStylizedCharacter({
    shirtHex = '#2563eb',
    pantsColor = 0x1e293b,
    skinHex = '#f7c9a6',
    hairColor = 0x2b1810,
    shoeColor = 0x111827,
    hat = false,
    backpack = false,
    isHorror = false,
    scale = 1.0
  }) {
    const group = new THREE.Group();
    const skinColor = new THREE.Color(skinHex);

    const jacketTex = isHorror ? null : createJacketTexture(shirtHex);
    const matShirtFront = isHorror
      ? new THREE.MeshStandardMaterial({ color: 0x09090f, roughness: 0.92 })
      : new THREE.MeshStandardMaterial({ map: jacketTex, roughness: 0.65, metalness: 0.05 });
    const matShirtSide = new THREE.MeshStandardMaterial({
      color: isHorror ? 0x09090f : new THREE.Color(shirtHex),
      roughness: 0.72
    });
    const matPants = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.82 });
    const matShoe = new THREE.MeshStandardMaterial({ color: shoeColor, roughness: 0.55 });
    const matSole = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const matSkin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
    const matHair = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.68 });
    const matBelt = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 });
    const matBuckle = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 });

    const bodyW = isHorror ? 0.68 : 0.94;
    const bodyH = isHorror ? 1.56 : 1.08;
    const limbW = isHorror ? 0.2 : 0.34;
    const legH = isHorror ? 1.48 : 1.02;

    // Container interno para bounce natural ao andar/respirar
    const rig = new THREE.Group();
    group.add(rig);

    // Pernas com tênis detalhados (solado branco + bico)
    const makeLeg = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, legH, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(limbW, legH * 0.84, limbW), matPants);
      leg.position.y = -legH * 0.42;
      leg.castShadow = true;
      leg.receiveShadow = true;

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(limbW * 1.08, 0.19, limbW * 1.42), matShoe);
      shoe.position.set(0, -legH + 0.14, 0.06);
      shoe.castShadow = true;

      const sole = new THREE.Mesh(new THREE.BoxGeometry(limbW * 1.12, 0.07, limbW * 1.46), isHorror ? matShoe : matSole);
      sole.position.set(0, -legH + 0.035, 0.06);

      pivot.add(leg, shoe, sole);
      return pivot;
    };
    const leftLeg = makeLeg(-bodyW * 0.25);
    const rightLeg = makeLeg(bodyW * 0.25);
    rig.add(leftLeg, rightLeg);

    // Quadril + Cinto + Fivela metálica
    if (!isHorror) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.03, 0.14, 0.52), matBelt);
      belt.position.y = legH + 0.05;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.55), matBuckle);
      buckle.position.y = legH + 0.05;
      rig.add(belt, buckle);
    }

    // Tronco (com textura de jaqueta/moletom na frente!)
    const torsoMats = [matShirtSide, matShirtSide, matShirtSide, matShirtSide, matShirtFront, matShirtSide];
    const torso = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, 0.5), torsoMats);
    torso.position.y = legH + bodyH / 2;
    torso.castShadow = true;
    torso.receiveShadow = true;
    rig.add(torso);

    // Capuz dobrado / manto macabro nos ombros
    if (isHorror) {
      const mantle = new THREE.Mesh(
        new THREE.ConeGeometry(0.76, 0.65, 6),
        new THREE.MeshStandardMaterial({ color: 0x06060b, roughness: 0.95 })
      );
      mantle.position.set(0, legH + bodyH - 0.12, 0);
      mantle.castShadow = true;
      rig.add(mantle);
    } else {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.72, 0.22, 0.26), matShirtSide);
      hood.position.set(0, legH + bodyH - 0.06, -0.28);
      rig.add(hood);

      if (backpack) {
        const bpMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.28), bpMat);
        bp.position.set(0, legH + bodyH * 0.52, -0.37);
        bp.castShadow = true;
        const bpPocket = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.34, 0.1),
          new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
        );
        bpPocket.position.set(0, legH + bodyH * 0.36, -0.52);
        rig.add(bp, bpPocket);
      }
    }

    // Braços com punhos e mãos detalhadas
    const armLen = isHorror ? 1.52 : 0.96;
    const makeArm = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, legH + bodyH - 0.14, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(limbW, armLen * 0.74, limbW), matShirtSide);
      sleeve.position.y = -armLen * 0.37;
      sleeve.castShadow = true;

      const cuff = new THREE.Mesh(
        new THREE.BoxGeometry(limbW * 1.04, 0.09, limbW * 1.04),
        new THREE.MeshStandardMaterial({ color: isHorror ? 0x050508 : 0x0f172a, roughness: 0.7 })
      );
      cuff.position.y = -armLen * 0.74;

      const hand = new THREE.Mesh(new THREE.BoxGeometry(limbW * 0.9, armLen * 0.24, limbW * 0.9), matSkin);
      hand.position.y = -armLen * 0.88;
      hand.castShadow = true;

      pivot.add(sleeve, cuff, hand);
      return pivot;
    };
    const leftArm = makeArm(-(bodyW / 2 + limbW / 2 + 0.04));
    const rightArm = makeArm(bodyW / 2 + limbW / 2 + 0.04);
    rig.add(leftArm, rightArm);

    // Pescoço
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 10), matSkin);
    neck.position.y = legH + bodyH + 0.08;
    rig.add(neck);

    // Cabeça expressiva com orelhas + cabelo 3D em camadas (ou chapéu estilo @poderirvem!)
    const headPivot = new THREE.Group();
    const headSize = isHorror ? 0.9 : 0.92;
    headPivot.position.set(0, legH + bodyH + headSize / 2 + 0.14, 0);

    const faceMat = new THREE.MeshStandardMaterial({
      map: createFaceTexture(isHorror ? 'horror' : 'neutral', skinHex, false),
      roughness: isHorror ? 0.5 : 0.58,
      metalness: 0.02
    });
    const headMats = [matSkin, matSkin, matSkin, matSkin, faceMat, matSkin];
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(headSize, headSize, headSize), headMats);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headPivot.add(headMesh);

    if (!isHorror) {
      // Orelhas sutis
      const earGeo = new THREE.BoxGeometry(0.12, 0.24, 0.16);
      const earL = new THREE.Mesh(earGeo, matSkin);
      earL.position.set(-headSize / 2 - 0.04, -0.02, 0);
      const earR = new THREE.Mesh(earGeo, matSkin);
      earR.position.set(headSize / 2 + 0.04, -0.02, 0);
      headPivot.add(earL, earR);

      if (hat) {
        // Chapéu de palha icônico estilo @poderirvem com fita verde!
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.92, 0.94, 0.09, 20),
          new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.72 })
        );
        brim.position.y = headSize * 0.44;
        brim.castShadow = true;
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.56, 0.42, 20),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.7 })
        );
        crown.position.y = headSize * 0.67;
        crown.castShadow = true;
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.57, 0.57, 0.13, 20),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 })
        );
        band.position.y = headSize * 0.53;
        headPivot.add(brim, crown, band);
      } else {
        // Cabelo 3D volumoso em camadas (topo + franja estilosa + laterais + nuca)
        const hairTop = new THREE.Mesh(new THREE.BoxGeometry(headSize * 1.1, 0.28, headSize * 1.12), matHair);
        hairTop.position.set(0, headSize * 0.49, -0.02);
        hairTop.castShadow = true;

        const hairBack = new THREE.Mesh(new THREE.BoxGeometry(headSize * 1.08, headSize * 0.88, 0.22), matHair);
        hairBack.position.set(0, 0.04, -headSize * 0.48);

        const hairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, headSize * 0.56, headSize * 0.74), matHair);
        hairSideL.position.set(-headSize * 0.51, 0.18, -0.14);

        const hairSideR = new THREE.Mesh(new THREE.BoxGeometry(0.14, headSize * 0.56, headSize * 0.74), matHair);
        hairSideR.position.set(headSize * 0.51, 0.18, -0.14);

        // Franja diagonal moderna na testa
        const fringe1 = new THREE.Mesh(new THREE.BoxGeometry(headSize * 0.62, 0.22, 0.16), matHair);
        fringe1.position.set(-0.14, headSize * 0.37, headSize * 0.48);
        fringe1.rotation.z = 0.12;

        const fringe2 = new THREE.Mesh(new THREE.BoxGeometry(headSize * 0.44, 0.18, 0.16), matHair);
        fringe2.position.set(0.24, headSize * 0.39, headSize * 0.48);
        fringe2.rotation.z = -0.15;

        headPivot.add(hairTop, hairBack, hairSideL, hairSideR, fringe1, fringe2);
      }
    }

    rig.add(headPivot);
    group.scale.setScalar(scale);

    let currentMood = isHorror ? 'horror' : 'neutral';
    let currentBlink = false;

    return {
      group,
      rig,
      head: headPivot,
      torso,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      setMood(mood, blink = false) {
        const targetMood = isHorror ? 'horror' : mood;
        const targetBlink = isHorror ? false : !!blink;
        if (targetMood === currentMood && targetBlink === currentBlink) return;
        currentMood = targetMood;
        currentBlink = targetBlink;
        faceMat.map = createFaceTexture(targetMood, skinHex, targetBlink);
        faceMat.needsUpdate = true;
      }
    };
  }

  function animateCharacter(char, action, t, phaseOffset = 0) {
    if (!char) return;
    const p = t + phaseOffset;

    // Reset suave
    char.rig.position.y = 0;
    char.head.rotation.set(0, 0, 0);
    char.torso.rotation.set(0, 0, 0);

    if (action === 'walk') {
      const s = Math.sin(p * 6.8);
      const bounce = Math.abs(Math.sin(p * 6.8)) * 0.11;
      char.rig.position.y = bounce;
      char.leftLeg.rotation.x = s * 0.64;
      char.rightLeg.rotation.x = -s * 0.64;
      char.leftArm.rotation.x = -s * 0.56;
      char.rightArm.rotation.x = s * 0.56;
      char.leftArm.rotation.z = 0.1;
      char.rightArm.rotation.z = -0.1;
      char.torso.rotation.y = s * 0.08;
      char.head.rotation.y = Math.sin(p * 1.8) * 0.16;
    } else if (action === 'run') {
      const s = Math.sin(p * 13.0);
      char.rig.position.y = Math.abs(s) * 0.18;
      char.leftLeg.rotation.x = s * 0.98;
      char.rightLeg.rotation.x = -s * 0.98;
      char.leftArm.rotation.x = -s * 0.92;
      char.rightArm.rotation.x = s * 0.92;
      char.torso.rotation.x = 0.22;
      char.head.rotation.y = Math.sin(p * 4) * 0.22;
    } else if (action === 'wave') {
      char.rig.position.y = Math.sin(p * 3.2) * 0.03;
      char.leftLeg.rotation.x = 0;
      char.rightLeg.rotation.x = 0;
      char.leftArm.rotation.x = 0.08;
      char.leftArm.rotation.z = 0.14;
      char.rightArm.rotation.x = -2.65;
      char.rightArm.rotation.z = -0.3 + Math.sin(p * 9.0) * 0.36;
      char.head.rotation.z = Math.sin(p * 3.2) * 0.09;
    } else if (action === 'phone') {
      // Olhando para o celular na mão com tensão!
      char.rig.position.y = Math.sin(p * 2.6) * 0.02;
      char.leftLeg.rotation.x = 0;
      char.rightLeg.rotation.x = 0;
      char.leftArm.rotation.x = -0.95;
      char.leftArm.rotation.z = -0.25;
      char.rightArm.rotation.x = -1.05;
      char.rightArm.rotation.z = 0.25;
      char.head.rotation.x = 0.34;
      char.head.rotation.y = Math.sin(p * 1.5) * 0.08;
    } else if (action === 'tremble') {
      char.rig.position.y = Math.sin(p * 28) * 0.025;
      char.leftLeg.rotation.x = 0.08;
      char.rightLeg.rotation.x = -0.08;
      char.leftArm.rotation.x = -1.35 + Math.sin(p * 28) * 0.08;
      char.rightArm.rotation.x = -1.35 + Math.cos(p * 28) * 0.08;
      char.leftArm.rotation.z = 0.32;
      char.rightArm.rotation.z = -0.32;
      char.head.rotation.y = Math.sin(p * 19) * 0.09;
      char.head.rotation.z = Math.cos(p * 23) * 0.06;
    } else if (action === 'stare') {
      // Entidade macabra quase imóvel com inclinação arrepiante lenta da cabeça
      char.rig.position.y = Math.sin(p * 1.2) * 0.03;
      char.leftLeg.rotation.x = 0;
      char.rightLeg.rotation.x = 0;
      char.leftArm.rotation.x = 0.12;
      char.rightArm.rotation.x = 0.12;
      char.leftArm.rotation.z = 0.1;
      char.rightArm.rotation.z = -0.1;
      char.head.rotation.z = Math.sin(p * 0.85) * 0.26;
      char.head.rotation.x = -0.06;
    } else {
      // Respiração natural + olhando ao redor
      char.rig.position.y = Math.sin(p * 2.4) * 0.025;
      char.leftLeg.rotation.x = 0;
      char.rightLeg.rotation.x = 0;
      char.leftArm.rotation.x = Math.sin(p * 2.2) * 0.1;
      char.rightArm.rotation.x = -Math.sin(p * 2.2) * 0.1;
      char.leftArm.rotation.z = 0.1;
      char.rightArm.rotation.z = -0.1;
      char.head.rotation.y = Math.sin(p * 1.8) * 0.44;
    }
  }

  // ==================== CENÁRIOS DETALHADOS (CIDADE & QUARTO) ====================
  function createHouse(x, z, rotY, wallHex, roofColor) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const sidingMat = new THREE.MeshStandardMaterial({
      map: createSidingTexture(wallHex),
      roughness: 0.8
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

    // Base da casa + corpo com siding de madeira
    const foundation = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.45, 5.0),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    foundation.position.y = 0.22;
    g.add(foundation);

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.8, 4.8), sidingMat);
    body.position.y = 2.3;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Molduras brancas nos cantos (super detalhado estilo Roblox!)
    [[-2.68, 2.38], [2.68, 2.38], [-2.68, -2.38], [2.68, -2.38]].forEach(([cx, cz]) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.82, 0.18), trimMat);
      trim.position.set(cx, 2.3, cz);
      g.add(trim);
    });

    // Telhado inclinado com beiral + chaminé
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.5, 2.35, 4),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.78 })
    );
    roof.position.y = 5.35;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.5, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.88 })
    );
    chimney.position.set(1.3, 5.7, -0.8);
    chimney.castShadow = true;
    g.add(chimney);

    // Porta de madeira com maçaneta dourada + degrau de entrada
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.3, 0.18), trimMat);
    doorFrame.position.set(0, 1.5, 2.38);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 2.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
    );
    door.position.set(0, 1.48, 2.4);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
    );
    knob.position.set(0.38, 1.42, 2.54);
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.9), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 }));
    step.position.set(0, 0.13, 2.8);
    g.add(doorFrame, door, knob, step);

    // Janelas com moldura branca, divisórias e brilho quente à noite
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfde047,
      emissiveIntensity: 0.0,
      roughness: 0.2,
      metalness: 0.25
    });
    houseWindowMats.push(winMat);

    [-1.65, 1.65].forEach((wx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.26, 0.16), trimMat);
      frame.position.set(wx, 2.6, 2.38);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, 0.2), winMat);
      pane.position.set(wx, 2.6, 2.4);
      const barH = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.24), trimMat);
      barH.position.set(wx, 2.6, 2.41);
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 0.24), trimMat);
      barV.position.set(wx, 2.6, 2.41);
      g.add(frame, pane, barH, barV);
    });

    return g;
  }

  function createTree(x, z, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.0, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.9 })
    );
    trunk.position.y = 1.0;
    trunk.castShadow = true;

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
    const leafMat3 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 1), leafMat3);
    c1.position.set(0, 2.7, 0);
    c1.scale.set(1.05, 1.3, 1.05);
    c1.castShadow = true;

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), leafMat1);
    c2.position.set(0.45, 3.6, 0.25);
    c2.castShadow = true;

    const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 1), leafMat2);
    c3.position.set(-0.35, 3.9, -0.2);
    c3.castShadow = true;

    g.add(trunk, c1, c2, c3);
    g.scale.setScalar(scale);
    return g;
  }

  function createCar(color, laneX, startZ, dir) {
    const g = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.75 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.76, 4.45), paintMat);
    body.position.y = 0.68;
    body.castShadow = true;
    body.receiveShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 2.3), paintMat);
    cabin.position.set(0, 1.36, -0.18);
    cabin.castShadow = true;

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 2.36), glassMat);
    windshield.position.set(0, 1.36, -0.18);

    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.22), chromeMat);
    bumperF.position.set(0, 0.42, 2.24);
    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.22), chromeMat);
    bumperR.position.set(0, 0.42, -2.24);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });
    [[-1.06, 0.38, 1.3], [1.06, 0.38, 1.3], [-1.06, 0.38, -1.3], [1.06, 0.38, -1.3]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), hubMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, wy, wz);
      g.add(w, hub);
    });

    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    [-0.68, 0.68].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), headMat);
      hl.position.set(hx, 0.72, 2.24);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), tailMat);
      tl.position.set(hx, 0.72, -2.24);
      g.add(hl, tl);
    });

    g.add(body, cabin, windshield, bumperF, bumperR);
    g.position.set(laneX, 0, startZ);
    if (dir < 0) g.rotation.y = Math.PI;
    return { group: g, laneX, dir, startZ };
  }

  function createStreetLamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 10), metalMat);
    base.position.y = 0.25;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 6.2, 10), metalMat);
    pole.position.y = 3.2;
    pole.castShadow = true;

    const dirX = x > 0 ? -1 : 1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), metalMat);
    arm.position.set(dirX * 0.7, 6.2, 0);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.42), metalMat);
    hood.position.set(dirX * 1.3, 6.12, 0);

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), bulbMat);
    bulb.position.set(dirX * 1.3, 5.96, 0);
    streetLampBulbs.push(bulbMat);

    // Cone de luz volumétrica sutil à noite!
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 6.0, 16, 1, true), coneMat);
    cone.position.set(dirX * 1.3, 3.0, 0);
    streetLampCones.push(coneMat);

    const light = new THREE.PointLight(0xfde68a, 0, 22, 1.4);
    light.position.set(dirX * 1.3, 5.6, 0);
    streetLampLights.push(light);

    g.add(base, pole, arm, hood, bulb, cone, light);
    return g;
  }

  function buildInteriorSet() {
    const room = new THREE.Group();
    room.position.set(108, 0, 0);

    // Chão de tábuas de madeira HD + Tapete aconchegante
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.24, 11.4),
      new THREE.MeshStandardMaterial({ map: textures.woodFloor, roughness: 0.72 })
    );
    floor.position.y = -0.12;
    floor.receiveShadow = true;
    room.add(floor);

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.04, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x3b1f2b, roughness: 0.95 })
    );
    rug.position.set(0.6, 0.02, -1.2);
    rug.receiveShadow = true;
    room.add(rug);

    // Paredes com papel de parede texturizado + rodapé branco
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.wallpaper, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.6, 11.4), wallMat);
    leftWall.position.set(-5.6, 3.3, 0);
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.6, 11.4), wallMat);
    rightWall.position.set(5.6, 3.3, 0);
    rightWall.receiveShadow = true;
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.25, 11.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
    ceiling.position.set(0, 6.55, 0);
    room.add(leftWall, rightWall, ceiling);

    // Parede do fundo com janela ampla mostrando a noite macabra lá fora
    const backLeft = new THREE.Mesh(new THREE.BoxGeometry(3.6, 6.6, 0.36), wallMat);
    backLeft.position.set(-3.8, 3.3, -5.2);
    const backRight = new THREE.Mesh(new THREE.BoxGeometry(3.6, 6.6, 0.36), wallMat);
    backRight.position.set(3.8, 3.3, -5.2);
    const backBottom = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 0.36), wallMat);
    backBottom.position.set(0, 0.875, -5.2);
    const backTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 0.36), wallMat);
    backTop.position.set(0, 5.72, -5.2);

    // Moldura de madeira da janela + cortinas semi-abertas
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.16, 0.6), frameMat);
    sill.position.set(0, 1.76, -5.12);
    const fBarV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.15, 0.44), frameMat);
    fBarV.position.set(0, 3.32, -5.2);
    const fBarH = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.44), frameMat);
    fBarH.position.set(0, 3.32, -5.2);

    // Vidro translúcido refletivo
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 3.1),
      new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.14, roughness: 0.1, metalness: 0.6 })
    );
    glass.position.set(0, 3.32, -5.2);

    // Cortinas laterais
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const curtainL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.1, 0.22), curtainMat);
    curtainL.position.set(-1.95, 3.45, -4.88);
    const curtainR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.1, 0.22), curtainMat);
    curtainR.position.set(1.95, 3.45, -4.88);
    const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.0, 10), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 }));
    curtainRod.rotation.z = Math.PI / 2;
    curtainRod.position.set(0, 5.5, -4.86);

    room.add(backLeft, backRight, backBottom, backTop, sill, fBarV, fBarH, glass, curtainL, curtainR, curtainRod);

    // Cama detalhada com cabeceira, edredom e 2 travesseiros
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.72 });
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.24), woodMat);
    headboard.position.set(-3.1, 1.1, -4.2);
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 4.6), woodMat);
    bedFrame.position.set(-3.1, 0.28, -2.0);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 4.4), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 }));
    mattress.position.set(-3.1, 0.72, -2.0);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.28, 3.15), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 }));
    blanket.position.set(-3.1, 0.88, -1.35);
    const pillowL = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, 0.85), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }));
    pillowL.position.set(-3.8, 1.02, -3.5);
    const pillowR = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, 0.85), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 }));
    pillowR.position.set(-2.4, 1.02, -3.5);
    room.add(headboard, bedFrame, mattress, blanket, pillowL, pillowR);

    // Criado-mudo + Abajur + Celular com tela HD "MÃE: NÃO ABRE A JANELA!!"
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.1), woodMat);
    stand.position.set(-0.6, 0.55, -3.7);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 }));
    lampBase.position.set(-0.9, 1.3, -3.9);
    bedsideBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 0.44, 14), bedsideBulbMat);
    lampShade.position.set(-0.9, 1.68, -3.9);
    bedsideLampLight = new THREE.PointLight(0xfde68a, 1.1, 12);
    bedsideLampLight.position.set(-0.9, 1.9, -3.6);

    phoneScreenMat = new THREE.MeshBasicMaterial({ map: createPhoneScreenTexture(true) });
    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.72), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 }));
    phoneBody.position.set(-0.28, 1.14, -3.48);
    const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.66), phoneScreenMat);
    phoneScreen.rotation.x = -Math.PI / 2;
    phoneScreen.position.set(-0.28, 1.18, -3.48);
    room.add(stand, lampBase, lampShade, bedsideLampLight, phoneBody, phoneScreen);

    // ARMÁRIO DE MADEIRA NA PAREDE DIREITA (abre fresta com olhos brilhando no plot twist final!!)
    const closetGroup = new THREE.Group();
    closetGroup.position.set(4.55, 0, -1.8);
    closetGroup.rotation.y = -Math.PI / 2;
    const closetMat = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.78 });
    const closetDarkMat = new THREE.MeshStandardMaterial({ color: 0x040307, roughness: 1.0 });

    const cBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.4, 0.2), closetDarkMat);
    cBack.position.set(0, 2.2, -0.75);
    const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 1.5), closetMat);
    cLeft.position.set(-1.25, 2.2, 0);
    const cRight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 1.5), closetMat);
    cRight.position.set(1.25, 2.2, 0);
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.24, 1.6), closetMat);
    cTop.position.set(0, 4.42, 0);
    const cInteriorVoid = new THREE.Mesh(new THREE.BoxGeometry(2.25, 4.1, 1.1), closetDarkMat);
    cInteriorVoid.position.set(0, 2.15, -0.15);

    const doorLeft = new THREE.Mesh(new THREE.BoxGeometry(1.16, 4.1, 0.14), closetMat);
    doorLeft.position.set(-0.6, 2.15, 0.72);
    const handleL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 }));
    handleL.position.set(-0.12, 2.1, 0.82);

    // Porta direita com dobradiça animável!
    closetRightDoor = new THREE.Group();
    closetRightDoor.position.set(1.18, 2.15, 0.72);
    const doorRightMesh = new THREE.Mesh(new THREE.BoxGeometry(1.16, 4.1, 0.14), closetMat);
    doorRightMesh.position.set(-0.58, 0, 0);
    const handleR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 }));
    handleR.position.set(-1.04, -0.05, 0.1);
    closetRightDoor.add(doorRightMesh, handleR);

    // Olhos sinistros brilhando dentro da fresta escura do armário!
    closetEyesGroup = new THREE.Group();
    closetEyesGroup.position.set(0.32, 2.85, 0.45);
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeGlowMat);
    cEyeL.position.set(-0.14, 0, 0);
    const cEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeGlowMat);
    cEyeR.position.set(0.14, 0, 0);
    const cRedLight = new THREE.PointLight(0xef4444, 1.8, 5);
    cRedLight.position.set(0, 0, 0.3);
    closetEyesGroup.add(cEyeL, cEyeR, cRedLight);
    closetEyesGroup.visible = false;

    closetGroup.add(cBack, cLeft, cRight, cTop, cInteriorVoid, doorLeft, handleL, closetRightDoor, closetEyesGroup);
    room.add(closetGroup);

    // Iluminação cinematográfica do quarto + brilho vermelho/lunar fora da janela
    roomMainLight = new THREE.PointLight(0x93c5fd, 1.0, 18);
    roomMainLight.position.set(0, 5.2, 0.5);
    outsideWindowLight = new THREE.PointLight(0xef4444, 2.8, 18);
    outsideWindowLight.position.set(0, 3.9, -7.2);
    room.add(roomMainLight, outsideWindowLight);

    // Protagonista no quarto (com celular brilhando na mão!)
    interiorHero = createStylizedCharacter({
      shirtHex: '#2563eb',
      pantsColor: 0x1e293b,
      skinHex: '#f7c9a6',
      hairColor: 0x2b1810,
      backpack: false,
      scale: 1.0
    });
    interiorHero.group.position.set(0.35, 0, -0.7);
    interiorHero.group.rotation.y = Math.PI;
    room.add(interiorHero.group);

    // Entidade macabra parada bem atrás do vidro da janela olhando pra dentro!
    interiorEntity = createStylizedCharacter({
      shirtHex: '#07070b',
      pantsColor: 0x050508,
      skinHex: '#dde1e8',
      isHorror: true,
      scale: 1.24
    });
    interiorEntity.group.position.set(0.1, 0.25, -6.5);
    interiorEntity.group.rotation.y = 0;
    room.add(interiorEntity.group);

    scene.add(room);
  }

  function ensureInitialized() {
    if (initialized) return true;
    if (typeof window.THREE === 'undefined') return false;

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.setSize(WIDTH, HEIGHT, false);
    renderer.setPixelRatio(1);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Texturas PBR HD geradas uma única vez
    textures = {
      grass: createGrassTexture(),
      asphalt: createAsphaltTexture(),
      sidewalk: createSidewalkTexture(),
      woodFloor: createWoodFloorTexture(),
      wallpaper: createWallpaperTexture()
    };

    skyTextures = {
      day: createSkyTexture('#1d6fd8', '#60b8f7', '#d8f3ff'),
      night: createSkyTexture('#040814', '#0b1838', '#172a52'),
      horror: createSkyTexture('#050205', '#17040c', '#3d0918')
    };

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x60b8f7);
    scene.fog = new THREE.Fog(0xbfe8ff, 38, 125);

    camera = new THREE.PerspectiveCamera(42, WIDTH / HEIGHT, 0.1, 240);

    // Sky Dome 360° com gradiente atmosférico realista
    skyDomeMat = new THREE.MeshBasicMaterial({ map: skyTextures.day, side: THREE.BackSide, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), skyDomeMat);
    scene.add(skyDome);

    // Nuvens fofas 3D (visíveis de dia)
    cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0xe0f2fe, emissiveIntensity: 0.25 });
    [[-18, 22, -42, 1.4], [14, 26, -54, 1.7], [-6, 20, -68, 1.2], [24, 19, -30, 1.1]].forEach(([cx, cy, cz, cs]) => {
      const cl = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), cloudMat);
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), cloudMat);
      b2.position.set(1.8, -0.3, 0.2);
      const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), cloudMat);
      b3.position.set(-1.7, -0.4, -0.1);
      cl.add(b1, b2, b3);
      cl.position.set(cx, cy, cz);
      cl.scale.set(cs * 1.4, cs * 0.72, cs);
      cloudGroup.add(cl);
    });
    scene.add(cloudGroup);

    // Campo de estrelas (visível à noite)
    const starPositions = [];
    for (let i = 0; i < 320; i++) {
      const theta = (i * 2.39996) % (Math.PI * 2);
      const phi = Math.acos(0.18 + ((i * 0.618) % 0.8));
      const r = 115;
      starPositions.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf8fafc, size: 0.95, fog: false }));
    starField.visible = false;
    scene.add(starField);

    // Lua cheia com halo luminoso suave
    moonGroup = new THREE.Group();
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 20), new THREE.MeshBasicMaterial({ color: 0xfefce8, fog: false }));
    const moonHalo = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.16, fog: false })
    );
    moonGroup.add(moonMesh, moonHalo);
    moonGroup.position.set(-14, 28, -60);
    moonGroup.visible = false;
    scene.add(moonGroup);

    // Iluminação Cinematográfica 3-Point + Sombras 2048px HD
    hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 0.78);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    sunLight.position.set(18, 30, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 92;
    sunLight.shadow.camera.left = -30;
    sunLight.shadow.camera.right = 30;
    sunLight.shadow.camera.top = 30;
    sunLight.shadow.camera.bottom = -30;
    scene.add(sunLight);

    rimLight = new THREE.DirectionalLight(0x60a5fa, 0.35);
    rimLight.position.set(-16, 14, -22);
    scene.add(rimLight);

    redHorrorLight = new THREE.PointLight(0xff1e42, 0, 28);
    redHorrorLight.position.set(-4.8, 4.6, -2.5);
    scene.add(redHorrorLight);

    // === CIDADE 3D TEXTURIZADA HD ===
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.92 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);

    // Asfalto realista com textura + faixas laterais
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(9.8, 140),
      new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.78, metalness: 0.08 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.02;
    road.receiveShadow = true;
    scene.add(road);

    // Calçadas ladrilhadas + meio-fio
    const swMat = new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.85 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    [-6.4, 6.4].forEach((sx) => {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 140), swMat);
      sw.position.set(sx, 0.09, 0);
      sw.receiveShadow = true;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 140), curbMat);
      curb.position.set(sx > 0 ? 4.92 : -4.92, 0.11, 0);
      scene.add(sw, curb);
    });

    // Faixa amarela central tracejada + faixa de pedestres
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
    for (let z = -58; z <= 58; z += 4.5) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.2), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.04, z);
      scene.add(dash);
    }
    const cwMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    for (let cx = -3.8; cx <= 3.8; cx += 1.25) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.8), cwMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(cx, 0.045, 2.5);
      scene.add(stripe);
    }

    // Viaduto estilo @poderirvem com guarda-corpo + placa verde "CENTRO →"
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.82 });
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(38, 1.35, 5.4), bridgeMat);
    bridgeDeck.position.set(0, 5.3, -12);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    const bridgeRailF = new THREE.Mesh(new THREE.BoxGeometry(38, 0.65, 0.25), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 }));
    bridgeRailF.position.set(0, 6.25, -9.42);
    const bridgeRailB = bridgeRailF.clone();
    bridgeRailB.position.z = -14.58;
    scene.add(bridgeDeck, bridgeRailF, bridgeRailB);

    [-11.2, 11.2].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.3, 3.8), bridgeMat);
      pillar.position.set(px, 2.65, -12);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);
    });

    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 1.25),
      new THREE.MeshBasicMaterial({ map: createSignTexture('CENTRO →') })
    );
    signMesh.position.set(2.2, 5.38, -9.28);
    scene.add(signMesh);

    // Casinhas coloridas com siding texturizado, janelas e chaminés
    const housePalette = [
      ['#3b82f6', 0x334155],
      ['#ef4444', 0x7c2d12],
      ['#f59e0b', 0x78350f],
      ['#10b981', 0x1e3a5f],
      ['#6366f1', 0x312e81],
      ['#ec4899', 0x581c87]
    ];
    [-28, -20, -4, 4, 12, 20].forEach((zPos, idx) => {
      const [c1, r1] = housePalette[idx % housePalette.length];
      const [c2, r2] = housePalette[(idx + 2) % housePalette.length];
      scene.add(createHouse(-13.0, zPos, Math.PI / 2, c1, r1));
      scene.add(createHouse(13.0, zPos, -Math.PI / 2, c2, r2));
    });

    // Árvores exuberantes + Postes com cones de luz volumétrica
    [-24, -15, 0, 9, 17, 25].forEach((zPos, idx) => {
      scene.add(createTree(-9.0, zPos, 0.92 + (idx % 3) * 0.16));
      scene.add(createTree(9.0, zPos - 2, 0.96 + ((idx + 1) % 3) * 0.14));
    });
    [-16, -2, 12].forEach((zPos) => {
      scene.add(createStreetLamp(-5.3, zPos));
      scene.add(createStreetLamp(5.3, zPos));
    });

    // Muro Gigante opcional
    giantWallGroup = new THREE.Group();
    const wallBlock = new THREE.Mesh(
      new THREE.BoxGeometry(56, 14, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    wallBlock.position.set(0, 7, -18);
    giantWallGroup.add(wallBlock);
    giantWallGroup.visible = false;
    scene.add(giantWallGroup);

    // Carros brilhantes animados
    cars = [
      createCar(0x111827, 2.45, -14, 1),
      createCar(0xeab308, -2.45, 16, -1),
      createCar(0xdc2626, 2.45, 22, 1)
    ];
    cars.forEach((c) => scene.add(c.group));

    // Protagonista principal super detalhado (com mochila e moletom azul!)
    hero = createStylizedCharacter({
      shirtHex: '#2563eb',
      pantsColor: 0x1e293b,
      skinHex: '#f7c9a6',
      hairColor: 0x2b1810,
      backpack: true,
      scale: 1.04
    });
    hero.group.position.set(-5.7, 0.18, 4.5);
    scene.add(hero.group);

    // Vizinhos simpáticos na calçada (um deles de chapéu de palha estilo @poderirvem!)
    const folkSpecs = [
      { x: 5.9, z: -3.5, shirt: '#ef4444', hat: true, skin: '#f5c7a3' },
      { x: 6.2, z: 5.8, shirt: '#8b5cf6', hat: false, skin: '#e8b48e' },
      { x: -6.2, z: -6.2, shirt: '#f59e0b', hat: false, skin: '#f7c9a6' }
    ];
    townsfolk = folkSpecs.map((f) => {
      const ch = createStylizedCharacter({
        shirtHex: f.shirt,
        pantsColor: 0x334155,
        skinHex: f.skin,
        hat: f.hat,
        scale: 1.0
      });
      ch.group.position.set(f.x, 0.18, f.z);
      scene.add(ch.group);
      return { char: ch, baseX: f.x, baseZ: f.z };
    });

    // Entidade Macabra na rua (alta, esguia, manto escuro, rosto pálido sob o poste piscando!)
    entity = createStylizedCharacter({
      shirtHex: '#07070b',
      pantsColor: 0x050508,
      skinHex: '#dde1e8',
      isHorror: true,
      scale: 1.28
    });
    entity.group.position.set(-4.9, 0.18, -2.5);
    entity.group.visible = false;
    scene.add(entity.group);

    // Quarto interno detalhado (cama, abajur, celular com mensagem, janela, armário animável!)
    buildInteriorSet();

    initialized = true;
    return true;
  }

  // ==================== DIRETOR INTELIGENTE DE CENAS PELO ROTEIRO ====================
  function buildStoryboard(script, timeline) {
    const clean = String(script || '').replace(/\r\n/g, '\n').trim();
    const totalDur = (timeline && timeline.totalDuration) || 30;
    const speechDur = (timeline && timeline.speechDuration) || totalDur;

    const rawSentences = (clean.match(/[^.!?\n]+[.!?…]*/g) || [clean])
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawSentences.length === 0) {
      return [{ start: 0, end: totalDur, env: 'town-day', cam: 'establishing-high', mood: 'happy', action: 'walk', showEntity: false }];
    }

    const weights = rawSentences.map((s) => Math.max(4, s.split(/\s+/).length));
    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
    let cursor = 0;

    const fullLower = clean.toLowerCase();
    const isHorrorStory = /meia-noite|macabr|terror|sombri|escur|assust|sussurr|rosto|pálid|palid|vulto|morte|sangue|fantasma|monstro|batidas|armário|armario|escondid/.test(fullLower);

    const camCycleDay = ['establishing-high', 'street-follow', 'closeup-face', 'over-shoulder'];
    const camCycleNight = ['street-night-wide', 'over-shoulder', 'closeup-face', 'horror-reveal'];

    return rawSentences.map((sent, idx) => {
      const dur = (weights[idx] / sumW) * speechDur;
      const start = cursor;
      const end = idx === rawSentences.length - 1 ? totalDur + 1 : cursor + dur;
      cursor += dur;

      const s = sent.toLowerCase();
      const progress = idx / Math.max(1, rawSentences.length - 1);

      let env = 'town-day';
      let cam = camCycleDay[idx % camCycleDay.length];
      let mood = 'neutral';
      let action = 'walk';
      let showEntity = false;
      let showClosetTwist = false;
      let showWall = /muro|barreira|fronteira/.test(s);
      let phoneGlow = /celular|mensagem|apitou|tela|ligou/.test(s);

      const mentionsDay = /durante o dia|manhã|manha|sol|colorid|normal|simpátic|simpatic|crianças|viaduto/.test(s);
      const mentionsCloset = /armário|armario|guarda-roupa|dentro do/.test(s);
      const mentionsInterior = /quarto|cama|janela|vidro|cortina|porta|casa|cozinha|sala|celular|mensagem/.test(s);
      const mentionsEntity = /figura|pálid|palid|rosto|sorriu|sorriso|sem piscar|sombra|vulto|coisa|entidade|criatura|monstro|estranh|olhos|lá fora|la fora|poste|própria voz|propria voz/.test(s);
      const mentionsNight = /meia-noite|noite|escuro|escuridão|piscam|piscaram|sombri|regra|silêncio|silencio|sussurr|batidas|frio|gelado/.test(s);
      const mentionsFear = /congelou|congelei|medo|pânico|panico|tremend|chorando|socorro|corri|fugir|assust|arrepiante|desespero|horrível|horrivel/.test(s);

      if (mentionsDay && idx <= 1) {
        env = 'town-day';
        cam = idx === 0 ? 'establishing-high' : 'street-follow';
        mood = 'happy';
        action = 'walk';
      } else if (mentionsCloset) {
        env = 'interior-horror';
        cam = 'interior-closet-horror';
        mood = 'shocked';
        action = 'tremble';
        showEntity = true;
        showClosetTwist = true;
      } else if (mentionsInterior && (mentionsEntity || (progress > 0.65 && /janela|fresta|vidro|porta/.test(s)))) {
        env = 'interior-horror';
        cam = 'interior-window-horror';
        mood = 'shocked';
        action = 'tremble';
        showEntity = true;
      } else if (mentionsInterior) {
        env = 'interior-night';
        cam = phoneGlow ? 'interior-phone-closeup' : 'interior-room';
        mood = mentionsFear ? 'scared' : 'worried';
        action = phoneGlow ? 'phone' : (mentionsFear ? 'tremble' : 'look-around');
        showEntity = isHorrorStory && progress > 0.45;
      } else if (mentionsEntity) {
        env = 'town-horror';
        cam = 'horror-reveal';
        mood = 'shocked';
        action = 'tremble';
        showEntity = true;
      } else if (mentionsNight || (isHorrorStory && progress >= 0.2)) {
        env = progress > 0.78 ? 'town-horror' : 'town-night';
        cam = camCycleNight[idx % camCycleNight.length];
        mood = mentionsFear ? 'scared' : 'worried';
        action = /corri|fugir|rápido|rapido/.test(s) ? 'run' : (mentionsFear ? 'tremble' : 'walk');
        showEntity = progress >= 0.35;
      } else {
        env = 'town-day';
        cam = camCycleDay[idx % camCycleDay.length];
        mood = /acena|feliz|amigo/.test(s) ? 'happy' : 'neutral';
        action = /acena/.test(s) ? 'wave' : 'walk';
      }

      return {
        index: idx,
        start,
        end,
        env,
        cam,
        mood,
        action,
        showEntity,
        showClosetTwist,
        showWall,
        phoneGlow
      };
    });
  }

  function applyAtmosphere(env, t) {
    const isNight = env === 'town-night' || env === 'interior-night';
    const isHorror = env === 'town-horror' || env === 'interior-horror';

    if (isHorror) {
      skyDomeMat.map = skyTextures.horror;
      scene.background.setHex(0x0b0206);
      scene.fog.color.setHex(0x19050d);
      scene.fog.near = 6;
      scene.fog.far = 36;
      hemiLight.color.setHex(0x4c1d30);
      hemiLight.groundColor.setHex(0x09050a);
      hemiLight.intensity = 0.55;
      sunLight.color.setHex(0x93c5fd);
      sunLight.intensity = 0.34;
      rimLight.color.setHex(0xf43f5e);
      rimLight.intensity = 0.85;
      cloudGroup.visible = false;
      starField.visible = true;
      moonGroup.visible = true;

      const flicker = Math.sin(t * 25) > 0.84 ? 0.35 : 1.0;
      redHorrorLight.intensity = (3.2 + Math.sin(t * 3.8) * 0.8) * flicker;

      streetLampLights.forEach((l, i) => {
        const lampFlick = i === 1 && Math.sin(t * 19) > 0.72 ? 0.15 : 1.0;
        l.color.setHex(i === 1 ? 0xff2e55 : 0xfde68a);
        l.intensity = 2.1 * lampFlick;
      });
      streetLampCones.forEach((cm, i) => {
        cm.color.setHex(i === 1 ? 0xff2e55 : 0xfde68a);
        cm.opacity = i === 1 ? (Math.sin(t * 19) > 0.72 ? 0.03 : 0.16) : 0.12;
      });
      houseWindowMats.forEach((m, i) => { m.emissiveIntensity = i % 3 === 0 ? 0.45 : 0.0; });
      if (bedsideLampLight) bedsideLampLight.intensity = Math.sin(t * 21) > 0.76 ? 0.18 : 0.65;
      if (outsideWindowLight) outsideWindowLight.intensity = 3.2 * flicker;
    } else if (isNight) {
      skyDomeMat.map = skyTextures.night;
      scene.background.setHex(0x070d1f);
      scene.fog.color.setHex(0x0b1630);
      scene.fog.near = 10;
      scene.fog.far = 48;
      hemiLight.color.setHex(0x475569);
      hemiLight.groundColor.setHex(0x0f172a);
      hemiLight.intensity = 0.56;
      sunLight.color.setHex(0xbfdbfe);
      sunLight.intensity = 0.45;
      rimLight.color.setHex(0x60a5fa);
      rimLight.intensity = 0.5;
      cloudGroup.visible = false;
      starField.visible = true;
      moonGroup.visible = true;
      redHorrorLight.intensity = 0;

      streetLampLights.forEach((l, i) => {
        const blink = i === 1 && Math.sin(t * 15) > 0.86 ? 0.22 : 1.0;
        l.color.setHex(0xfde68a);
        l.intensity = 2.2 * blink;
      });
      streetLampCones.forEach((cm, i) => {
        cm.color.setHex(0xfde68a);
        cm.opacity = i === 1 && Math.sin(t * 15) > 0.86 ? 0.03 : 0.14;
      });
      houseWindowMats.forEach((m, i) => { m.emissiveIntensity = i % 2 === 0 ? 0.85 : 0.15; });
      if (bedsideLampLight) bedsideLampLight.intensity = 1.15;
      if (outsideWindowLight) outsideWindowLight.intensity = 0.8;
    } else {
      skyDomeMat.map = skyTextures.day;
      scene.background.setHex(0x60b8f7);
      scene.fog.color.setHex(0xbfe8ff);
      scene.fog.near = 42;
      scene.fog.far = 135;
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0x3f6212);
      hemiLight.intensity = 0.82;
      sunLight.color.setHex(0xfffbeb);
      sunLight.intensity = 1.28;
      rimLight.color.setHex(0x93c5fd);
      rimLight.intensity = 0.35;
      cloudGroup.visible = true;
      starField.visible = false;
      moonGroup.visible = false;
      redHorrorLight.intensity = 0;

      streetLampLights.forEach((l) => { l.intensity = 0; });
      streetLampCones.forEach((cm) => { cm.opacity = 0; });
      houseWindowMats.forEach((m) => { m.emissiveIntensity = 0.0; });
      if (bedsideLampLight) bedsideLampLight.intensity = 0.4;
      if (outsideWindowLight) outsideWindowLight.intensity = 0;
    }
    skyDomeMat.needsUpdate = true;
  }

  // ==================== RENDERIZAÇÃO DE FRAME 3D EM TEMPO REAL ====================
  function draw3DScene(targetCtx, timeSec, storyboard) {
    if (!ensureInitialized()) return false;

    const list = Array.isArray(storyboard) && storyboard.length > 0
      ? storyboard
      : [{ start: 0, end: 999, env: 'town-day', cam: 'establishing-high', mood: 'happy', action: 'walk', showEntity: false }];

    let beat = list[0];
    for (let i = 0; i < list.length; i++) {
      if (timeSec >= list[i].start && timeSec < list[i].end) {
        beat = list[i];
        break;
      }
      if (i === list.length - 1 && timeSec >= list[i].start) {
        beat = list[i];
      }
    }

    const beatDur = Math.max(0.5, beat.end - beat.start);
    const p = Math.max(0, Math.min(1, (timeSec - beat.start) / beatDur));

    // Piscar natural dos olhos a cada ~3.4 segundos
    const blinkCycle = timeSec % 3.4;
    const isBlinking = blinkCycle > 3.24;

    applyAtmosphere(beat.env, timeSec);
    if (giantWallGroup) giantWallGroup.visible = !!beat.showWall;

    // Nuvens deslizando suavemente no céu
    if (cloudGroup && cloudGroup.visible) {
      cloudGroup.children.forEach((cl, idx) => {
        cl.position.x = -26 + ((cl.position.x + 26 + 0.012 * (idx + 1)) % 56);
      });
    }

    // Carros em tempo real na avenida
    cars.forEach((car) => {
      const speed = beat.env === 'town-day' ? 7.8 : 4.2;
      const offset = (timeSec * speed * car.dir) % 92;
      let z = car.startZ + offset;
      if (z > 44) z -= 92;
      if (z < -48) z += 92;
      car.group.position.z = z;
    });

    // Vizinhos vivos na calçada (acenando e caminhando)
    townsfolk.forEach((f, idx) => {
      const isNightEnv = beat.env !== 'town-day';
      f.char.group.visible = !isNightEnv;
      if (!isNightEnv) {
        f.char.setMood('happy', (timeSec + idx * 1.1) % 3.8 > 3.65);
        animateCharacter(f.char, idx === 0 ? 'wave' : 'walk', timeSec, idx * 1.4);
        f.char.group.rotation.y = f.baseX > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
    });

    // Protagonista na rua — SEMPRE bem posicionado e expressivo!
    if (hero) {
      hero.setMood(beat.mood, isBlinking);
      animateCharacter(hero, beat.action, timeSec, 0);
      if (beat.cam === 'establishing-high') {
        // Protagonista em destaque no primeiro plano observando a cidade e o viaduto (estilo @poderirvem!)
        hero.group.position.set(-4.6, 0.18, 6.2 - p * 1.4);
        hero.group.rotation.y = Math.PI - 0.22;
      } else if (beat.cam === 'closeup-face') {
        hero.group.position.set(-5.5, 0.18, 4.4);
        hero.group.rotation.y = 0.08;
      } else {
        hero.group.position.set(-5.6, 0.18, 5.2 - p * 3.0);
        hero.group.rotation.y = Math.PI;
      }
    }

    // Entidade Macabra na rua sob o poste piscando
    if (entity) {
      entity.group.visible = !!beat.showEntity;
      entity.group.position.set(-4.9, 0.18, -2.2 + p * 0.45);
      entity.group.rotation.y = 0;
      animateCharacter(entity, 'stare', timeSec, 0.5);
    }

    // Atores e armário do quarto interno
    if (interiorHero && interiorEntity) {
      interiorHero.setMood(beat.mood, isBlinking);
      animateCharacter(interiorHero, beat.action === 'walk' ? 'look-around' : beat.action, timeSec, 0.2);

      if (beat.cam === 'interior-phone-closeup') {
        interiorHero.group.position.set(-0.3, 0, -2.1);
        interiorHero.group.rotation.y = 0.15;
      } else if (beat.cam === 'interior-closet-horror') {
        interiorHero.group.position.set(0.8, 0, -1.6);
        interiorHero.group.rotation.y = Math.PI / 2;
      } else {
        interiorHero.group.position.set(0.35, 0, -0.7);
        interiorHero.group.rotation.y = Math.PI;
      }

      interiorEntity.group.visible = !!beat.showEntity || beat.env === 'interior-horror';
      interiorEntity.group.position.z = beat.env === 'interior-horror' ? -6.15 + p * 0.55 : -7.2;
      animateCharacter(interiorEntity, 'stare', timeSec, 0.7);

      // Porta do armário rangendo e abrindo fresta com olhos brilhando no final!
      if (closetRightDoor && closetEyesGroup) {
        if (beat.showClosetTwist) {
          closetRightDoor.rotation.y = 0.15 + p * 0.68;
          closetEyesGroup.visible = true;
        } else {
          closetRightDoor.rotation.y = 0;
          closetEyesGroup.visible = false;
        }
      }
    }

    // Tremor sutil de câmera cinematográfica (mais forte em cenas de terror/pânico!)
    const isTense = beat.env === 'town-horror' || beat.env === 'interior-horror' || beat.mood === 'shocked';
    const shakeAmt = isTense ? 0.055 : 0.018;
    const shX = Math.sin(timeSec * (isTense ? 15 : 2.1)) * shakeAmt;
    const shY = Math.cos(timeSec * (isTense ? 13 : 1.7)) * shakeAmt;

    switch (beat.cam) {
      case 'establishing-high':
        // Câmera icônica estilo @poderirvem: nosso boneco em destaque olhando o viaduto CENTRO →, casas e carros!
        camera.position.set(-3.1 + p * 1.4 + shX, 6.2 - p * 0.7 + shY, 12.2 - p * 2.2);
        camera.lookAt(-0.4, 2.9, -9.0);
        break;

      case 'street-follow':
        camera.position.set(-2.2 + shX, 3.1 + shY, hero.group.position.z + 4.8);
        camera.lookAt(hero.group.position.x + 0.4, 2.2, hero.group.position.z - 2.2);
        break;

      case 'street-night-wide':
        camera.position.set(0.6 - p * 1.2 + shX, 3.4 + shY, 9.6 - p * 2.4);
        camera.lookAt(-4.8, 2.4, -2.5);
        break;

      case 'over-shoulder':
        camera.position.set(hero.group.position.x + 1.15 + shX, 3.05 + shY, hero.group.position.z + 2.6);
        camera.lookAt(-4.9, 2.7, -3.2);
        break;

      case 'closeup-face':
        camera.position.set(hero.group.position.x + shX, 2.7 + shY, hero.group.position.z + 2.35 - p * 0.35);
        camera.lookAt(hero.group.position.x, 2.65, hero.group.position.z);
        break;

      case 'horror-reveal':
        // Dolly zoom aterrorizante direto no rosto pálido da entidade sob o poste vermelho piscando!
        camera.position.set(
          entity.group.position.x + shX * 1.4,
          3.45 + shY * 1.4,
          entity.group.position.z + 4.2 - p * 2.15
        );
        camera.lookAt(entity.group.position.x, 3.35, entity.group.position.z);
        break;

      case 'interior-room':
        camera.position.set(108 + 2.7 - p * 0.7 + shX, 3.25 + shY, 3.1 - p * 0.6);
        camera.lookAt(108, 2.5, -5.0);
        break;

      case 'interior-phone-closeup':
        // Plano próximo no protagonista apavorado olhando a mensagem da mãe no celular!
        camera.position.set(108 - 0.1 + p * 0.25 + shX, 2.65 + shY, 0.35 - p * 0.45);
        camera.lookAt(108 - 0.3, 2.35, -2.1);
        break;

      case 'interior-window-horror':
        // Zoom lento na janela revelando a entidade macabra sorrindo atrás do vidro!
        camera.position.set(108 + 0.25 + shX * 1.5, 3.35 + shY * 1.5, -0.5 - p * 2.45);
        camera.lookAt(108 + 0.1, 3.45, -6.3);
        break;

      case 'interior-closet-horror':
        // PLOT TWIST: câmera vira para o armário cuja porta range e abre mostrando olhos brilhando no escuro!
        camera.position.set(108 + 0.2 + p * 1.3 + shX * 1.6, 2.85 + shY * 1.6, -1.75);
        camera.lookAt(108 + 4.55, 2.75, -1.8);
        break;

      default:
        camera.position.set(-2.5, 6.0, 11.5);
        camera.lookAt(0, 2.5, -8);
    }

    renderer.render(scene, camera);
    targetCtx.drawImage(renderer.domElement, 0, 0, WIDTH, HEIGHT);

    // Vinheta cinematográfica suave (realça profundidade 3D sem escurecer o centro!)
    const vg = targetCtx.createRadialGradient(WIDTH / 2, HEIGHT / 2, WIDTH * 0.38, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, isTense ? 'rgba(12, 2, 8, 0.42)' : 'rgba(5, 10, 22, 0.18)');
    targetCtx.fillStyle = vg;
    targetCtx.fillRect(0, 0, WIDTH, HEIGHT);

    return true;
  }

  window.Studio3D = {
    isAvailable: () => typeof window.THREE !== 'undefined',
    buildStoryboard,
    draw3DScene
  };
})();
