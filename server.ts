import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'child_process';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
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

const MODERATOR_EMAIL = 'vdb2sports1@gmail.com';
const GITHUB_REPO_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const GITHUB_BRANCH_RE = /^[a-zA-Z0-9_.\-/]{1,80}$/;
const GITHUB_SNAPSHOT_PATH = 'public/assets/aistudio/universe_3ab3e465.json';

function readFirebaseApiKey(): string | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' && parsed.apiKey.length > 10 ? parsed.apiKey : null;
  } catch {
    return null;
  }
}

async function verifyPrincipalModeratorToken(authHeader?: string): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length < 40 || idToken.length > 8192) return false;
  const apiKey = readFirebaseApiKey();
  if (!apiKey) return false;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    return Boolean(u && u.email?.toLowerCase() === MODERATOR_EMAIL && u.emailVerified === true);
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.use('/api', (err: { status?: number; type?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        ok: false,
        configured: Boolean((process.env.GITHUB_TOKEN || '').trim()),
        message: 'Os dados do site excederam o limite de tamanho para envio ao GitHub (15 MB).',
      });
      return;
    }
    if (err?.type === 'entity.parse.failed' || err?.status === 400) {
      res.status(400).json({
        ok: false,
        configured: Boolean((process.env.GITHUB_TOKEN || '').trim()),
        message: 'Formato de dados inválido enviado ao servidor.',
      });
      return;
    }
    next(err);
  });

  // Relay health endpoint so the client knows if automatic server-side RTMP streaming is available
  app.get('/api/stream/health', (_req, res) => {
    res.json({
      ok: FFMPEG_AVAILABLE,
      ffmpeg: FFMPEG_AVAILABLE,
      activeStreams,
      maxConcurrentStreams: MAX_CONCURRENT_STREAMS,
    });
  });

  // Server-side GitHub auto-sync status (only principal moderator; never exposes token)
  app.get('/api/github-sync/status', async (req, res) => {
    const isMod = await verifyPrincipalModeratorToken(req.headers.authorization);
    if (!isMod) {
      res.status(403).json({
        configured: false,
        message: 'Apenas o Moderador Principal verificado pode consultar o estado do GitHub.',
      });
      return;
    }
    const token = (process.env.GITHUB_TOKEN || '').trim();
    const repo = (process.env.GITHUB_REPO || 'vdb2ofc/vdb2sports').trim();
    const branch = (process.env.GITHUB_BRANCH || 'main').trim();
    res.json({
      configured: Boolean(token),
      repo,
      branch,
    });
  });

  // Server-side GitHub auto-sync (only principal moderator verified via Firebase ID token)
  app.post('/api/github-sync', async (req, res) => {
    const isMod = await verifyPrincipalModeratorToken(req.headers.authorization);
    if (!isMod) {
      res.status(403).json({
        ok: false,
        configured: true,
        message: 'Apenas o Moderador Principal verificado pode sincronizar com o GitHub.',
      });
      return;
    }

    const token = (process.env.GITHUB_TOKEN || '').trim();
    const repo = (process.env.GITHUB_REPO || 'vdb2ofc/vdb2sports').trim();
    const branch = (process.env.GITHUB_BRANCH || 'main').trim();

    if (!token) {
      res.json({
        ok: false,
        configured: false,
        message: 'Segredo GITHUB_TOKEN ainda não detetado pelo servidor. Adiciona-o nos Segredos do projeto e reinicia a aplicação.',
      });
      return;
    }

    if (!GITHUB_REPO_RE.test(repo) || !GITHUB_BRANCH_RE.test(branch)) {
      res.status(400).json({
        ok: false,
        configured: true,
        message: 'Configuração GITHUB_REPO ou GITHUB_BRANCH inválida.',
      });
      return;
    }

    const body = req.body as { universe?: unknown; message?: unknown };
    if (!body || typeof body.universe !== 'object' || body.universe === null) {
      res.status(400).json({
        ok: false,
        configured: true,
        message: 'Dados do universo inválidos.',
      });
      return;
    }

    const commitMsg =
      typeof body.message === 'string' && body.message.trim().length > 0
        ? body.message.trim().slice(0, 120)
        : 'Atualização oficial VDB2 Sports';

    const apiUrl = `https://api.github.com/repos/${repo}/contents/${GITHUB_SNAPSHOT_PATH}`;
    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'VDB2-Sports-Sync',
      'X-GitHub-Api-Version': '2022-11-28',
    };

    try {
      let existingSha: string | undefined;
      const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
        headers: ghHeaders,
      });
      if (getRes.ok) {
        const existing = (await getRes.json()) as { sha?: string };
        existingSha = existing.sha;
      }

      const contentBase64 = Buffer.from(JSON.stringify(body.universe, null, 2), 'utf8').toString(
        'base64'
      );
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: { ...ghHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: commitMsg,
          content: contentBase64,
          branch,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });

      if (!putRes.ok) {
        const detail =
          putRes.status === 401
            ? 'O GITHUB_TOKEN está inválido ou expirado.'
            : putRes.status === 403
              ? 'O GITHUB_TOKEN não tem permissão "Contents: Read and write" para este repositório.'
              : putRes.status === 404
                ? `Repositório "${repo}" ou branch "${branch}" não encontrado (ou o token não tem acesso a ele).`
                : `GitHub recusou a atualização (HTTP ${putRes.status}).`;
        res.status(502).json({
          ok: false,
          configured: true,
          message: detail,
        });
        return;
      }

      const result = (await putRes.json()) as {
        commit?: { sha?: string; html_url?: string };
      };
      res.json({
        ok: true,
        configured: true,
        sha: result.commit?.sha,
        commitUrl: result.commit?.html_url,
        message: 'Alterações guardadas automaticamente no GitHub.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        message: 'Falha ao comunicar com a API do GitHub.',
      });
    }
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
