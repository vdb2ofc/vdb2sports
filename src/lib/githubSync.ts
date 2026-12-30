import type { User } from 'firebase/auth';
import type { UniverseData } from '../types/sports';

export interface GitHubSyncResult {
  ok: boolean;
  configured: boolean;
  commitUrl?: string;
  sha?: string;
  message?: string;
}

export interface GitHubSyncStatus {
  configured: boolean;
  repo: string;
  branch: string;
  error?: string;
}

function explainHttpError(status: number, fallback: string): string {
  if (status === 404 || status === 405) {
    return `A sincronização direta com o GitHub só está disponível no ambiente com servidor (Preview de desenvolvimento). Mesmo sem ela, todas as alterações continuam guardadas automaticamente na nuvem para todos os utilizadores.`;
  }
  if (status === 413) {
    return `Os dados do site são demasiado grandes para enviar de uma só vez (HTTP 413).`;
  }
  if (status === 401 || status === 403) {
    return `Acesso recusado pelo servidor (HTTP ${status}). Confirma se estás com a conta verificada vdb2sports1@gmail.com.`;
  }
  if (status === 502 || status === 503 || status === 504) {
    return `O servidor ou a API do GitHub não respondeu corretamente (HTTP ${status}).`;
  }
  return `${fallback} (HTTP ${status}).`;
}

export async function getGitHubSyncStatus(user: User): Promise<GitHubSyncStatus> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/github-sync/status', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { message?: string };
        return {
          configured: false,
          repo: 'vdb2ofc/vdb2sports',
          branch: 'main',
          error: data.message || explainHttpError(res.status, 'Não foi possível verificar o estado do GitHub'),
        };
      }
      return {
        configured: false,
        repo: 'vdb2ofc/vdb2sports',
        branch: 'main',
        error: explainHttpError(res.status, 'Não foi possível verificar o estado do GitHub'),
      };
    }
    if (!contentType.includes('application/json')) {
      return {
        configured: false,
        repo: 'vdb2ofc/vdb2sports',
        branch: 'main',
        error: 'Este endereço não tem o servidor de sincronização ativo (resposta inesperada).',
      };
    }
    return (await res.json()) as GitHubSyncStatus;
  } catch {
    return {
      configured: false,
      repo: 'vdb2ofc/vdb2sports',
      branch: 'main',
      error: 'Sem ligação ao servidor de sincronização GitHub.',
    };
  }
}

/**
 * Sends a snapshot of the official universe data to the server-side
 * `/api/github-sync` route, which commits it to GitHub using the server's
 * `GITHUB_TOKEN` secret (never exposed in the browser).
 */
export async function syncUniverseToGitHub(
  user: User,
  universe: UniverseData,
  reason = 'Atualização oficial VDB2 Sports'
): Promise<GitHubSyncResult> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/github-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        universe,
        message: reason,
      }),
    });

    const contentType = res.headers.get('content-type') || '';

    if (!res.ok) {
      if (contentType.includes('application/json')) {
        try {
          const data = (await res.json()) as { message?: string; configured?: boolean };
          if (data?.message) {
            return {
              ok: false,
              configured: data.configured ?? res.status !== 503,
              message: data.message,
            };
          }
        } catch {
          // Fall through to status explanation
        }
      }
      return {
        ok: false,
        configured: false,
        message: explainHttpError(res.status, 'Não foi possível sincronizar com o GitHub'),
      };
    }

    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        configured: false,
        message: 'Este endereço não tem o servidor de sincronização ativo (resposta inesperada).',
      };
    }

    return (await res.json()) as GitHubSyncResult;
  } catch {
    return {
      ok: false,
      configured: false,
      message: 'Sem ligação ao servidor de sincronização GitHub.',
    };
  }
}
