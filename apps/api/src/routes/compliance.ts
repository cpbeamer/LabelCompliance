import { FastifyPluginAsync } from 'fastify';
import { complianceCheckSchema, allergenCheckSchema } from '@label-compliance/shared';
import { checkCompliance } from '../services/compliance-checker';
import { checkAllergens } from '../services/allergen-detector';

const complianceRoutes: FastifyPluginAsync = async (fastify) => {
  // Check compliance
  fastify.post('/check', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = complianceCheckSchema.parse(request.body);

    let entity;
    if (data.recipeId) {
      entity = await fastify.prisma.recipe.findFirst({
        where: {
          id: data.recipeId,
          organizationId: request.user.organizationId,
        },
        include: {
          ingredients: {
            include: {
              ingredient: true,
            },
          },
        },
      });
    } else if (data.labelId) {
      entity = await fastify.prisma.label.findFirst({
        where: {
          id: data.labelId,
          organizationId: request.user.organizationId,
        },
        include: {
          recipe: {
            include: {
              ingredients: {
                include: {
                  ingredient: true,
                },
              },
            },
          },
          nutritionPanel: true,
        },
      });
    }

    if (!entity) {
      return reply.code(404).send({
        success: false,
        error: 'Entity not found',
      });
    }

    // Perform compliance check
    const result = await checkCompliance(entity, data.checkType);

    // Save compliance check
    const complianceCheck = await fastify.prisma.complianceCheck.create({
      data: {
        recipeId: data.recipeId,
        labelId: data.labelId,
        checkType: data.checkType,
        status: result.status,
        rulesChecked: result.rulesChecked as any,
        violations: result.violations as any,
        warnings: result.warnings as any,
      },
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'ComplianceCheck',
        entityId: complianceCheck.id,
        action: 'CREATE',
        metadata: { 
          checkType: data.checkType,
          status: result.status,
        },
      },
    });

    return reply.send({
      success: true,
      data: {
        ...complianceCheck,
        result,
      },
    });
  });

  // Check allergens
  fastify.post('/allergens/check', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = allergenCheckSchema.parse(request.body);

    const recipe = await fastify.prisma.recipe.findFirst({
      where: {
        id: data.recipeId,
        organizationId: request.user.organizationId,
      },
      include: {
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });

    if (!recipe) {
      return reply.code(404).send({
        success: false,
        error: 'Recipe not found',
      });
    }

    const result = await checkAllergens(recipe.ingredients);

    return reply.send({
      success: true,
      data: result,
    });
  });

  // Get compliance history
  fastify.get('/history', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { entityType, entityId, page = 1, pageSize = 20 } = request.query as any;

    const where: any = {};
    
    if (entityType === 'recipe' && entityId) {
      where.recipeId = entityId;
    } else if (entityType === 'label' && entityId) {
      where.labelId = entityId;
    }

    // Verify organization access
    if (entityId) {
      const hasAccess = await verifyOrganizationAccess(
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
    }

    const [checks, total] = await Promise.all([
      fastify.prisma.complianceCheck.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          recipe: true,
          label: true,
        },
        orderBy: {
          checkedAt: 'desc',
        },
      }),
      fastify.prisma.complianceCheck.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: checks,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  });
};

async function verifyOrganizationAccess(
  prisma: any,
  organizationId: string,
  entityType: string,
  entityId: string
): Promise<boolean> {
  if (entityType === 'recipe') {
    const recipe = await prisma.recipe.findFirst({
      where: { id: entityId, organizationId },
    });
    return !!recipe;
  } else if (entityType === 'label') {
    const label = await prisma.label.findFirst({
      where: { id: entityId, organizationId },
    });
    return !!label;
  }
  return false;
}

export default complianceRoutes;