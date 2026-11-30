import { EdgeTTS } from '@andresaya/edge-tts';

const ALLOWED_VOICES = new Set([
  'pt-BR-AntonioNeural',
  'pt-BR-FranciscaNeural',
  'pt-BR-ThalitaMultilingualNeural',
  'pt-BR-FabioNeural',
  'pt-BR-GiovannaNeural',
  'pt-BR-HumbertoNeural',
  'pt-BR-BrendaNeural',
  'pt-BR-DonatoNeural',
  'pt-BR-ElzaNeural',
  'pt-BR-JulioNeural',
  'pt-BR-LeticiaNeural',
  'pt-BR-ManuelaNeural',
  'pt-BR-NicolauNeural',
  'pt-BR-ValerioNeural',
  'pt-BR-YaraNeural'
]);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST /api/tts' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const text = String(body.text || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'Texto vazio.' });
    }
    if (text.length > 4500) {
      return res.status(400).json({ error: 'Bloco de texto muito longo (máx 4500 caracteres por requisição).' });
    }

    const requestedVoice = String(body.voice || 'pt-BR-AntonioNeural').trim();
    const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'pt-BR-AntonioNeural';

    const speedNum = Math.max(0.65, Math.min(1.6, Number(body.speed) || 1.0));
    const ratePct = Math.round((speedNum - 1) * 100);
    const rate = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

    const pitchNum = Math.max(-25, Math.min(25, Math.round(Number(body.pitch) || 0)));
    const pitch = `${pitchNum >= 0 ? '+' : ''}${pitchNum}Hz`;

    const outputFormat = 'audio-24khz-96kbitrate-mono-mp3';
    const tts = new EdgeTTS();

    let audioBuffer;
    let wordBoundaries = [];

    if (typeof tts.generate === 'function') {
      const result = await tts.generate(text, voice, { rate, pitch, outputFormat });
      audioBuffer = Buffer.isBuffer(result.audio) ? result.audio : Buffer.from(result.audio);
      wordBoundaries = Array.isArray(result.wordBoundaries) ? result.wordBoundaries : [];
    } else {
      await tts.synthesize(text, voice, { rate, pitch, outputFormat });
      audioBuffer = tts.toBuffer();
      if (typeof tts.getWordBoundaries === 'function') {
        wordBoundaries = tts.getWordBoundaries() || [];
      }
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      return res.status(502).json({ error: 'O motor de voz não retornou áudio.' });
    }

    return res.status(200).json({
      voice,
      mimeType: 'audio/mpeg',
      audioBase64: audioBuffer.toString('base64'),
      wordBoundaries
    });
  } catch (err) {
    console.error('Edge TTS error:', err);
    return res.status(500).json({
      error: 'Falha ao gerar voz neural: ' + (err && err.message ? err.message : 'erro interno')
    });
  }
}
