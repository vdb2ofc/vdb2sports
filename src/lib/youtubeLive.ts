import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { auth } from './firebase';

export const YOUTUBE_SCOPES = ['https://www.googleapis.com/auth/youtube'] as const;

export interface YouTubeChannelInfo {
  id: string;
  title: string;
  customUrl?: string;
  avatarUrl?: string;
}

export interface YouTubeLiveSession {
  broadcastId: string;
  streamId: string;
  watchUrl: string;
  studioUrl: string;
  rtmpUrl: string;
  streamKey: string;
  privacyStatus: 'public' | 'unlisted' | 'private';
  status: 'ready' | 'testing' | 'live' | 'complete';
}

// In-memory token cache ONLY — never persisted to localStorage or sessionStorage!
let cachedYouTubeToken: string | null = null;
let cachedChannel: YouTubeChannelInfo | null = null;

// Automatically clear in-memory YouTube token whenever Firebase user signs out
onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedYouTubeToken = null;
    cachedChannel = null;
  }
});

export function getCachedYouTubeToken(): string | null {
  return cachedYouTubeToken;
}

export function getCachedYouTubeChannel(): YouTubeChannelInfo | null {
  return cachedChannel;
}

export function clearYouTubeConnection(): void {
  cachedYouTubeToken = null;
  cachedChannel = null;
}

export async function connectYouTubeAccount(): Promise<{
  user: User;
  accessToken: string;
  channel: YouTubeChannelInfo;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  YOUTUBE_SCOPES.forEach((s) => provider.addScope(s));

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Não foi possível obter autorização do YouTube. Tenta novamente.');
  }

  cachedYouTubeToken = credential.accessToken;
  const channel = await fetchMyYouTubeChannel(credential.accessToken);
  cachedChannel = channel;

  return {
    user: result.user,
    accessToken: credential.accessToken,
    channel,
  };
}

export async function fetchMyYouTubeChannel(accessToken: string): Promise<YouTubeChannelInfo> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      res.status === 401
        ? 'Sessão do YouTube expirada. Liga a conta novamente.'
        : `Erro ao consultar canal do YouTube (${res.status}). ${errText.slice(0, 120)}`
    );
  }
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        customUrl?: string;
        thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
      };
    }>;
  };
  const ch = data.items?.[0];
  if (!ch) {
    throw new Error(
      'Esta conta Google não tem um canal do YouTube ativo. Cria um canal no YouTube primeiro.'
    );
  }
  return {
    id: ch.id,
    title: ch.snippet?.title || 'Canal YouTube',
    customUrl: ch.snippet?.customUrl,
    avatarUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url,
  };
}

export async function createYouTubeLiveSession(
  accessToken: string,
  params: {
    title: string;
    description: string;
    privacyStatus: 'public' | 'unlisted' | 'private';
  }
): Promise<YouTubeLiveSession> {
  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  // 1) Create the Live Broadcast
  const scheduledStartTime = new Date(Date.now() + 2000).toISOString();
  const broadcastRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status,contentDetails',
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        snippet: {
          title: params.title.slice(0, 95),
          description: params.description.slice(0, 480),
          scheduledStartTime,
        },
        status: {
          privacyStatus: params.privacyStatus,
          selfDeclaredMadeForKids: false,
        },
        contentDetails: {
          enableAutoStart: true,
          enableAutoStop: true,
          enableDvr: true,
          latencyPreference: 'ultraLow',
          monitorStream: {
            enableMonitorStream: false,
          },
        },
      }),
    }
  );
  if (!broadcastRes.ok) {
    const errBody = await broadcastRes.text().catch(() => '');
    if (errBody.includes('liveStreamingNotEnabled')) {
      throw new Error(
        'As transmissões ao vivo ainda não estão ativadas neste canal do YouTube. Ativa-as no YouTube Studio (pode levar até 24h na primeira vez).'
      );
    }
    throw new Error(
      `Falha ao criar transmissão no YouTube (${broadcastRes.status}). Verifica se o canal tem permissão para lives.`
    );
  }
  const broadcastData = (await broadcastRes.json()) as { id: string };
  const broadcastId = broadcastData.id;

  // 2) Create the RTMP Ingestion Stream (720p30)
  const streamRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveStreams?part=snippet,cdn,contentDetails',
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        snippet: {
          title: `VDB2 Sports · ${params.title.slice(0, 60)}`,
        },
        cdn: {
          frameRate: '30fps',
          ingestionType: 'rtmp',
          resolution: '720p',
        },
        contentDetails: {
          isReusable: false,
        },
      }),
    }
  );
  if (!streamRes.ok) {
    throw new Error(`Falha ao criar fluxo RTMP no YouTube (${streamRes.status}).`);
  }
  const streamData = (await streamRes.json()) as {
    id: string;
    cdn?: {
      ingestionInfo?: {
        ingestionAddress?: string;
        streamName?: string;
      };
    };
  };
  const streamId = streamData.id;
  const rtmpUrl = streamData.cdn?.ingestionInfo?.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2';
  const streamKey = streamData.cdn?.ingestionInfo?.streamName || '';

  if (!streamKey) {
    throw new Error('O YouTube não devolveu a chave de transmissão (stream key).');
  }

  // 3) Bind Broadcast to Stream
  const bindRes = await fetch(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?id=${encodeURIComponent(broadcastId)}&part=id,contentDetails&streamId=${encodeURIComponent(streamId)}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!bindRes.ok) {
    throw new Error(`Falha ao associar o vídeo ao direto do YouTube (${bindRes.status}).`);
  }

  return {
    broadcastId,
    streamId,
    watchUrl: `https://www.youtube.com/watch?v=${broadcastId}`,
    studioUrl: `https://studio.youtube.com/video/${broadcastId}/livestreaming`,
    rtmpUrl,
    streamKey,
    privacyStatus: params.privacyStatus,
    status: 'ready',
  };
}

export async function transitionYouTubeBroadcast(
  accessToken: string,
  broadcastId: string,
  broadcastStatus: 'testing' | 'live' | 'complete'
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/transition?broadcastStatus=${encodeURIComponent(broadcastStatus)}&id=${encodeURIComponent(broadcastId)}&part=id,status`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    // Non-fatal in auto-start/auto-stop mode — caller handles gracefully
    const txt = await res.text().catch(() => '');
    throw new Error(`Transição para "${broadcastStatus}" falhou (${res.status}): ${txt.slice(0, 120)}`);
  }
}

export async function checkStreamRelayHealth(): Promise<{ available: boolean; ffmpeg: boolean }> {
  try {
    const res = await fetch('/api/stream/health', { method: 'GET' });
    if (!res.ok) return { available: false, ffmpeg: false };
    const data = (await res.json()) as { ok?: boolean; ffmpeg?: boolean };
    return { available: Boolean(data.ok), ffmpeg: Boolean(data.ffmpeg) };
  } catch {
    return { available: false, ffmpeg: false };
  }
}

export function buildStreamWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/stream`;
}
