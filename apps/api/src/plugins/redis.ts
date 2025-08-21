import fp from 'fastify-plugin';
import Redis from 'ioredis';
import { Queue } from 'bullmq';
import { FastifyPluginAsync } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis;
    queues: {
      nutrition: Queue;
      labelGeneration: Queue;
      compliance: Queue;
      registration: Queue;
    };
  }
}

const redisPlugin: FastifyPluginAsync = async (fastify) => {
  const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
  });

  const connection = {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
  };

  const queues = {
    nutrition: new Queue('nutrition', { connection }),
    labelGeneration: new Queue('label-generation', { connection }),
    compliance: new Queue('compliance', { connection }),
    registration: new Queue('registration', { connection }),
  };

  fastify.decorate('redis', redis);
  fastify.decorate('queues', queues);

  fastify.addHook('onClose', async () => {
    await redis.quit();
    await Promise.all(Object.values(queues).map(q => q.close()));
  });
};

export default fp(redisPlugin, {
  name: 'redis',
});