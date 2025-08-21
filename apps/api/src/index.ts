import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import jwt from '@fastify/jwt';
import { authPlugin } from './plugins/auth';
import { prismaPlugin } from './plugins/prisma';
import { redisPlugin } from './plugins/redis';
import { errorHandler } from './plugins/error-handler';
import authRoutes from './routes/auth';
import recipesRoutes from './routes/recipes';
import nutritionRoutes from './routes/nutrition';
import labelsRoutes from './routes/labels';
import complianceRoutes from './routes/compliance';
import registrationsRoutes from './routes/registrations';
import auditRoutes from './routes/audit';

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    transport:
      process.env.NODE_ENV === 'development'
        ? {
            target: 'pino-pretty',
            options: {
              translateTime: 'HH:MM:ss Z',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
  },
});

async function start() {
  try {
    // Register plugins
    await server.register(helmet, {
      contentSecurityPolicy: false,
    });

    await server.register(cors, {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
    });

    await server.register(rateLimit, {
      max: 100,
      timeWindow: '1 minute',
    });

    await server.register(multipart, {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
    });

    await server.register(jwt, {
      secret: process.env.JWT_SECRET || 'change-this-secret',
    });

    // Custom plugins
    await server.register(prismaPlugin);
    await server.register(redisPlugin);
    await server.register(authPlugin);
    await server.register(errorHandler);

    // Routes
    await server.register(authRoutes, { prefix: '/api/auth' });
    await server.register(recipesRoutes, { prefix: '/api/recipes' });
    await server.register(nutritionRoutes, { prefix: '/api/nutrition' });
    await server.register(labelsRoutes, { prefix: '/api/labels' });
    await server.register(complianceRoutes, { prefix: '/api/compliance' });
    await server.register(registrationsRoutes, { prefix: '/api/registrations' });
    await server.register(auditRoutes, { prefix: '/api/audit' });

    // Health check
    server.get('/health', async () => {
      return { status: 'ok', timestamp: new Date().toISOString() };
    });

    const port = parseInt(process.env.PORT || '3001', 10);
    const host = process.env.HOST || '0.0.0.0';

    await server.listen({ port, host });
    
    console.log(`🚀 Server running at http://${host}:${port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

start();