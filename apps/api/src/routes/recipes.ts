import { FastifyPluginAsync } from 'fastify';
import { createRecipeSchema } from '@label-compliance/shared';
import { RecipeStatus } from '@label-compliance/database';
import { parseRecipe } from '../services/recipe-parser';
import { processIngredients } from '../services/ingredient-processor';

const recipesRoutes: FastifyPluginAsync = async (fastify) => {
  // Get all recipes for organization
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { page = 1, pageSize = 20, status } = request.query as any;

    const where = {
      organizationId: request.user.organizationId,
      ...(status && { status }),
    };

    const [recipes, total] = await Promise.all([
      fastify.prisma.recipe.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          createdBy: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          ingredients: {
            include: {
              ingredient: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      fastify.prisma.recipe.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: recipes,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  });

  // Get single recipe
  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const recipe = await fastify.prisma.recipe.findFirst({
      where: {
        id,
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
        labels: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 5,
        },
      },
    });

    if (!recipe) {
      return reply.code(404).send({
        success: false,
        error: 'Recipe not found',
      });
    }

    return reply.send({
      success: true,
      data: recipe,
    });
  });

  // Create recipe
  fastify.post('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = createRecipeSchema.parse(request.body);

    // Parse recipe
    const parseResult = await parseRecipe(data.rawRecipe);
    
    if (parseResult.errors && parseResult.errors.length > 0) {
      return reply.code(400).send({
        success: false,
        error: 'Failed to parse recipe',
        details: parseResult.errors,
      });
    }

    // Create recipe
    const recipe = await fastify.prisma.recipe.create({
      data: {
        name: data.name,
        description: data.description,
        organizationId: request.user.organizationId,
        createdById: request.user.userId,
        status: RecipeStatus.DRAFT,
        rawRecipe: data.rawRecipe,
        servingSize: data.servingSize,
        servingUnit: data.servingUnit,
        servingsPerBatch: data.servingsPerBatch,
        yieldAmount: data.yieldAmount,
        yieldUnit: data.yieldUnit,
      },
    });

    // Process and save ingredients
    await processIngredients(
      fastify.prisma,
      recipe.id,
      parseResult.ingredients,
      data.yieldAmount,
      data.yieldUnit
    );

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Recipe',
        entityId: recipe.id,
        action: 'CREATE',
        metadata: { recipeName: data.name },
      },
    });

    // Add to processing queue
    await fastify.queues.nutrition.add('calculate', {
      recipeId: recipe.id,
    });

    const completeRecipe = await fastify.prisma.recipe.findUnique({
      where: { id: recipe.id },
      include: {
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });

    return reply.send({
      success: true,
      data: completeRecipe,
    });
  });

  // Update recipe
  fastify.put('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;
    const updates = request.body as any;

    const recipe = await fastify.prisma.recipe.findFirst({
      where: {
        id,
        organizationId: request.user.organizationId,
      },
    });

    if (!recipe) {
      return reply.code(404).send({
        success: false,
        error: 'Recipe not found',
      });
    }

    const updatedRecipe = await fastify.prisma.recipe.update({
      where: { id },
      data: updates,
      include: {
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Recipe',
        entityId: recipe.id,
        action: 'UPDATE',
        changes: updates,
      },
    });

    return reply.send({
      success: true,
      data: updatedRecipe,
    });
  });

  // Delete recipe
  fastify.delete('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const recipe = await fastify.prisma.recipe.findFirst({
      where: {
        id,
        organizationId: request.user.organizationId,
      },
    });

    if (!recipe) {
      return reply.code(404).send({
        success: false,
        error: 'Recipe not found',
      });
    }

    await fastify.prisma.recipe.delete({
      where: { id },
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'Recipe',
        entityId: recipe.id,
        action: 'DELETE',
        metadata: { recipeName: recipe.name },
      },
    });

    return reply.send({
      success: true,
      message: 'Recipe deleted successfully',
    });
  });

  // Import recipe from file
  fastify.post('/import', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = await request.file();
    
    if (!data) {
      return reply.code(400).send({
        success: false,
        error: 'No file uploaded',
      });
    }

    // Process file based on type
    const content = (await data.toBuffer()).toString('utf-8');
    
    // For now, treat as text recipe
    const parseResult = await parseRecipe(content);

    return reply.send({
      success: true,
      data: parseResult,
    });
  });
};

export default recipesRoutes;