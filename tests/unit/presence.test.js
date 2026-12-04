import { describe, it, expect, beforeEach } from 'vitest';
import { addConnection, removeConnection, isOnline } from '../../src/sockets/presence.js';

// presence.js keeps module-level state, so each test uses its own user id.
let n = 0;
let user;
beforeEach(() => {
  user = `user-${++n}`;
});

describe('multi-device presence', () => {
  it('reports the first connection as "just came online"', () => {
    expect(isOnline(user)).toBe(false);
    expect(addConnection(user, 's1')).toBe(true);
    expect(isOnline(user)).toBe(true);
  });

  it('does not re-announce when a second tab/device connects', () => {
    addConnection(user, 's1');
    expect(addConnection(user, 's2')).toBe(false);
  });

  it('stays online until the LAST socket disconnects', () => {
    addConnection(user, 's1');
    addConnection(user, 's2');
    expect(removeConnection(user, 's1')).toBe(false);
    expect(isOnline(user)).toBe(true);
    expect(removeConnection(user, 's2')).toBe(true);
    expect(isOnline(user)).toBe(false);
  });

  it('ignores removal for a user who was never connected', () => {
    expect(removeConnection('nobody', 'sX')).toBe(false);
  });
});
