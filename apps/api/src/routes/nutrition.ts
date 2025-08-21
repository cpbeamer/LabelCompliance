import { FastifyPluginAsync } from 'fastify';
import { calculateNutritionSchema } from '@label-compliance/shared';
import { calculateNutrition } from '../services/nutrition-calculator';

const nutritionRoutes: FastifyPluginAsync = async (fastify) => {
  // Calculate nutrition for recipe
  fastify.post('/calculate', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const data = calculateNutritionSchema.parse(request.body);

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

    // Calculate nutrition
    const nutritionResult = await calculateNutrition(
      recipe,
      data.servingSize || recipe.servingSize,
      data.servingUnit || recipe.servingUnit,
      data.servingsPerContainer || recipe.servingsPerBatch
    );

    // Save nutrition panel
    const nutritionPanel = await fastify.prisma.nutritionPanel.create({
      data: {
        recipeId: recipe.id,
        servingSize: nutritionResult.panel.servingSize,
        servingUnit: nutritionResult.panel.servingUnit,
        servingsPerContainer: nutritionResult.panel.servingsPerContainer,
        calories: nutritionResult.panel.calories,
        totalFat: nutritionResult.panel.totalFat,
        saturatedFat: nutritionResult.panel.saturatedFat,
        transFat: nutritionResult.panel.transFat,
        cholesterol: nutritionResult.panel.cholesterol,
        sodium: nutritionResult.panel.sodium,
        totalCarbs: nutritionResult.panel.totalCarbs,
        dietaryFiber: nutritionResult.panel.dietaryFiber,
        totalSugars: nutritionResult.panel.totalSugars,
        addedSugars: nutritionResult.panel.addedSugars,
        protein: nutritionResult.panel.protein,
        vitaminD: nutritionResult.panel.vitaminD,
        calcium: nutritionResult.panel.calcium,
        iron: nutritionResult.panel.iron,
        potassium: nutritionResult.panel.potassium,
        calculationData: nutritionResult as any,
      },
    });

    // Create audit log
    await fastify.prisma.auditLog.create({
      data: {
        organizationId: request.user.organizationId,
        userId: request.user.userId,
        entityType: 'NutritionPanel',
        entityId: nutritionPanel.id,
        action: 'CREATE',
        metadata: { recipeId: recipe.id },
      },
    });

    return reply.send({
      success: true,
      data: nutritionPanel,
    });
  });

  // Get nutrition panels for recipe
  fastify.get('/recipe/:recipeId', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { recipeId } = request.params as any;

    const panels = await fastify.prisma.nutritionPanel.findMany({
      where: {
        recipe: {
          id: recipeId,
          organizationId: request.user.organizationId,
        },
      },
      orderBy: {
        calculatedAt: 'desc',
      },
    });

    return reply.send({
      success: true,
      data: panels,
    });
  });

  // Get single nutrition panel
  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const { id } = request.params as any;

    const panel = await fastify.prisma.nutritionPanel.findFirst({
      where: {
        id,
        recipe: {
          organizationId: request.user.organizationId,
        },
      },
    });

    if (!panel) {
      return reply.code(404).send({
        success: false,
        error: 'Nutrition panel not found',
      });
    }

    return reply.send({
      success: true,
      data: panel,
    });
  });
};

export default nutritionRoutes;