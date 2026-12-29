import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'child_process';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Strict security allowlists for YouTube Live RTMP relay (zero SSRF / zero shell injection)
const ALLOWED_RTMP_PREFIXES = [
  'rtmp://a.rtmp.youtube.com/live2',
  'rtmps://a.rtmps.youtube.com/live2',
  'rtmp://b.rtmp.youtube.com/live2',
  'rtmps://b.rtmps.youtube.com/live2',
];
const STREAM_KEY_RE = /^[a-zA-Z0-9_-]{8,120}$/;
const MAX_CONCURRENT_STREAMS = 2;

let activeStreams = 0;

function hasFfmpeg(): boolean {
  try {
    const res = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return res.status === 0;
  } catch {
    return false;
  }
}

const FFMPEG_AVAILABLE = hasFfmpeg();

async function verifyYouTubeAccessToken(accessToken: string): Promise<boolean> {
  if (!accessToken || accessToken.length < 20 || accessToken.length > 4096) return false;
  try {
    const res = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    return res.ok;
  } catch {
    return false;
  }
}

function validateRtmpTarget(rtmpUrl: string, streamKey: string): string | null {
  if (typeof rtmpUrl !== 'string' || typeof streamKey !== 'string') return null;
  const trimmedUrl = rtmpUrl.trim().replace(/\/+$/, '');
  const trimmedKey = streamKey.trim();
  if (!ALLOWED_RTMP_PREFIXES.includes(trimmedUrl)) return null;
  if (!STREAM_KEY_RE.test(trimmedKey)) return null;
  return `${trimmedUrl}/${trimmedKey}`;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();

  // Relay health endpoint so the client knows if automatic server-side RTMP streaming is available
  app.get('/api/stream/health', (_req, res) => {
    res.json({
      ok: FFMPEG_AVAILABLE,
      ffmpeg: FFMPEG_AVAILABLE,
      activeStreams,
      maxConcurrentStreams: MAX_CONCURRENT_STREAMS,
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/api/stream' });

  wss.on('connection', (ws) => {
    let ffmpegProc: ChildProcessWithoutNullStreams | null = null;
    let started = false;
    let counted = false;

    const cleanup = () => {
      if (ffmpegProc) {
        const proc = ffmpegProc;
        ffmpegProc = null;
        try {
          if (!proc.stdin.destroyed) proc.stdin.end();
        } catch {
          // ignore
        }
        setTimeout(() => {
          try {
            if (!proc.killed) proc.kill('SIGTERM');
          } catch {
            // ignore
          }
        }, 1200);
      }
      if (counted) {
        counted = false;
        activeStreams = Math.max(0, activeStreams - 1);
      }
    };

    ws.on('message', async (data, isBinary) => {
      if (!started && !isBinary) {
        let msg: {
          type?: string;
          rtmpUrl?: string;
          streamKey?: string;
          accessToken?: string;
        };
        try {
          msg = JSON.parse(data.toString());
        } catch {
          sendJson(ws, { type: 'error', message: 'Pedido de transmissão inválido.' });
          ws.close();
          return;
        }
        if (msg.type !== 'start') {
          sendJson(ws, { type: 'error', message: 'Comando inicial inválido.' });
          ws.close();
          return;
        }
        if (!FFMPEG_AVAILABLE) {
          sendJson(ws, { type: 'error', message: 'FFmpeg indisponível neste servidor.' });
          ws.close();
          return;
        }
        if (activeStreams >= MAX_CONCURRENT_STREAMS) {
          sendJson(ws, { type: 'error', message: 'Limite de transmissões simultâneas atingido.' });
          ws.close();
          return;
        }

        const target = validateRtmpTarget(msg.rtmpUrl || '', msg.streamKey || '');
        if (!target) {
          sendJson(ws, { type: 'error', message: 'Destino RTMP do YouTube inválido.' });
          ws.close();
          return;
        }

        const tokenOk = await verifyYouTubeAccessToken(msg.accessToken || '');
        if (!tokenOk) {
          sendJson(ws, { type: 'error', message: 'Autorização do YouTube inválida ou expirada.' });
          ws.close();
          return;
        }

        started = true;
        activeStreams++;
        counted = true;

        const args = [
          '-loglevel', 'warning',
          '-i', 'pipe:0',
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-tune', 'zerolatency',
          '-pix_fmt', 'yuv420p',
          '-b:v', '2500k',
          '-maxrate', '2500k',
          '-bufsize', '5000k',
          '-g', '60',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-ar', '44100',
          '-f', 'flv',
          target,
        ];

        try {
          const proc = spawn('ffmpeg', args, { shell: false });
          ffmpegProc = proc;

          proc.stderr.on('data', (chunk) => {
            const line = chunk.toString().trim();
            if (line) console.warn('[youtube-relay]', line);
          });

          proc.on('close', (code) => {
            sendJson(ws, { type: 'stopped', code });
            cleanup();
          });

          proc.on('error', (err) => {
            console.error('[youtube-relay] spawn error:', err.message);
            sendJson(ws, { type: 'error', message: 'Erro ao iniciar codificador de transmissão.' });
            cleanup();
          });

          sendJson(ws, { type: 'ready' });
        } catch {
          sendJson(ws, { type: 'error', message: 'Não foi possível iniciar o relay RTMP.' });
          cleanup();
          ws.close();
        }
        return;
      }

      if (!isBinary && data.toString().includes('"stop"')) {
        cleanup();
        ws.close();
        return;
      }

      if (isBinary && ffmpegProc && !ffmpegProc.stdin.destroyed && ffmpegProc.stdin.writable) {
        try {
          ffmpegProc.stdin.write(data as Buffer);
        } catch {
          cleanup();
        }
      }
    });

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VDB2 Sports server running on http://localhost:${PORT} (ffmpeg relay: ${FFMPEG_AVAILABLE ? 'ready' : 'unavailable'})`);
  });
}

void startServer();
