/**
 * TikTok Auto-Video Studio — TTS & Subtitle Sync Engine
 * Suporta: Web Speech API (pt-BR), ElevenLabs, OpenAI TTS, Google Cloud TTS e Áudio Upload.
 * Garante sincronia palavra-por-palavra e duração exata sem cortar o final.
 */
(function () {
  const TAIL_PAD_SEC = 0.55; // Respiro pós-narração para nunca cortar a última palavra

  let sharedAudioCtx = null;
  function getAudioContext() {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      sharedAudioCtx = new Ctx();
    }
    return sharedAudioCtx;
  }

  /**
   * Quebra o texto em tokens de palavras com pesos acústicos e marcação de quebra de frase.
   */
  function tokenizeScript(script) {
    const normalized = String(script || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return [];

    const paragraphs = normalized.split(/\n+/);
    const tokens = [];
    let globalIdx = 0;

    paragraphs.forEach((para, pIdx) => {
      const rawWords = para.trim().split(/\s+/).filter(Boolean);
      rawWords.forEach((word, wIdx) => {
        const clean = word.replace(/[^\p{L}\p{N}]/gu, '');
        let weight = Math.max(2.2, clean.length * 0.95 + 1.1);
        const endsSentence = /[.!?…:]$/.test(word);
        const hasSoftPause = /[,;—–-]$/.test(word);
        const isParaEnd = (wIdx === rawWords.length - 1) && (pIdx < paragraphs.length - 1);

        if (endsSentence) weight += 4.6;
        else if (hasSoftPause) weight += 2.2;
        if (isParaEnd) weight += 4.2;

        tokens.push({
          index: globalIdx++,
          text: word,
          weight,
          endsSentence,
          isParaEnd
        });
      });
    });

    return tokens;
  }

  /**
   * Agrupa tokens em blocos curtos (2 a 4 palavras) estilo TikTok com timestamps exatos.
   */
  function buildTimeline(script, speechDurationSec, wordsPerChunk = 3) {
    const tokens = tokenizeScript(script);
    if (tokens.length === 0) {
      return { words: [], chunks: [], speechDuration: 0, totalDuration: 0 };
    }

    const safeSpeechDur = Math.max(0.6, speechDurationSec || 1);
    const totalWeight = tokens.reduce((sum, t) => sum + t.weight, 0) || 1;
    const maxWords = Math.max(2, Math.min(4, parseInt(wordsPerChunk, 10) || 3));

    let cursor = 0;
    const timedWords = tokens.map((t) => {
      const dur = (t.weight / totalWeight) * safeSpeechDur;
      const start = cursor;
      const end = cursor + dur;
      cursor = end;
      return {
        index: t.index,
        text: t.text,
        start,
        end,
        endsSentence: t.endsSentence,
        isParaEnd: t.isParaEnd
      };
    });

    // Agrupa em chunks curtos respeitando pontuação
    const chunks = [];
    let current = [];
    for (let i = 0; i < timedWords.length; i++) {
      const w = timedWords[i];
      current.push(w);

      const reachedMax = current.length >= maxWords;
      const naturalBreak = (w.endsSentence || w.isParaEnd) && current.length >= 1;
      const isLast = i === timedWords.length - 1;

      // Evita deixar 1 palavra solta no próximo chunk se puder balancear (ex: 4 palavras -> 2+2)
      const remaining = timedWords.length - 1 - i;
      const balanceBreak =
        !naturalBreak &&
        maxWords >= 3 &&
        current.length === maxWords - 1 &&
        remaining === 1 &&
        !timedWords[i + 1].endsSentence;

      if (reachedMax || naturalBreak || balanceBreak || isLast) {
        chunks.push({
          index: chunks.length,
          start: current[0].start,
          end: current[current.length - 1].end,
          words: current
        });
        current = [];
      }
    }

    return {
      words: timedWords,
      chunks,
      speechDuration: safeSpeechDur,
      totalDuration: safeSpeechDur + TAIL_PAD_SEC
    };
  }

  /**
   * Divide textos longos em blocos respeitando pontuação (para APIs com limite de caracteres).
   */
  function splitTextForAPI(text, maxChars = 1800) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxChars) return [clean];

    const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const parts = [];
    let buf = '';

    for (const s of sentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      if ((buf + ' ' + trimmed).trim().length <= maxChars) {
        buf = (buf + ' ' + trimmed).trim();
      } else {
        if (buf) parts.push(buf);
        if (trimmed.length <= maxChars) {
          buf = trimmed;
        } else {
          // Divide por palavras se uma frase isolada for gigante
          const words = trimmed.split(' ');
          let sub = '';
          for (const w of words) {
            if ((sub + ' ' + w).trim().length <= maxChars) {
              sub = (sub + ' ' + w).trim();
            } else {
              if (sub) parts.push(sub);
              sub = w;
            }
          }
          buf = sub;
        }
      }
    }
    if (buf) parts.push(buf);
    return parts;
  }

  /**
   * Concatena múltiplos AudioBuffers em um único AudioBuffer contínuo.
   */
  function concatAudioBuffers(buffers, gapSeconds = 0.08) {
    if (buffers.length === 1) return buffers[0];
    const ctx = getAudioContext();
    const sampleRate = buffers[0].sampleRate;
    const channels = Math.max(...buffers.map((b) => b.numberOfChannels));
    const gapFrames = Math.round(gapSeconds * sampleRate);

    let totalLength = 0;
    buffers.forEach((b, idx) => {
      totalLength += b.length + (idx < buffers.length - 1 ? gapFrames : 0);
    });

    const out = ctx.createBuffer(channels, totalLength, sampleRate);
    let offset = 0;

    buffers.forEach((b, idx) => {
      for (let ch = 0; ch < channels; ch++) {
        const srcCh = Math.min(ch, b.numberOfChannels - 1);
        out.getChannelData(ch).set(b.getChannelData(srcCh), offset);
      }
      offset += b.length + (idx < buffers.length - 1 ? gapFrames : 0);
    });

    return out;
  }

  async function decodeArrayBuffer(arrayBuffer) {
    const ctx = getAudioContext();
    const copy = arrayBuffer.slice(0);
    return new Promise((resolve, reject) => {
      ctx.decodeAudioData(copy, resolve, (err) => {
        reject(new Error('Falha ao decodificar áudio: ' + (err && err.message ? err.message : 'formato inválido')));
      });
    });
  }

  // ==================== ELEVENLABS ====================
  async function fetchElevenLabsVoices(apiKey) {
    if (!apiKey) throw new Error('Informe sua API Key da ElevenLabs.');
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey.trim() }
    });
    if (!res.ok) {
      throw new Error(`Erro ElevenLabs (${res.status}): verifique sua API Key.`);
    }
    const data = await res.json();
    return (data.voices || []).map((v) => ({
      id: v.voice_id,
      name: v.name,
      category: v.category || ''
    }));
  }

  async function synthesizeElevenLabs(script, prefs, onStatus) {
    const apiKey = (prefs.elevenApiKey || '').trim();
    const voiceId = (prefs.elevenVoiceId || 'pNInz6obpgDQGcFmaJgB').trim();
    const modelId = prefs.elevenModelId || 'eleven_multilingual_v2';
    if (!apiKey) throw new Error('Cole sua API Key da ElevenLabs nas configurações de voz.');

    const parts = splitTextForAPI(script, 2200);
    const buffers = [];

    for (let i = 0; i < parts.length; i++) {
      if (onStatus) onStatus(`Gerando narração ElevenLabs (${i + 1}/${parts.length})...`);
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg'
        },
        body: JSON.stringify({
          text: parts[i],
          model_id: modelId,
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.78,
            style: 0.2,
            use_speaker_boost: true
          }
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Erro ElevenLabs (${res.status}): ${errText.slice(0, 180) || 'verifique chave/créditos'}`);
      }
      const arr = await res.arrayBuffer();
      buffers.push(await decodeArrayBuffer(arr));
    }

    const audioBuffer = concatAudioBuffers(buffers, 0.1);
    const playbackRate = Number(prefs.speechSpeed) || 1.0;
    const speechDuration = audioBuffer.duration / playbackRate;
    const timeline = buildTimeline(script, speechDuration, prefs.wordsPerChunk);

    return {
      mode: 'audio-buffer',
      provider: 'elevenlabs',
      audioBuffer,
      playbackRate,
      speechDuration,
      totalDuration: timeline.totalDuration,
      timeline
    };
  }

  // ==================== OPENAI TTS ====================
  async function synthesizeOpenAI(script, prefs, onStatus) {
    const apiKey = (prefs.openaiApiKey || '').trim();
    const voice = prefs.openaiVoice || 'onyx';
    const model = prefs.openaiModel || 'tts-1';
    const speed = Math.max(0.25, Math.min(4.0, Number(prefs.speechSpeed) || 1.0));
    if (!apiKey) throw new Error('Cole sua API Key da OpenAI nas configurações de voz.');

    const parts = splitTextForAPI(script, 3600);
    const buffers = [];

    for (let i = 0; i < parts.length; i++) {
      if (onStatus) onStatus(`Gerando narração OpenAI TTS (${i + 1}/${parts.length})...`);
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          input: parts[i],
          voice,
          speed,
          response_format: 'mp3'
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Erro OpenAI TTS (${res.status}): ${errText.slice(0, 180) || 'verifique API Key'}`);
      }
      const arr = await res.arrayBuffer();
      buffers.push(await decodeArrayBuffer(arr));
    }

    const audioBuffer = concatAudioBuffers(buffers, 0.08);
    const speechDuration = audioBuffer.duration;
    const timeline = buildTimeline(script, speechDuration, prefs.wordsPerChunk);

    return {
      mode: 'audio-buffer',
      provider: 'openai',
      audioBuffer,
      playbackRate: 1.0,
      speechDuration,
      totalDuration: timeline.totalDuration,
      timeline
    };
  }

  // ==================== GOOGLE CLOUD TTS ====================
  async function synthesizeGoogleCloud(script, prefs, onStatus) {
    const apiKey = (prefs.googleApiKey || '').trim();
    const voiceName = prefs.googleVoice || 'pt-BR-Neural2-B';
    const speed = Math.max(0.5, Math.min(2.0, Number(prefs.speechSpeed) || 1.0));
    if (!apiKey) throw new Error('Cole sua API Key do Google Cloud TTS nas configurações de voz.');

    const parts = splitTextForAPI(script, 2200);
    const buffers = [];

    for (let i = 0; i < parts.length; i++) {
      if (onStatus) onStatus(`Gerando narração Google Cloud TTS (${i + 1}/${parts.length})...`);
      const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text: parts[i] },
          voice: { languageCode: 'pt-BR', name: voiceName },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: speed
          }
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Erro Google Cloud TTS (${res.status}): ${errText.slice(0, 180) || 'verifique API Key'}`);
      }

      const data = await res.json();
      if (!data.audioContent) throw new Error('Google TTS não retornou áudio.');
      const binaryStr = atob(data.audioContent);
      const bytes = new Uint8Array(binaryStr.length);
      for (let j = 0; j < binaryStr.length; j++) bytes[j] = binaryStr.charCodeAt(j);
      buffers.push(await decodeArrayBuffer(bytes.buffer));
    }

    const audioBuffer = concatAudioBuffers(buffers, 0.08);
    const speechDuration = audioBuffer.duration;
    const timeline = buildTimeline(script, speechDuration, prefs.wordsPerChunk);

    return {
      mode: 'audio-buffer',
      provider: 'google',
      audioBuffer,
      playbackRate: 1.0,
      speechDuration,
      totalDuration: timeline.totalDuration,
      timeline
    };
  }

  // ==================== AUDIO FILE UPLOAD ====================
  async function prepareUploadedAudio(file, script, prefs) {
    if (!file) throw new Error('Selecione um arquivo de áudio (.mp3, .wav, .m4a, .ogg).');
    const arr = await file.arrayBuffer();
    const audioBuffer = await decodeArrayBuffer(arr);
    const playbackRate = Number(prefs.speechSpeed) || 1.0;
    const speechDuration = audioBuffer.duration / playbackRate;
    const timeline = buildTimeline(script, speechDuration, prefs.wordsPerChunk);

    return {
      mode: 'audio-buffer',
      provider: 'audio-file',
      audioBuffer,
      playbackRate,
      speechDuration,
      totalDuration: timeline.totalDuration,
      timeline
    };
  }

  // ==================== WEB SPEECH API (FREE IMMEDIATE) ====================
  function getAvailableWebVoices() {
    if (!('speechSynthesis' in window)) return [];
    const all = window.speechSynthesis.getVoices() || [];
    const sorted = [...all].sort((a, b) => {
      const score = (v) => {
        const lang = (v.lang || '').toLowerCase();
        let s = 0;
        if (lang === 'pt-br' || lang === 'pt_br') s += 100;
        else if (lang.startsWith('pt')) s += 50;
        if (/natural|online|google|neural|francisca|antonio|thalita/i.test(v.name)) s += 20;
        return s;
      };
      return score(b) - score(a);
    });
    return sorted;
  }

  function estimateWebSpeechDuration(script, speed = 1.0) {
    const tokens = tokenizeScript(script);
    if (tokens.length === 0) return 0;
    const totalWeight = tokens.reduce((sum, t) => sum + t.weight, 0);
    // Calibrado empiricamente para fala natural em pt-BR (~145-160 palavras/min a 1.0x)
    const rawSec = (totalWeight * 0.068) / Math.max(0.6, Number(speed) || 1.0);
    return Math.max(1.2, rawSec);
  }

  function prepareWebSpeechTrack(script, prefs) {
    const estSpeechDur = estimateWebSpeechDuration(script, prefs.speechSpeed);
    const timeline = buildTimeline(script, estSpeechDur, prefs.wordsPerChunk);
    return {
      mode: 'webspeech',
      provider: 'webspeech',
      audioBuffer: null,
      playbackRate: Number(prefs.speechSpeed) || 1.0,
      speechDuration: estSpeechDur,
      totalDuration: timeline.totalDuration,
      timeline,
      script
    };
  }

  /**
   * Quebra os tokens em segmentos curtos (~160 chars) para evitar corte silencioso do Chrome em falas > 15s.
   */
  function buildWebSpeechSegments(tokens) {
    const segments = [];
    let currentWords = [];
    let charCount = 0;

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      currentWords.push(t);
      charCount += t.text.length + 1;

      const isEnd = i === tokens.length - 1;
      const shouldFlush =
        isEnd ||
        ((t.endsSentence || t.isParaEnd) && charCount >= 70) ||
        charCount >= 165;

      if (shouldFlush) {
        let offset = 0;
        const textParts = [];
        const wordOffsets = [];
        for (const w of currentWords) {
          wordOffsets.push({ charStart: offset, wordIndex: w.index, weight: w.weight });
          textParts.push(w.text);
          offset += w.text.length + 1;
        }
        segments.push({
          text: textParts.join(' '),
          wordOffsets,
          startWordIndex: currentWords[0].index,
          endWordIndex: currentWords[currentWords.length - 1].index
        });
        currentWords = [];
        charCount = 0;
      }
    }
    return segments;
  }

  /**
   * Reproduz Web Speech API frase por frase sincronizando exatamente com as palavras do roteiro.
   * Só chama onComplete() após a última palavra terminar + TAIL_PAD_SEC.
   */
  function playWebSpeechSynced({ script, speed = 1.0, voiceURI = '', onWordIndex, onComplete, onError }) {
    if (!('speechSynthesis' in window)) {
      if (onError) onError(new Error('Seu navegador não suporta Web Speech API.'));
      return { stop: () => {} };
    }

    const tokens = tokenizeScript(script);
    const segments = buildWebSpeechSegments(tokens);
    const voices = getAvailableWebVoices();
    const chosenVoice =
      voices.find((v) => v.voiceURI === voiceURI) ||
      voices.find((v) => /^pt[-_]?br$/i.test(v.lang)) ||
      voices.find((v) => /^pt/i.test(v.lang)) ||
      voices[0] ||
      null;

    let stopped = false;
    let fallbackTimer = null;
    let endTimer = null;

    window.speechSynthesis.cancel();

    function clearTimers() {
      if (fallbackTimer) { clearInterval(fallbackTimer); fallbackTimer = null; }
      if (endTimer) { clearTimeout(endTimer); endTimer = null; }
    }

    function speakSegment(segIdx) {
      if (stopped) return;
      if (segIdx >= segments.length) {
        clearTimers();
        endTimer = setTimeout(() => {
          if (!stopped && onComplete) onComplete();
        }, TAIL_PAD_SEC * 1000);
        return;
      }

      const seg = segments[segIdx];
      const utt = new SpeechSynthesisUtterance(seg.text);
      if (chosenVoice) {
        utt.voice = chosenVoice;
        utt.lang = chosenVoice.lang || 'pt-BR';
      } else {
        utt.lang = 'pt-BR';
      }
      utt.rate = Math.max(0.6, Math.min(2.0, Number(speed) || 1.0));
      utt.pitch = 1.0;

      let receivedBoundary = false;
      let segStartTime = performance.now();
      const segTotalWeight = seg.wordOffsets.reduce((s, w) => s + w.weight, 0) || 1;
      const segEstMs = Math.max(400, (segTotalWeight * 68) / utt.rate);

      utt.onstart = () => {
        segStartTime = performance.now();
        if (!stopped && onWordIndex) onWordIndex(seg.startWordIndex);

        // Fallback suave caso a voz escolhida não dispare eventos onboundary
        clearTimers();
        fallbackTimer = setInterval(() => {
          if (stopped || receivedBoundary) return;
          const elapsed = performance.now() - segStartTime;
          const progress = Math.min(0.99, elapsed / segEstMs);
          let acc = 0;
          let picked = seg.startWordIndex;
          for (const item of seg.wordOffsets) {
            acc += item.weight / segTotalWeight;
            picked = item.wordIndex;
            if (acc >= progress) break;
          }
          if (onWordIndex) onWordIndex(picked);
        }, 70);
      };

      utt.onboundary = (e) => {
        if (stopped) return;
        if (e.name && e.name !== 'word') return;
        receivedBoundary = true;
        const ci = e.charIndex || 0;
        let matched = seg.startWordIndex;
        for (const item of seg.wordOffsets) {
          if (item.charStart <= ci + 1) matched = item.wordIndex;
          else break;
        }
        if (onWordIndex) onWordIndex(matched);
      };

      utt.onend = () => {
        clearTimers();
        if (!stopped) speakSegment(segIdx + 1);
      };

      utt.onerror = (e) => {
        clearTimers();
        if (stopped) return;
        if (e.error === 'interrupted' || e.error === 'canceled') return;
        if (onError) onError(new Error('Erro na voz do navegador: ' + (e.error || 'desconhecido')));
      };

      window.speechSynthesis.speak(utt);
    }

    // Pequeno delay pós-cancel para estabilidade no Chrome/Edge
    setTimeout(() => {
      if (!stopped) speakSegment(0);
    }, 60);

    return {
      stop() {
        stopped = true;
        clearTimers();
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }

  // ==================== VOZ NEURAL REALISTA GRATUITA (EDGE TTS VIA /api/tts) ====================
  function buildTimelineFromWordBoundaries(rawBoundaries, speechDurationSec, wordsPerChunk = 3) {
    if (!Array.isArray(rawBoundaries) || rawBoundaries.length === 0) return null;

    const valid = rawBoundaries
      .map((wb) => ({
        text: String(wb.text || wb.part || '').trim(),
        offset: Number(wb.offset ?? wb.start ?? 0),
        duration: Number(wb.duration ?? 0)
      }))
      .filter((w) => w.text.length > 0 && Number.isFinite(w.offset));

    if (valid.length === 0) return null;

    // Detecta automaticamente unidade (ticks 100ns vs ms vs segundos)
    const maxRaw = Math.max(...valid.map((w) => w.offset + w.duration));
    let divisor = 1;
    if (maxRaw > speechDurationSec * 100000) divisor = 1e7;
    else if (maxRaw > speechDurationSec * 20) divisor = 1000;

    const maxWords = Math.max(2, Math.min(4, parseInt(wordsPerChunk, 10) || 3));
    const timedWords = valid.map((w, idx) => {
      const start = Math.max(0, w.offset / divisor);
      const dur = Math.max(0.06, w.duration / divisor);
      return {
        index: idx,
        text: w.text,
        start,
        end: start + dur,
        endsSentence: /[.!?…:]$/.test(w.text),
        isParaEnd: false
      };
    });

    // Garante continuidade suave entre palavras consecutivas
    for (let i = 0; i < timedWords.length - 1; i++) {
      if (timedWords[i].end > timedWords[i + 1].start) {
        timedWords[i].end = Math.max(timedWords[i].start + 0.04, timedWords[i + 1].start);
      }
    }

    const chunks = [];
    let current = [];
    for (let i = 0; i < timedWords.length; i++) {
      const w = timedWords[i];
      current.push(w);
      const reachedMax = current.length >= maxWords;
      const naturalBreak = w.endsSentence && current.length >= 1;
      const isLast = i === timedWords.length - 1;
      const remaining = timedWords.length - 1 - i;
      const balanceBreak =
        !naturalBreak &&
        maxWords >= 3 &&
        current.length === maxWords - 1 &&
        remaining === 1 &&
        !timedWords[i + 1].endsSentence;

      if (reachedMax || naturalBreak || balanceBreak || isLast) {
        chunks.push({
          index: chunks.length,
          start: current[0].start,
          end: current[current.length - 1].end,
          words: current
        });
        current = [];
      }
    }

    const lastEnd = timedWords[timedWords.length - 1].end;
    const finalSpeechDur = Math.max(speechDurationSec, lastEnd);

    return {
      words: timedWords,
      chunks,
      speechDuration: finalSpeechDur,
      totalDuration: finalSpeechDur + TAIL_PAD_SEC
    };
  }

  async function requestNeuralChunk(text, voice, speed, pitch) {
    const apiEndpoint = (typeof window !== 'undefined' && (window.location.protocol === 'file:' || !window.location.host)) ? 'http://localhost:3000/api/tts' : '/api/tts';
    const res = await fetch(apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice, speed, pitch })
    });

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson.error || '';
      } catch {}
      throw new Error(detail || `Erro na Voz Neural (${res.status}). Verifique se está acessando pelo site na Vercel.`);
    }

    const data = await res.json();
    if (!data.audioBase64) {
      throw new Error('A API de voz neural não retornou áudio.');
    }

    const binaryStr = atob(data.audioBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

    const audioBuffer = await decodeArrayBuffer(bytes.buffer);
    return {
      audioBuffer,
      wordBoundaries: Array.isArray(data.wordBoundaries) ? data.wordBoundaries : []
    };
  }

  function detectVoiceByScriptGender(script) {
    const text = ' ' + String(script || '').toLowerCase() + ' ';
    const intro = ' ' + text.trim().split(/\s+/).slice(0, 32).join(' ') + ' ';

    const femalePatterns = [
      /\buma\s+(mulher|jovem|menina|garota|mãe|mae|senhora|comissária|comissaria|enfermeira|médica|medica|professora|atriz|cantora|rainha|princesa|esposa|noiva|avó|avo|estudante|funcionária|funcionaria|passageira|filha|irmã|irma|amiga|vizinha|estranha)\b/g,
      /\b(ela|dela|nela|sozinha|grávida|gravida|casada|apaixonada|assustada|chocada|traída|traida|desesperada|emocionada)\b/g,
      /\b(meu\s+marido|meu\s+namorado|meu\s+ex|sou\s+mulher|fui\s+traída|fiquei\s+chocada|acordei\s+assustada|eu\s+estava\s+sozinha)\b/g
    ];

    const malePatterns = [
      /\bum\s+(homem|cara|jovem|menino|garoto|pai|senhor|prisioneiro|matemático|matematico|engenheiro|médico|medico|policial|soldado|ladrão|ladrao|motorista|piloto|milionário|milionario|pescador|marido|estudante|funcionário|funcionario|passageiro|filho|irmão|irmao|amigo|vizinho|estranho|rapaz|refugiado|programador|trabalhador)\b/g,
      /\b(ele|dele|nele|sozinho|casado|apaixonado|assustado|chocado|traído|traido|desesperado|emocionado)\b/g,
      /\b(minha\s+esposa|minha\s+namorada|minha\s+ex|sou\s+homem|fui\s+traído|fiquei\s+chocado|acordei\s+assustado|eu\s+estava\s+sozinho)\b/g
    ];

    const countMatches = (str, patterns) => {
      let total = 0;
      for (const rx of patterns) {
        const m = str.match(rx);
        if (m) total += m.length;
      }
      return total;
    };

    // Peso dobrado para a introdução (onde o protagonista/narrador é apresentado)
    const femaleScore = countMatches(intro, femalePatterns) * 2.2 + countMatches(text, femalePatterns);
    const maleScore = countMatches(intro, malePatterns) * 2.2 + countMatches(text, malePatterns);

    if (femaleScore > maleScore && femaleScore >= 1) {
      return { voice: 'pt-BR-FranciscaNeural', gender: 'feminina', label: '👩 Francisca Neural (Auto)' };
    }
    return { voice: 'pt-BR-AntonioNeural', gender: 'masculina', label: '👨 Antonio Neural (Auto)' };
  }

  async function synthesizeNeuralFree(script, prefs, onStatus) {
    let voice = prefs.neuralVoice || 'auto';
    let voiceLabel = voice;
    if (voice === 'auto') {
      const detected = detectVoiceByScriptGender(script);
      voice = detected.voice;
      voiceLabel = detected.label;
    }
    const speed = Math.max(0.75, Math.min(1.5, Number(prefs.speechSpeed) || 1.25));
    const pitch = Number(prefs.neuralPitch) || 0;

    const parts = splitTextForAPI(script, 1800);
    const buffers = [];
    const combinedBoundaries = [];
    let timeOffsetSec = 0;
    const gapSec = 0.08;

    for (let i = 0; i < parts.length; i++) {
      if (onStatus) onStatus(`Gerando ${voiceLabel} (${i + 1}/${parts.length})...`);
      const chunkRes = await requestNeuralChunk(parts[i], voice, speed, pitch);
      buffers.push(chunkRes.audioBuffer);

      // Ajusta offset dos wordBoundaries para múltiplos blocos
      if (chunkRes.wordBoundaries.length > 0) {
        const dur = chunkRes.audioBuffer.duration;
        const maxRaw = Math.max(...chunkRes.wordBoundaries.map((w) => Number(w.offset || 0) + Number(w.duration || 0)));
        let divisor = 1;
        if (maxRaw > dur * 100000) divisor = 1e7;
        else if (maxRaw > dur * 20) divisor = 1000;

        chunkRes.wordBoundaries.forEach((wb) => {
          combinedBoundaries.push({
            text: wb.text || wb.part || '',
            offset: (Number(wb.offset || 0) / divisor) + timeOffsetSec,
            duration: Number(wb.duration || 0) / divisor
          });
        });
      }

      timeOffsetSec += chunkRes.audioBuffer.duration + gapSec;
    }

    const audioBuffer = concatAudioBuffers(buffers, gapSec);
    const speechDuration = audioBuffer.duration;
    const exactTimeline = buildTimelineFromWordBoundaries(combinedBoundaries, speechDuration, prefs.wordsPerChunk);
    const timeline = exactTimeline || buildTimeline(script, speechDuration, prefs.wordsPerChunk);

    return {
      mode: 'audio-buffer',
      provider: 'neural-free',
      voiceUsed: voice,
      voiceLabel,
      audioBuffer,
      playbackRate: 1.0,
      speechDuration,
      totalDuration: timeline.totalDuration,
      timeline
    };
  }

  async function testNeuralVoice(voice, speed = 1.25, pitch = 0, sampleScript = '') {
    let targetVoice = voice;
    if (voice === 'auto') {
      targetVoice = detectVoiceByScriptGender(sampleScript).voice;
    }
    const sampleText =
      targetVoice === 'pt-BR-FranciscaNeural'
        ? 'Olá! Essa é a voz feminina neural automática, usada sempre que a história for sobre ou narrada por uma mulher.'
        : 'Olá! Essa é a voz masculina neural automática, usada sempre que a história for sobre ou narrada por um homem.';
    const { audioBuffer } = await requestNeuralChunk(sampleText, targetVoice, speed, pitch);
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') await ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);
    src.start(0);
    return src;
  }

  /**
   * Roteador principal: prepara a narração + timeline sincronizada a partir do provedor selecionado.
   */
  async function prepareNarration({ script, prefs, uploadedAudioFile, onStatus }) {
    const cleanScript = String(script || '').trim();
    if (!cleanScript) {
      throw new Error('Cole o seu roteiro antes de montar o vídeo.');
    }

    switch (prefs.ttsProvider) {
      case 'neural-free':
        return synthesizeNeuralFree(cleanScript, prefs, onStatus);
      case 'elevenlabs':
        return synthesizeElevenLabs(cleanScript, prefs, onStatus);
      case 'openai':
        return synthesizeOpenAI(cleanScript, prefs, onStatus);
      case 'google':
        return synthesizeGoogleCloud(cleanScript, prefs, onStatus);
      case 'audio-file':
        return prepareUploadedAudio(uploadedAudioFile, cleanScript, prefs);
      case 'webspeech':
      default:
        return prepareWebSpeechTrack(cleanScript, prefs);
    }
  }

  window.StudioTTS = {
    TAIL_PAD_SEC,
    getAudioContext,
    tokenizeScript,
    buildTimeline,
    getAvailableWebVoices,
    estimateWebSpeechDuration,
    prepareWebSpeechTrack,
    fetchElevenLabsVoices,
    detectVoiceByScriptGender,
    testNeuralVoice,
    prepareNarration,
    playWebSpeechSynced
  };
})();
