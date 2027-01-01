import { describe, it, expect } from 'vitest';
import { POST } from './route';

function makeReq(body: unknown, ip = '1.2.3.4') {
  return new Request('http://localhost/api/admissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

const valid = {
  fullName: 'John Player',
  phone: '+923001234567',
  program: 'Batting Training',
  consent: true,
};

describe('POST /api/admissions', () => {
  it('returns 400 for missing required fields', async () => {
    const res = await POST(makeReq({ fullName: 'J' }, '20.0.0.1'));
    expect(res.status).toBe(400);
  });
  it('returns ok for valid inquiry', async () => {
    const res = await POST(makeReq(valid, '20.0.0.2'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });
  it('returns ok for honeypot-triggered request', async () => {
    const res = await POST(makeReq({ ...valid, website: 'bot' }, '20.0.0.3'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });
  it('returns 400 when consent is false', async () => {
    const res = await POST(makeReq({ ...valid, consent: false }, '20.0.0.4'));
    expect(res.status).toBe(400);
  });
});
