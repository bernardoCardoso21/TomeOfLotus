import { describe, expect, it } from 'vitest';
import { REPO, editorConfig } from '../src/lib/editorConfig';

describe('editorConfig', () => {
  it('null when either value is missing or blank', () => {
    expect(editorConfig({})).toBeNull();
    expect(editorConfig({ PUBLIC_EDITOR_AUTH_URL: 'https://auth.example' })).toBeNull();
    expect(editorConfig({ PUBLIC_EDITOR_CLIENT_ID: 'x' })).toBeNull();
    expect(editorConfig({ PUBLIC_EDITOR_AUTH_URL: '  ', PUBLIC_EDITOR_CLIENT_ID: 'x' })).toBeNull();
    expect(editorConfig({ PUBLIC_EDITOR_AUTH_URL: 'https://auth.example', PUBLIC_EDITOR_CLIENT_ID: '' })).toBeNull();
  });

  it('trims a trailing slash from the auth URL', () => {
    const config = editorConfig({ PUBLIC_EDITOR_AUTH_URL: 'https://auth.example/', PUBLIC_EDITOR_CLIENT_ID: 'x' });
    expect(config?.authUrl).toBe('https://auth.example');
    expect(config?.clientId).toBe('x');
  });

  it('uses the repo constants', () => {
    const config = editorConfig({ PUBLIC_EDITOR_AUTH_URL: 'https://auth.example', PUBLIC_EDITOR_CLIENT_ID: 'x' });
    expect(REPO).toEqual({ owner: 'bernardoCardoso21', repo: 'TomeOfLotus', branch: 'main' });
    expect(config?.repo).toEqual(REPO);
  });
});
