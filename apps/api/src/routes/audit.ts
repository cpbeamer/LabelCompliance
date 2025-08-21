import { FastifyPluginAsync } from 'fastify';

const auditRoutes: FastifyPluginAsync = async (fastify) => {
  // Get audit logs
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { 
      page = 1, 
      pageSize = 50, 
      entityType, 
      entityId, 
      userId,
      action,
      startDate,
      endDate 
    } = request.query as any;

    const where: any = {
      organizationId: request.user.organizationId,
    };

    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    if (userId) where.userId = userId;
    if (action) where.action = action;
    
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate);
      if (endDate) where.timestamp.lte = new Date(endDate);
    }

    const [logs, total] = await Promise.all([
      fastify.prisma.auditLog.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
        orderBy: {
          timestamp: 'desc',
        },
      }),
      fastify.prisma.auditLog.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: logs,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  });

  // Get audit logs for specific entity
  fastify.get('/:entityType/:entityId', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { entityType, entityId } = request.params as any;

    // Verify organization access to entity
    const hasAccess = await verifyEntityAccess(
      fastify.prisma,
      request.user.organizationId,
      entityType,
      entityId
    );

    if (!hasAccess) {
      return reply.code(403).send({
        success: false,
        error: 'Access denied',
      });
    }

    const logs = await fastify.prisma.auditLog.findMany({
      where: {
        organizationId: request.user.organizationId,
        entityType,
        entityId,
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: {
        timestamp: 'desc',
      },
    });

    return reply.send({
      success: true,
      data: logs,
    });
  });

  // Export audit logs
  fastify.get('/export', {
    preHandler: [fastify.authenticate, fastify.authorize(['AUDITOR', 'ADMIN'])],
  }, async (request, reply) => {
    const { entityType, entityId, startDate, endDate } = request.query as any;

    const where: any = {
      organizationId: request.user.organizationId,
    };

    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate);
      if (endDate) where.timestamp.lte = new Date(endDate);
    }

    const logs = await fastify.prisma.auditLog.findMany({
      where,
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        organization: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        timestamp: 'desc',
      },
    });

    // Format as evidence pack
    const evidencePack = {
      exportDate: new Date().toISOString(),
      organization: logs[0]?.organization?.name || 'Unknown',
      totalRecords: logs.length,
      dateRange: {
        from: startDate || logs[logs.length - 1]?.timestamp,
        to: endDate || logs[0]?.timestamp,
      },
      logs: logs.map(log => ({
        timestamp: log.timestamp,
        user: `${log.user.firstName} ${log.user.lastName} (${log.user.email})`,
        entityType: log.entityType,
        entityId: log.entityId,
        action: log.action,
        changes: log.changes,
        metadata: log.metadata,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
      })),
    };

    // Create audit log for export
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'AuditExport',
        entityId: 'export',
        action: 'EXPORT',
        metadata: { 
          recordCount: logs.length,
          filters: { entityType, entityId, startDate, endDate },
        },
      },
    });

    return reply
      .header('Content-Type', 'application/json')
      .header('Content-Disposition', `attachment; filename="audit-export-${Date.now()}.json"`)
      .send(evidencePack);
  });
};

async function verifyEntityAccess(
  prisma: any,
  organizationId: string,
  entityType: string,
  entityId: string
): Promise<boolean> {
  const typeMap: Record<string, string> = {
    Recipe: 'recipe',
    Label: 'label',
    Registration: 'registration',
    User: 'user',
  };

  const modelName = typeMap[entityType];
  if (!modelName) return false;

  try {
    const entity = await prisma[modelName].findFirst({
      where: { 
        id: entityId, 
        organizationId,
      },
    });
    return !!entity;
  } catch {
    return false;
  }
}

export default auditRoutes;