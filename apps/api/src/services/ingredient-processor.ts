import { PrismaClient } from '@label-compliance/database';
import { ParsedIngredient } from '@label-compliance/shared';
import { convertToGrams } from '@label-compliance/shared';
import { TOP_9_ALLERGENS } from '@label-compliance/shared';

export async function processIngredients(
  prisma: PrismaClient,
  recipeId: string,
  parsedIngredients: ParsedIngredient[],
  yieldAmount: number,
  yieldUnit: string
): Promise<void> {
  const totalYieldGrams = convertToGrams(yieldAmount, yieldUnit);
  let orderIndex = 0;

  for (const parsed of parsedIngredients) {
    // Find or create ingredient
    let ingredient = await prisma.ingredient.findFirst({
      where: {
        OR: [
          { name: { equals: parsed.name, mode: 'insensitive' } },
          { alternateNames: { has: parsed.name.toLowerCase() } },
        ],
      },
    });

    if (!ingredient) {
      // Create new ingredient
      const allergenType = detectAllergen(parsed.name);
      
      ingredient = await prisma.ingredient.create({
        data: {
          name: parsed.name,
          alternateNames: [parsed.name.toLowerCase()],
          isAllergen: allergenType !== null,
          allergenType,
          containsGluten: detectGluten(parsed.name),
          category: categorizeIngredient(parsed.name),
        },
      });
    }

    // Calculate percentage of batch
    const ingredientGrams = convertToGrams(parsed.amount, parsed.unit);
    const percentage = (ingredientGrams / totalYieldGrams) * 100;

    // Create recipe ingredient relationship
    await prisma.recipeIngredient.create({
      data: {
        recipeId,
        ingredientId: ingredient.id,
        amount: parsed.amount,
        unit: parsed.unit,
        percentage: Math.round(percentage * 100) / 100,
        orderIndex: orderIndex++,
      },
    });
  }

  // Re-sort ingredients by percentage (descending)
  const recipeIngredients = await prisma.recipeIngredient.findMany({
    where: { recipeId },
    orderBy: { percentage: 'desc' },
  });

  // Update order indices
  for (let i = 0; i < recipeIngredients.length; i++) {
    await prisma.recipeIngredient.update({
      where: { id: recipeIngredients[i].id },
      data: { orderIndex: i },
    });
  }
}

function detectAllergen(ingredientName: string): string | null {
  const name = ingredientName.toLowerCase();
  
  const allergenPatterns: Record<string, RegExp[]> = {
    milk: [/milk/, /cream/, /butter/, /cheese/, /yogurt/, /whey/, /casein/, /lactose/],
    eggs: [/egg/, /albumin/, /mayonnaise/],
    fish: [/fish/, /salmon/, /tuna/, /cod/, /tilapia/, /anchov/],
    shellfish: [/shrimp/, /crab/, /lobster/, /crawfish/, /prawn/, /scallop/],
    tree_nuts: [/almond/, /walnut/, /pecan/, /cashew/, /pistachio/, /macadamia/, /hazelnut/, /brazil nut/],
    peanuts: [/peanut/],
    wheat: [/wheat/, /flour/, /bread/, /pasta/, /couscous/, /semolina/],
    soybeans: [/soy/, /tofu/, /tempeh/, /edamame/, /miso/],
    sesame: [/sesame/, /tahini/],
  };

  for (const [allergen, patterns] of Object.entries(allergenPatterns)) {
    if (patterns.some(pattern => pattern.test(name))) {
      return allergen;
    }
  }

  return null;
}

function detectGluten(ingredientName: string): boolean {
  const name = ingredientName.toLowerCase();
  const glutenSources = [
    /wheat/, /flour/, /bread/, /pasta/, /couscous/, /semolina/,
    /barley/, /rye/, /malt/, /brewer's yeast/, /spelt/, /kamut/,
  ];
  
  return glutenSources.some(pattern => pattern.test(name));
}

function categorizeIngredient(ingredientName: string): string {
  const name = ingredientName.toLowerCase();
  
  const categories: Record<string, RegExp[]> = {
    'Grains': [/flour/, /rice/, /oat/, /wheat/, /corn/, /quinoa/, /barley/],
    'Dairy': [/milk/, /cream/, /butter/, /cheese/, /yogurt/],
    'Proteins': [/meat/, /chicken/, /beef/, /pork/, /fish/, /egg/, /tofu/],
    'Vegetables': [/carrot/, /onion/, /garlic/, /tomato/, /pepper/, /spinach/, /broccoli/],
    'Fruits': [/apple/, /banana/, /orange/, /berry/, /grape/, /mango/, /peach/],
    'Sweeteners': [/sugar/, /honey/, /maple/, /agave/, /stevia/],
    'Fats & Oils': [/oil/, /butter/, /margarine/, /shortening/, /lard/],
    'Nuts & Seeds': [/nut/, /seed/, /almond/, /walnut/, /sunflower/, /chia/],
    'Seasonings': [/salt/, /pepper/, /spice/, /herb/, /vanilla/, /cinnamon/],
    'Leavening': [/yeast/, /baking powder/, /baking soda/],
  };

  for (const [category, patterns] of Object.entries(categories)) {
    if (patterns.some(pattern => pattern.test(name))) {
      return category;
    }
  }

  return 'Other';
}