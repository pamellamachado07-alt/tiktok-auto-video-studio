/**
 * TikTok Auto-Video Studio — Free AI Cinematic Image Generator API (Vercel Serverless)
 * Suporta:
 * 1) Chave opcional Google Gemini Imagen 3 (se fornecida)
 * 2) Chave opcional Hugging Face FLUX.1-schnell (se fornecida)
 * 3) 100% Gratuito sem chave: Pollinations (Flux / Turbo) + Fallback automático AI Horde anônimo
 */

async function fetchWithTimeout(url, options = {}, timeoutMs = 24000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function tryGeminiImagen(prompt, apiKey) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: '9:16', outputMimeType: 'image/jpeg' }
      })
    },
    30000
  );
  if (!res.ok) throw new Error('Gemini Imagen HTTP ' + res.status);
  const data = await res.json();
  const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error('Gemini Imagen retornou resposta vazia');
  return { mimeType: 'image/jpeg', imageBase64: b64, provider: 'gemini-imagen3' };
}

async function tryHuggingFaceFlux(prompt, apiKey, width, height) {
  const endpoint = 'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell';
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'image/jpeg'
      },
      body: JSON.stringify({
        inputs: prompt,
        parameters: { width, height }
      })
    },
    35000
  );
  if (!res.ok) throw new Error('HuggingFace HTTP ' + res.status);
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.startsWith('image/')) throw new Error('HuggingFace não retornou imagem');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 6000) throw new Error('HuggingFace imagem inválida');
  return { mimeType: ct.split(';')[0], imageBase64: buf.toString('base64'), provider: 'hf-flux' };
}

async function tryPollinations(url, label, timeoutMs = 24000) {
  const res = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
        Accept: 'image/jpeg,image/png,image/webp,image/*,*/*'
      }
    },
    timeoutMs
  );
  if (!res.ok) throw new Error(`${label} HTTP ${res.status}`);
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.startsWith('image/')) throw new Error(`${label} content-type inválido: ${ct}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error(`${label} imagem muito pequena (${buf.length} bytes)`);
  return { mimeType: ct.split(';')[0], imageBase64: buf.toString('base64'), provider: label };
}

async function tryAIHordeFree(prompt, seed) {
  const headers = {
    apikey: '0000000000',
    'Content-Type': 'application/json',
    'Client-Agent': 'TikTokAutoVideoStudio:2.0:vercel'
  };

  // Mantém dentro da cota gratuita anônima (0 kudos): 512x768, 18 steps
  const submitRes = await fetchWithTimeout(
    'https://aihorde.net/api/v2/generate/async',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: `${prompt} ### blurry, ugly, deformed, text, watermark, signature, low quality`,
        params: {
          width: 512,
          height: 768,
          steps: 18,
          cfg_scale: 7,
          sampler_name: 'k_euler_a',
          karras: true,
          seed: String(seed || Math.floor(Math.random() * 999999)),
          n: 1
        },
        nsfw: false,
        censor_nsfw: true,
        slow_workers: true
      })
    },
    12000
  );
  if (!submitRes.ok) throw new Error('AI Horde submit HTTP ' + submitRes.status);
  const job = await submitRes.json();
  if (!job || !job.id) throw new Error('AI Horde sem job id');

  const deadline = Date.now() + 34000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2200));
    const checkRes = await fetchWithTimeout(
      `https://aihorde.net/api/v2/generate/check/${job.id}`,
      { headers },
      8000
    );
    if (!checkRes.ok) continue;
    const status = await checkRes.json();
    if (status.done) break;
    if (status.faulted || !status.is_possible) {
      throw new Error('AI Horde job falhou');
    }
  }

  const finalRes = await fetchWithTimeout(
    `https://aihorde.net/api/v2/generate/status/${job.id}`,
    { headers },
    10000
  );
  if (!finalRes.ok) throw new Error('AI Horde status HTTP ' + finalRes.status);
  const finalData = await finalRes.json();
  const gen = finalData?.generations?.[0];
  if (!gen || !gen.img) throw new Error('AI Horde não finalizou a tempo');

  if (gen.img.startsWith('http')) {
    const imgRes = await fetchWithTimeout(gen.img, {}, 12000);
    if (!imgRes.ok) throw new Error('AI Horde download HTTP ' + imgRes.status);
    const ct = (imgRes.headers.get('content-type') || 'image/webp').split(';')[0];
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length < 5000) throw new Error('AI Horde imagem vazia');
    return { mimeType: ct, imageBase64: buf.toString('base64'), provider: 'aihorde-free' };
  }

  return { mimeType: 'image/webp', imageBase64: gen.img, provider: 'aihorde-free' };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST /api/ai-image' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const prompt = String(body.prompt || '').trim().slice(0, 900);
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt vazio.' });
    }

    const width = Math.max(512, Math.min(1024, Number(body.width) || 768));
    const height = Math.max(512, Math.min(1536, Number(body.height) || 1344));
    const seed = Math.abs(Math.floor(Number(body.seed) || Math.floor(Math.random() * 999999)));
    const geminiKey = String(body.geminiKey || '').trim();
    const hfKey = String(body.hfKey || '').trim();

    const errors = [];

    // 1. Chaves opcionais do usuário (mais rápidas se configuradas)
    if (geminiKey) {
      try {
        const result = await tryGeminiImagen(prompt, geminiKey);
        return res.status(200).json(result);
      } catch (e) {
        errors.push(e.message);
      }
    }

    if (hfKey) {
      try {
        const result = await tryHuggingFaceFlux(prompt, hfKey, width, height);
        return res.status(200).json(result);
      } catch (e) {
        errors.push(e.message);
      }
    }

    // 2. Provedores 100% gratuitos sem chave (Pollinations Flux -> Gen -> Turbo -> AI Horde)
    const encoded = encodeURIComponent(prompt);
    const pollinationsUrls = [
      {
        label: 'pollinations-flux',
        url: `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&model=flux&nologo=true&enhance=false&seed=${seed}`,
        timeout: 22000
      },
      {
        label: 'pollinations-gen',
        url: `https://gen.pollinations.ai/image/${encoded}?width=${width}&height=${height}&model=flux&nologo=true&seed=${seed}`,
        timeout: 18000
      },
      {
        label: 'pollinations-turbo',
        url: `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&model=turbo&nologo=true&seed=${seed}`,
        timeout: 16000
      }
    ];

    for (const entry of pollinationsUrls) {
      try {
        const result = await tryPollinations(entry.url, entry.label, entry.timeout);
        return res.status(200).json(result);
      } catch (e) {
        errors.push(e.message);
      }
    }

    // 3. Fallback comunitário gratuito AI Horde (sem chave)
    try {
      const result = await tryAIHordeFree(prompt, seed);
      return res.status(200).json(result);
    } catch (e) {
      errors.push(e.message);
    }

    return res.status(502).json({
      error: 'Servidores gratuitos de IA temporariamente ocupados. Tente novamente ou adicione uma chave gratuita Hugging Face/Gemini.',
      details: errors
    });
  } catch (err) {
    console.error('AI Image error:', err);
    return res.status(500).json({ error: 'Erro interno ao gerar cena por IA: ' + (err.message || 'desconhecido') });
  }
}
