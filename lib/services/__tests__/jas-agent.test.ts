import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildSystemPrompt,
  fetchSkills,
  type SkillIndexEntry,
} from '../jas-agent';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SKILL: SkillIndexEntry = {
  name: 'grant-repo-access',
  description: 'Grant a team or role access to a GitHub repository tracked by JAS',
  triggers: ['grant access to repo', 'give <team> access to <repo>'],
};

describe('buildSystemPrompt', () => {
  it('omits the skills section when there are no skills', () => {
    const prompt = buildSystemPrompt([]);
    expect(prompt).not.toContain('## Available Skills');
  });

  it('includes a skills section the model can act on', () => {
    const prompt = buildSystemPrompt([SKILL]);
    expect(prompt).toContain('## Available Skills');
    // Tells the model to fetch the full procedure before improvising.
    expect(prompt).toContain('get-skill');
    expect(prompt).toContain('grant-repo-access');
    expect(prompt).toContain(SKILL.description);
    // Triggers are joined so the model can match phrasing.
    expect(prompt).toContain('grant access to repo; give <team> access to <repo>');
  });

  it('keeps the base infrastructure-assistant instructions', () => {
    const prompt = buildSystemPrompt([SKILL]);
    expect(prompt).toContain('platform infrastructure assistant for JAS');
  });

  it('does not tell the agent to confirm before PR-creating writes', () => {
    const prompt = buildSystemPrompt([SKILL]);
    // The skill says open the PR directly; the prompt must not contradict it.
    expect(prompt).not.toContain('Always confirm with the user before making any write operation');
  });
});

describe('fetchSkills', () => {
  it('fetches the skills index with the service key and frontend client type', async () => {
    let capturedUrl: string | undefined;
    let capturedHeaders: Headers | undefined;
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      capturedUrl = url;
      capturedHeaders = new Headers(init?.headers);
      return Promise.resolve(
        new Response(JSON.stringify({ skills: [SKILL] }), { status: 200 })
      );
    });

    const skills = await fetchSkills();

    expect(skills).toEqual([SKILL]);
    expect(capturedUrl).toContain('/api/v1/skills');
    expect(capturedHeaders?.get('x-client-type')).toBe('frontend');
    expect(capturedHeaders?.get('authorization')).toMatch(/^Bearer/);
  });

  it('returns an empty list when the API call fails (non-fatal)', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(new Response('nope', { status: 500 }))
    );
    await expect(fetchSkills()).resolves.toEqual([]);
  });

  it('returns an empty list when fetch throws', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('network down')));
    await expect(fetchSkills()).resolves.toEqual([]);
  });
});
