// Test-only environment. Real secrets never appear in tests or CI.
process.env.NODE_ENV = 'test';
process.env.mongoUrl ||= 'mongodb://127.0.0.1:27017/unused-in-tests';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.FRONTEND_URL = 'http://localhost:5173';
// Cheap argon2 so hashing doesn't dominate test time.
process.env.ARGON2_MEMORY_COST = '1024';
process.env.ARGON2_TIME_COST = '2';
process.env.LOGIN_MAX_ATTEMPTS = '3';
process.env.LOGIN_RATE_LIMIT_MAX = '1000'; // the route limiter shouldn't interfere
