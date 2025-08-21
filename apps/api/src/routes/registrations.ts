import { FastifyPluginAsync } from 'fastify';
import { submitRegistrationSchema } from '@label-compliance/shared';
import { FilingStatus } from '@label-compliance/database';

const registrationsRoutes: FastifyPluginAsync = async (fastify) => {
  // Submit registration
  fastify.post('/submit', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = submitRegistrationSchema.parse(request.body);

    const label = await fastify.prisma.label.findFirst({
      where: {
        id: data.labelId,
        organizationId: request.user.organizationId,
      },
      include: {
        recipe: true,
        complianceChecks: {
          where: {
            status: 'PASSED',
          },
          orderBy: {
            checkedAt: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!label) {
      return reply.code(404).send({
        success: false,
        error: 'Label not found',
      });
    }

    if (!label.isApproved) {
      return reply.code(400).send({
        success: false,
        error: 'Label must be approved before registration',
      });
    }

    if (label.complianceChecks.length === 0) {
      return reply.code(400).send({
        success: false,
        error: 'Label must pass compliance check before registration',
      });
    }

    // Create registration
    const registration = await fastify.prisma.registration.create({
      data: {
        labelId: label.id,
        organizationId: request.user.organizationId,
        registrationType: data.registrationType,
        status: FilingStatus.PENDING,
      },
    });

    // Queue registration submission
    await fastify.queues.registration.add('submit', {
      registrationId: registration.id,
      type: data.registrationType,
      additionalInfo: data.additionalInfo,
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Registration',
        entityId: registration.id,
        action: 'CREATE',
        metadata: { 
          registrationType: data.registrationType,
          labelId: label.id,
        },
      },
    });

    return reply.send({
      success: true,
      data: registration,
    });
  });

  // Get all registrations
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { page = 1, pageSize = 20, status } = request.query as any;

    const where = {
      organizationId: request.user.organizationId,
      ...(status && { status }),
    };

    const [registrations, total] = await Promise.all([
      fastify.prisma.registration.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          label: {
            include: {
              recipe: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      fastify.prisma.registration.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: registrations,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  });

  // Get single registration
  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const registration = await fastify.prisma.registration.findFirst({
      where: {
        id,
        organizationId: request.user.organizationId,
      },
      include: {
        label: {
          include: {
            recipe: true,
            nutritionPanel: true,
          },
        },
      },
    });

    if (!registration) {
      return reply.code(404).send({
        success: false,
        error: 'Registration not found',
      });
    }

    return reply.send({
      success: true,
      data: registration,
    });
  });

  // Check registration status
  fastify.get('/:id/status', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const registration = await fastify.prisma.registration.findFirst({
      where: {
        id,
        organizationId: request.user.organizationId,
      },
    });

    if (!registration) {
      return reply.code(404).send({
        success: false,
        error: 'Registration not found',
      });
    }

    // In production, this would check with actual FDA/USDA APIs
    // For now, return the current status
    return reply.send({
      success: true,
      data: {
        status: registration.status,
        confirmationNumber: registration.confirmationNumber,
        submittedAt: registration.submittedAt,
        expiresAt: registration.expiresAt,
      },
    });
  });
};

export default registrationsRoutes;