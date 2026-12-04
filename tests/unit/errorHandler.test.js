import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { errorHandler, notFoundHandler } from '../../src/middleware/errorHandler.js';
import { AppError, ErrorCodes } from '../../src/utils/AppError.js';

function mockRes() {
  const res = { status: vi.fn(() => res), json: vi.fn(() => res) };
  return res;
}

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe('errorHandler', () => {
  it('serialises AppError into the standard envelope with its status', () => {
    const res = mockRes();
    errorHandler(new AppError(ErrorCodes.CHAT_NOT_MEMBER, 'Not a member', 403), { id: 'r1' }, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: { code: 'CHAT_NOT_MEMBER', message: 'Not a member' },
    });
  });

  it('never leaks internals of unexpected errors', () => {
    const res = mockRes();
    errorHandler(new Error('mongo connection string mongodb+srv://secret'), { id: 'r2' }, res);
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});

describe('notFoundHandler', () => {
  it('returns the same envelope shape for unknown routes', () => {
    const res = mockRes();
    notFoundHandler({ method: 'GET', originalUrl: '/nope' }, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json.mock.calls[0][0].error.code).toBe('NOT_FOUND');
  });
});
