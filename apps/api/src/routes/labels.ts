import { FastifyPluginAsync } from 'fastify';
import { generateLabelSchema } from '@label-compliance/shared';
import { generateLabel } from '../services/label-generator';

const labelsRoutes: FastifyPluginAsync = async (fastify) => {
  // Generate label
  fastify.post('/generate', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = generateLabelSchema.parse(request.body);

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
          orderBy: {
            orderIndex: 'asc',
          },
        },
        nutritionPanels: {
          orderBy: {
            calculatedAt: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!recipe) {
      return reply.code(404).send({
        success: false,
        error: 'Recipe not found',
      });
    }

    // Get or use specified nutrition panel
    let nutritionPanel;
    if (data.nutritionPanelId) {
      nutritionPanel = await fastify.prisma.nutritionPanel.findFirst({
        where: {
          id: data.nutritionPanelId,
          recipeId: recipe.id,
        },
      });
    } else {
      nutritionPanel = recipe.nutritionPanels[0];
    }

    if (!nutritionPanel) {
      return reply.code(400).send({
        success: false,
        error: 'No nutrition panel found for recipe',
      });
    }

    // Generate label files
    const labelResult = await generateLabel({
      recipe,
      nutritionPanel,
      productName: data.productName,
      brandName: data.brandName,
      netQuantity: data.netQuantity,
      distributorInfo: data.distributorInfo,
    });

    // Save label
    const label = await fastify.prisma.label.create({
      data: {
        recipeId: recipe.id,
        nutritionPanelId: nutritionPanel.id,
        organizationId: request.user.organizationId,
        createdById: request.user.userId,
        name: `${data.productName} - ${new Date().toISOString().split('T')[0]}`,
        productName: data.productName,
        brandName: data.brandName,
        netQuantity: data.netQuantity,
        ingredientList: labelResult.ingredientList,
        allergenStatement: labelResult.allergenStatement,
        nutritionFactsUrl: labelResult.nutritionFactsUrl,
        labelPdfUrl: labelResult.labelPdfUrl,
        labelSvgUrl: labelResult.labelSvgUrl,
      },
    });

    // Queue compliance check
    await fastify.queues.compliance.add('check', {
      labelId: label.id,
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Label',
        entityId: label.id,
        action: 'CREATE',
        metadata: { productName: data.productName },
      },
    });

    return reply.send({
      success: true,
      data: label,
    });
  });

  // Get all labels
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { page = 1, pageSize = 20, recipeId } = request.query as any;

    const where = {
      organizationId: request.user.organizationId,
      ...(recipeId && { recipeId }),
    };

    const [labels, total] = await Promise.all([
      fastify.prisma.label.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          recipe: true,
          createdBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      fastify.prisma.label.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: labels,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  });

  // Get single label
  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const label = await fastify.prisma.label.findFirst({
      where: {
        id,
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
        complianceChecks: {
          orderBy: {
            checkedAt: 'desc',
          },
          take: 1,
        },
        registrations: true,
      },
    });

    if (!label) {
      return reply.code(404).send({
        success: false,
        error: 'Label not found',
      });
    }

    return reply.send({
      success: true,
      data: label,
    });
  });

  // Approve label
  fastify.post('/:id/approve', {
    preHandler: [fastify.authenticate, fastify.authorize(['QA_CONSULTANT', 'ADMIN'])],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const label = await fastify.prisma.label.findFirst({
      where: {
        id,
        organizationId: request.user.organizationId,
      },
    });

    if (!label) {
      return reply.code(404).send({
        success: false,
        error: 'Label not found',
      });
    }

    const updatedLabel = await fastify.prisma.label.update({
      where: { id },
      data: {
        isApproved: true,
        approvedAt: new Date(),
      },
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Label',
        entityId: label.id,
        action: 'APPROVE',
      },
    });

    return reply.send({
      success: true,
      data: updatedLabel,
    });
  });
};

export default labelsRoutes;