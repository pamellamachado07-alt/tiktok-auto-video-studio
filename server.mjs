import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

// Import handlers
let ttsHandler = null;
let aiImageHandler = null;

try {
  const ttsMod = await import('./api/tts.js');
  ttsHandler = ttsMod.default;
} catch (e) {
  console.error('Failed to load tts handler:', e);
}

try {
  const aiMod = await import('./api/ai-image.js');
  aiImageHandler = aiMod.default;
} catch (e) {
  console.error('Failed to load ai-image handler:', e);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8'
};

function adaptResponse(res) {
  let statusCode = 200;
  return {
    setHeader(key, value) {
      res.setHeader(key, value);
      return this;
    },
    status(code) {
      statusCode = code;
      res.statusCode = code;
      return this;
    },
    json(data) {
      res.statusCode = statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
      return this;
    },
    end(data) {
      res.statusCode = statusCode;
      res.end(data);
      return this;
    }
  };
}

async function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        resolve(body);
      }
    });
    req.on('error', () => resolve({}));
  });
}

const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  // API Routes
  if (pathname === '/api/tts') {
    if (!ttsHandler) {
      res.statusCode = 500;
      return res.end(JSON.stringify({ error: 'TTS handler not available' }));
    }
    const body = await readBody(req);
    const mockReq = {
      method: req.method,
      headers: req.headers,
      body,
      query: Object.fromEntries(parsedUrl.searchParams)
    };
    const mockRes = adaptResponse(res);
    try {
      await ttsHandler(mockReq, mockRes);
    } catch (err) {
      console.error('TTS error:', err);
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname === '/api/ai-image') {
    if (!aiImageHandler) {
      res.statusCode = 500;
      return res.end(JSON.stringify({ error: 'AI image handler not available' }));
    }
    const body = await readBody(req);
    const mockReq = {
      method: req.method,
      headers: req.headers,
      body,
      query: Object.fromEntries(parsedUrl.searchParams)
    };
    const mockRes = adaptResponse(res);
    try {
      await aiImageHandler(mockReq, mockRes);
    } catch (err) {
      console.error('AI Image error:', err);
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Static File Serving
  let relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  // Sanitize path to prevent directory traversal
  const safePath = path.normalize(relativePath).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(__dirname, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('404 Not Found');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TikTok Auto-Video Studio running on http://localhost:${PORT}`);
});
