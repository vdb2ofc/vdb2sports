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
}

export async function getGitHubSyncStatus(user: User): Promise<GitHubSyncStatus | null> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/github-sync/status', {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as GitHubSyncStatus;
  } catch {
    return null;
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

    if (!res.ok) {
      let msg = 'Não foi possível sincronizar com o GitHub.';
      try {
        const data = (await res.json()) as { message?: string };
        if (data?.message) msg = data.message;
      } catch {
        // Ignore invalid JSON body
      }
      return { ok: false, configured: res.status !== 503, message: msg };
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
