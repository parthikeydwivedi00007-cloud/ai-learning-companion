import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import healthHandler from './api/health.js';
import sandboxHandler from './api/sandbox.js';
import tutorHandler from './api/tutor.js';
import { loadLocalEnv } from './lib/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadLocalEnv(__dirname);

const PORT = Number(process.env.PORT || 3001);
const SERVE_DIST = process.argv.includes('--serve-dist');
const DIST_DIR = path.join(__dirname, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function enhanceResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(payload));
  };
  return res;
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(DIST_DIR, `.${safePath}`);
  if (!resolved.startsWith(DIST_DIR)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.statusCode = 404;
    res.end('Build output not found. Run npm run build first.');
    return;
  }

  const ext = path.extname(filePath);
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const enhancedRes = enhanceResponse(res);

  if (url.pathname === '/api/health') {
    await healthHandler(req, enhancedRes);
    return;
  }
  if (url.pathname === '/api/tutor') {
    await tutorHandler(req, enhancedRes);
    return;
  }
  if (url.pathname === '/api/sandbox') {
    await sandboxHandler(req, enhancedRes);
    return;
  }

  if (SERVE_DIST) {
    serveStatic(url.pathname, res);
    return;
  }

  enhancedRes.status(404).json({ ok: false, error: 'Route not found' });
});

server.listen(PORT, () => {
  console.log(
    `AI Learning Companion server listening on http://localhost:${PORT}${
      SERVE_DIST ? ' (serving dist/)' : ' (API mode)'
    }`
  );
});
