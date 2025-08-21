import { PrismaClient, UserRole, RecipeStatus, FilingStatus, ComplianceStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Clean existing data
  await prisma.auditLog.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.complianceCheck.deleteMany();
  await prisma.label.deleteMany();
  await prisma.nutritionPanel.deleteMany();
  await prisma.recipeIngredient.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  // Create organization
  const org = await prisma.organization.create({
    data: {
      name: 'Artisan Foods Co.',
      address: '123 Main Street, Portland, OR 97201',
      phone: '(503) 555-1234',
      email: 'info@artisanfoods.com',
    },
  });

  // Create users
  const passwordHash = await bcrypt.hash('password123', 10);
  
  const producer = await prisma.user.create({
    data: {
      email: 'producer@artisanfoods.com',
      passwordHash,
      firstName: 'Sarah',
      lastName: 'Miller',
      role: UserRole.PRODUCER,
      organizationId: org.id,
    },
  });

  const qaConsultant = await prisma.user.create({
    data: {
      email: 'qa@artisanfoods.com',
      passwordHash,
      firstName: 'Michael',
      lastName: 'Chen',
      role: UserRole.QA_CONSULTANT,
      organizationId: org.id,
    },
  });

  // Create ingredients
  const ingredients = await Promise.all([
    prisma.ingredient.create({
      data: {
        name: 'Oats',
        alternateNames: ['rolled oats', 'whole grain oats'],
        category: 'Grains',
        isAllergen: false,
        containsGluten: true,
        nutritionData: {
          calories: 389,
          totalFat: 6.9,
          saturatedFat: 1.2,
          transFat: 0,
          cholesterol: 0,
          sodium: 2,
          totalCarbs: 66.3,
          dietaryFiber: 10.6,
          totalSugars: 0.9,
          addedSugars: 0,
          protein: 16.9,
        },
      },
    }),
    prisma.ingredient.create({
      data: {
        name: 'Maple Syrup',
        alternateNames: ['pure maple syrup', 'maple'],
        category: 'Sweeteners',
        isAllergen: false,
        containsGluten: false,
        nutritionData: {
          calories: 260,
          totalFat: 0.1,
          saturatedFat: 0,
          transFat: 0,
          cholesterol: 0,
          sodium: 12,
          totalCarbs: 67,
          dietaryFiber: 0,
          totalSugars: 60.5,
          addedSugars: 60.5,
          protein: 0,
        },
      },
    }),
    prisma.ingredient.create({
      data: {
        name: 'Almonds',
        alternateNames: ['sliced almonds', 'chopped almonds'],
        category: 'Nuts & Seeds',
        isAllergen: true,
        allergenType: 'tree_nuts',
        containsGluten: false,
        nutritionData: {
          calories: 579,
          totalFat: 49.9,
          saturatedFat: 3.8,
          transFat: 0,
          cholesterol: 0,
          sodium: 1,
          totalCarbs: 21.6,
          dietaryFiber: 12.5,
          totalSugars: 4.4,
          addedSugars: 0,
          protein: 21.2,
        },
      },
    }),
    prisma.ingredient.create({
      data: {
        name: 'Coconut Oil',
        alternateNames: ['virgin coconut oil', 'organic coconut oil'],
        category: 'Fats & Oils',
        isAllergen: false,
        containsGluten: false,
        nutritionData: {
          calories: 862,
          totalFat: 100,
          saturatedFat: 86.5,
          transFat: 0,
          cholesterol: 0,
          sodium: 0,
          totalCarbs: 0,
          dietaryFiber: 0,
          totalSugars: 0,
          addedSugars: 0,
          protein: 0,
        },
      },
    }),
    prisma.ingredient.create({
      data: {
        name: 'Salt',
        alternateNames: ['sea salt', 'kosher salt'],
        category: 'Seasonings',
        isAllergen: false,
        containsGluten: false,
        nutritionData: {
          calories: 0,
          totalFat: 0,
          saturatedFat: 0,
          transFat: 0,
          cholesterol: 0,
          sodium: 38758,
          totalCarbs: 0,
          dietaryFiber: 0,
          totalSugars: 0,
          addedSugars: 0,
          protein: 0,
        },
      },
    }),
  ]);

  // Create recipe
  const recipe = await prisma.recipe.create({
    data: {
      name: 'Maple Almond Granola',
      description: 'Artisanal granola with maple syrup and almonds',
      organizationId: org.id,
      createdById: producer.id,
      status: RecipeStatus.APPROVED,
      rawRecipe: `3 cups oats
1/2 cup maple syrup
1 cup sliced almonds
1/4 cup coconut oil
1 tsp salt`,
      servingSize: 55,
      servingUnit: 'g',
      servingsPerBatch: 10,
      yieldAmount: 550,
      yieldUnit: 'g',
      ingredients: {
        create: [
          { ingredientId: ingredients[0].id, amount: 300, unit: 'g', percentage: 54.5, orderIndex: 0 },
          { ingredientId: ingredients[2].id, amount: 100, unit: 'g', percentage: 18.2, orderIndex: 1 },
          { ingredientId: ingredients[1].id, amount: 125, unit: 'g', percentage: 22.7, orderIndex: 2 },
          { ingredientId: ingredients[3].id, amount: 20, unit: 'g', percentage: 3.6, orderIndex: 3 },
          { ingredientId: ingredients[4].id, amount: 5, unit: 'g', percentage: 0.9, orderIndex: 4 },
        ],
      },
    },
  });

  // Create nutrition panel
  const nutritionPanel = await prisma.nutritionPanel.create({
    data: {
      recipeId: recipe.id,
      servingSize: 55,
      servingUnit: 'g',
      servingsPerContainer: 10,
      calories: 220,
      totalFat: 8,
      saturatedFat: 3,
      transFat: 0,
      cholesterol: 0,
      sodium: 85,
      totalCarbs: 32,
      dietaryFiber: 4,
      totalSugars: 8,
      addedSugars: 7,
      protein: 5,
      calcium: 40,
      iron: 1.5,
      potassium: 180,
      calculationData: {},
    },
  });

  // Create label
  const label = await prisma.label.create({
    data: {
      recipeId: recipe.id,
      nutritionPanelId: nutritionPanel.id,
      organizationId: org.id,
      createdById: producer.id,
      name: 'Maple Almond Granola - Production Label',
      productName: 'Maple Almond Granola',
      brandName: 'Artisan Foods',
      netQuantity: '12 oz (340g)',
      ingredientList: 'Oats, Maple Syrup, Almonds, Coconut Oil, Salt',
      allergenStatement: 'Contains: Tree Nuts (Almonds)',
      isApproved: true,
      approvedAt: new Date(),
    },
  });

  // Create compliance check
  const complianceCheck = await prisma.complianceCheck.create({
    data: {
      labelId: label.id,
      checkType: 'CFR21',
      status: ComplianceStatus.PASSED,
      rulesChecked: [
        { id: 'CFR_21_101_9', name: 'Serving Size Declaration', passed: true },
        { id: 'CFR_21_101_105', name: 'Net Quantity Statement', passed: true },
        { id: 'CFR_21_101_4', name: 'Ingredient List', passed: true },
        { id: 'CFR_21_101_5', name: 'Allergen Declaration', passed: true },
      ],
      violations: [],
      warnings: [],
    },
  });

  // Create registration
  const registration = await prisma.registration.create({
    data: {
      labelId: label.id,
      organizationId: org.id,
      registrationType: 'FDA_FURLS',
      status: FilingStatus.SUBMITTED,
      submittedAt: new Date(),
      confirmationNumber: 'FDA-2024-MOCK-001',
    },
  });

  // Create audit logs
  await prisma.auditLog.createMany({
    data: [
      {
        organizationId: org.id,
        userId: producer.id,
        entityType: 'Recipe',
        entityId: recipe.id,
        action: 'CREATE',
        metadata: { recipeName: 'Maple Almond Granola' },
      },
      {
        organizationId: org.id,
        userId: producer.id,
        entityType: 'Label',
        entityId: label.id,
        action: 'CREATE',
        metadata: { productName: 'Maple Almond Granola' },
      },
      {
        organizationId: org.id,
        userId: qaConsultant.id,
        entityType: 'Label',
        entityId: label.id,
        action: 'APPROVE',
        metadata: {},
      },
      {
        organizationId: org.id,
        userId: producer.id,
        entityType: 'Registration',
        entityId: registration.id,
        action: 'SUBMIT',
        metadata: { registrationType: 'FDA_FURLS' },
      },
    ],
  });

  console.log('✅ Database seeded successfully!');
  console.log('\n📧 Test Accounts:');
  console.log('Producer: producer@artisanfoods.com / password123');
  console.log('QA Consultant: qa@artisanfoods.com / password123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });