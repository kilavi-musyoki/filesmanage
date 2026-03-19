import 'dotenv/config';
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL!);

async function clear() {
  const keys = await redis.keys('rl:login:*');
  if (keys.length === 0) {
    console.log('No login rate limit keys found — you may not be blocked');
  } else {
    await redis.del(...keys);
    console.log(`✅ Cleared ${keys.length} key(s):`, keys);
  }
  await redis.quit();
}

clear().catch(console.error);