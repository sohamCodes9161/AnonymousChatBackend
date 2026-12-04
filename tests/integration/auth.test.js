import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { startTestDb, clearTestDb, stopTestDb } from '../helpers/db.js';
import { app } from '../../src/app.js';
import { RefreshToken } from '../../src/modules/auth/refreshToken.model.js';

const creds = { username: 'ada_lovelace', password: 'analytical-engine' };

// Pull "refreshToken=...." out of Set-Cookie so we can replay it by hand.
const refreshCookie = (res) =>
  (res.headers['set-cookie'] || []).find((c) => c.startsWith('refreshToken=')).split(';')[0];

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}); // expected 4xx logs
  await startTestDb();
});
afterAll(stopTestDb);
beforeEach(clearTestDb);

describe('POST /api/v1/auth/register', () => {
  it('creates the user, returns an access token and sets an httpOnly refresh cookie', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(creds);

    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user.username).toBe(creds.username);
    // the password hash must never reach the client
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
    expect(res.headers['set-cookie'].join(';')).toMatch(/refreshToken=.+HttpOnly/i);
  });

  it('rejects a duplicate username case-insensitively with 409', async () => {
    await request(app).post('/api/v1/auth/register').send(creds);
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...creds, username: 'ADA_LOVELACE' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('AUTH_USERNAME_TAKEN');
  });

  it('returns a 400 envelope for invalid input', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ username: 'x', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('stores only a hash of the refresh token', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(creds);
    const raw = refreshCookie(res).split('=')[1];
    const stored = await RefreshToken.findOne();
    expect(stored.tokenHash).not.toBe(raw);
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('POST /api/v1/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/v1/auth/register').send(creds);
  });

  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send(creds);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });

  it('gives the same error for a wrong password and an unknown user (no enumeration)', async () => {
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .send({ ...creds, password: 'not-the-password' });
    const unknownUser = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'ghost_user', password: 'whatever123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownUser.body);
  });

  it('locks the account after too many failures, even for the right password', async () => {
    for (let i = 0; i < 3; i++) {
      await request(app).post('/api/v1/auth/login').send({ ...creds, password: 'wrong-password' });
    }
    const res = await request(app).post('/api/v1/auth/login').send(creds);
    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('AUTH_ACCOUNT_LOCKED');
  });
});

describe('refresh-token rotation', () => {
  it('rotates the token on every refresh', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(creds);
    const first = refreshCookie(reg);

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', first);
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(refreshCookie(res)).not.toBe(first);
  });

  it('treats reuse of a rotated token as theft and revokes every session', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(creds);
    const stale = refreshCookie(reg);

    const rotated = await request(app).post('/api/v1/auth/refresh').set('Cookie', stale);
    const fresh = refreshCookie(rotated);

    // Attacker (or buggy client) replays the already-used token...
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', stale);
    expect(replay.status).toBe(401);

    // ...which kills the legitimate, newer token too.
    const afterRevoke = await request(app).post('/api/v1/auth/refresh').set('Cookie', fresh);
    expect(afterRevoke.status).toBe(401);
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(0);
  });

  it('logout revokes the token', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send(creds);
    const cookie = refreshCookie(reg);

    await request(app).post('/api/v1/auth/logout').set('Cookie', cookie).expect(200);
    await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie).expect(401);
  });
});

describe('protected routes', () => {
  it('rejects requests without a bearer token', async () => {
    const res = await request(app).get('/api/v1/chats');
    expect(res.status).toBe(401);
  });

  it('serves the health check and a JSON 404 for unknown routes', async () => {
    await request(app).get('/health').expect(200);
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
