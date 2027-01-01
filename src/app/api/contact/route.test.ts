import { describe, it, expect } from 'vitest';
import { POST } from './route';

function makeReq(body: unknown, ip = '1.2.3.4') {
  return new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

describe('POST /api/contact', () => {
  it('returns 400 for invalid payload', async () => {
    const res = await POST(makeReq({ name: 'A', email: 'bad', message: 'short' }, '10.0.0.1'));
    expect(res.status).toBe(400);
  });
  it('returns ok for valid payload', async () => {
    const res = await POST(makeReq({ name: 'Jane Doe', email: 'jane@example.com', message: 'Hello there, this is a test message.' }, '10.0.0.2'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });
  it('returns ok for honeypot-triggered request', async () => {
    const res = await POST(makeReq({ name: 'Jane Doe', email: 'jane@example.com', message: 'Hello there, this is a test message.', website: 'spam' }, '10.0.0.3'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });
  it('returns 429 after rate limit exceeded', async () => {
    const ip = '10.0.0.4';
    for (let i = 0; i < 5; i++) {
      await POST(makeReq({ name: 'Jane Doe', email: 'jane@example.com', message: 'Hello there, this is a test message.' }, ip));
    }
    const res = await POST(makeReq({ name: 'Jane Doe', email: 'jane@example.com', message: 'Hello there, this is a test message.' }, ip));
    expect(res.status).toBe(429);
  });
});
