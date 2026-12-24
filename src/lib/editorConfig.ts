import type { RepoRef } from './githubRepo';

export interface EditorConfig {
  authUrl: string;
  clientId: string;
  repo: RepoRef;
}

export const REPO: RepoRef = { owner: 'bernardoCardoso21', repo: 'TomeOfLotus', branch: 'main' };

export function editorConfig(env: {
  PUBLIC_EDITOR_AUTH_URL?: string;
  PUBLIC_EDITOR_CLIENT_ID?: string;
}): EditorConfig | null {
  const authUrl = env.PUBLIC_EDITOR_AUTH_URL?.trim().replace(/\/+$/, '') ?? '';
  const clientId = env.PUBLIC_EDITOR_CLIENT_ID?.trim() ?? '';
  if (!authUrl || !clientId) return null;
  return { authUrl, clientId, repo: REPO };
}
