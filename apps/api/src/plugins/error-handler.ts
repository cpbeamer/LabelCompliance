import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { ZodError } from 'zod';

const errorHandlerPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);

    if (error instanceof ZodError) {
      return reply.code(400).send({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }

    if (error.statusCode === 429) {
      return reply.code(429).send({
        success: false,
        error: 'Too many requests',
        message: 'Please try again later',
      });
    }

    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({
        success: false,
        error: error.message,
      });
    }

    // Default to 500
    return reply.code(500).send({
      success: false,
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  });
};

export default fp(errorHandlerPlugin, {
  name: 'error-handler',
});