import Redis from 'ioredis';
import { config } from './index';

const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: null, // Must be null for rate-limiter-flexible compatibility
  retryStrategy(times: number) {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err.message);
});

redis.on('connect', () => {
  console.log('Redis connected');
});

export default redis;
