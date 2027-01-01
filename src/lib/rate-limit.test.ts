import { describe, it, expect } from 'vitest';
import { rateLimit } from './rate-limit';

describe('rateLimit', () => {
  it('allows first request', () => {
    const r = rateLimit('rl-1', 3, 60_000);
    expect(r.ok).toBe(true);
    expect(r.remaining).toBe(2);
  });
  it('blocks after limit reached', () => {
    const key = 'rl-2';
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);
    const r = rateLimit(key, 2, 60_000);
    expect(r.ok).toBe(false);
    expect(r.remaining).toBe(0);
  });
});
