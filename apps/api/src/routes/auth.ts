import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { loginSchema, registerSchema } from '@label-compliance/shared';
import { UserRole } from '@label-compliance/database';

const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Register
  fastify.post('/register', async (request, reply) => {
    const data = registerSchema.parse(request.body);

    // Check if user exists
    const existingUser = await fastify.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      return reply.code(400).send({
        success: false,
        error: 'User already exists',
      });
    }

    // Create organization and user
    const passwordHash = await bcrypt.hash(data.password, 10);

    const organization = await fastify.prisma.organization.create({
      data: {
        name: data.organizationName,
        address: data.organizationAddress,
        phone: data.organizationPhone,
        email: data.organizationEmail,
        users: {
          create: {
            email: data.email,
            passwordHash,
            firstName: data.firstName,
            lastName: data.lastName,
            role: UserRole.PRODUCER,
          },
        },
      },
      include: {
        users: true,
      },
    });

    const user = organization.users[0];
    const token = fastify.jwt.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
      organizationId: organization.id,
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: user.id,
        entityType: 'User',
        entityId: user.id,
        action: 'CREATE',
        metadata: { type: 'registration' },
      },
    });

    return reply.send({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          organizationId: organization.id,
        },
      },
    });
  });

  // Login
  fastify.post('/login', async (request, reply) => {
    const data = loginSchema.parse(request.body);

    const user = await fastify.prisma.user.findUnique({
      where: { email: data.email },
      include: { organization: true },
    });

    if (!user || !user.isActive) {
      return reply.code(401).send({
        success: false,
        error: 'Invalid credentials',
      });
    }

    const validPassword = await bcrypt.compare(data.password, user.passwordHash);
    if (!validPassword) {
      return reply.code(401).send({
        success: false,
        error: 'Invalid credentials',
      });
    }

    const token = fastify.jwt.sign({
      userId: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        entityType: 'User',
        entityId: user.id,
        action: 'LOGIN',
        metadata: { timestamp: new Date().toISOString() },
      },
    });

    return reply.send({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          organizationId: user.organizationId,
          organization: {
            id: user.organization.id,
            name: user.organization.name,
          },
        },
      },
    });
  });

  // Get current user
  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.user.userId },
      include: { organization: true },
    });

    if (!user) {
      return reply.code(404).send({
        success: false,
        error: 'User not found',
      });
    }

    return reply.send({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
        },
      },
    });
  });

  // Refresh token
  fastify.post('/refresh', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const token = fastify.jwt.sign({
      userId: request.user.userId,
      email: request.user.email,
      role: request.user.role,
      organizationId: request.user.organizationId,
    });

    return reply.send({
      success: true,
      data: { token },
    });
  });
};

export default authRoutes;