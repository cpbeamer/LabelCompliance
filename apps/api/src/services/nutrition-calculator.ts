import { NutritionCalculation, NutrientData } from '@label-compliance/shared';
import { calculatePercentDV, roundNutrient, convertToGrams } from '@label-compliance/shared';

// Mock nutrition database - in production, this would connect to USDA FoodData Central
const MOCK_NUTRITION_DB: Record<string, NutrientData> = {
  'oats': {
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
    calcium: 54,
    iron: 4.7,
    potassium: 429,
  },
  'maple syrup': {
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
    calcium: 102,
    iron: 0.1,
    potassium: 212,
  },
  'almonds': {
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
    calcium: 269,
    iron: 3.7,
    potassium: 733,
  },
  'coconut oil': {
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
    calcium: 0,
    iron: 0,
    potassium: 0,
  },
  'salt': {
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
    calcium: 24,
    iron: 0.3,
    potassium: 8,
  },
};

export async function calculateNutrition(
  recipe: any,
  servingSize: number,
  servingUnit: string,
  servingsPerContainer: number
): Promise<NutritionCalculation> {
  // Calculate total weight of recipe
  let totalWeightGrams = 0;
  const ingredientNutrition = [];

  for (const recipeIngredient of recipe.ingredients) {
    const ingredient = recipeIngredient.ingredient;
    const amountGrams = convertToGrams(recipeIngredient.amount, recipeIngredient.unit);
    totalWeightGrams += amountGrams;

    // Get nutrition data for ingredient
    const nutritionData = await getNutritionData(ingredient.name);
    
    // Calculate nutrition for the amount used
    const factor = amountGrams / 100; // Nutrition data is per 100g
    const scaledNutrition: NutrientData = {
      calories: nutritionData.calories * factor,
      totalFat: nutritionData.totalFat * factor,
      saturatedFat: nutritionData.saturatedFat * factor,
      transFat: nutritionData.transFat * factor,
      cholesterol: nutritionData.cholesterol * factor,
      sodium: nutritionData.sodium * factor,
      totalCarbs: nutritionData.totalCarbs * factor,
      dietaryFiber: nutritionData.dietaryFiber * factor,
      totalSugars: nutritionData.totalSugars * factor,
      addedSugars: nutritionData.addedSugars * factor,
      protein: nutritionData.protein * factor,
      vitaminD: nutritionData.vitaminD ? nutritionData.vitaminD * factor : undefined,
      calcium: nutritionData.calcium ? nutritionData.calcium * factor : undefined,
      iron: nutritionData.iron ? nutritionData.iron * factor : undefined,
      potassium: nutritionData.potassium ? nutritionData.potassium * factor : undefined,
    };

    ingredientNutrition.push({
      ingredientId: ingredient.id,
      name: ingredient.name,
      amount: recipeIngredient.amount,
      unit: recipeIngredient.unit,
      nutrition: scaledNutrition,
    });
  }

  // Calculate nutrition per serving
  const servingWeightGrams = totalWeightGrams / servingsPerContainer;
  const servingFactor = servingWeightGrams / totalWeightGrams;

  // Sum up all nutrients
  const totalNutrition: NutrientData = ingredientNutrition.reduce((acc, ing) => {
    return {
      calories: acc.calories + ing.nutrition.calories,
      totalFat: acc.totalFat + ing.nutrition.totalFat,
      saturatedFat: acc.saturatedFat + ing.nutrition.saturatedFat,
      transFat: acc.transFat + ing.nutrition.transFat,
      cholesterol: acc.cholesterol + ing.nutrition.cholesterol,
      sodium: acc.sodium + ing.nutrition.sodium,
      totalCarbs: acc.totalCarbs + ing.nutrition.totalCarbs,
      dietaryFiber: acc.dietaryFiber + ing.nutrition.dietaryFiber,
      totalSugars: acc.totalSugars + ing.nutrition.totalSugars,
      addedSugars: acc.addedSugars + ing.nutrition.addedSugars,
      protein: acc.protein + ing.nutrition.protein,
      vitaminD: (acc.vitaminD || 0) + (ing.nutrition.vitaminD || 0),
      calcium: (acc.calcium || 0) + (ing.nutrition.calcium || 0),
      iron: (acc.iron || 0) + (ing.nutrition.iron || 0),
      potassium: (acc.potassium || 0) + (ing.nutrition.potassium || 0),
    };
  }, {
    calories: 0,
    totalFat: 0,
    saturatedFat: 0,
    transFat: 0,
    cholesterol: 0,
    sodium: 0,
    totalCarbs: 0,
    dietaryFiber: 0,
    totalSugars: 0,
    addedSugars: 0,
    protein: 0,
    vitaminD: 0,
    calcium: 0,
    iron: 0,
    potassium: 0,
  });

  // Calculate per-serving nutrition
  const servingNutrition: NutrientData = {
    calories: roundNutrient(totalNutrition.calories * servingFactor, 0),
    totalFat: roundNutrient(totalNutrition.totalFat * servingFactor),
    saturatedFat: roundNutrient(totalNutrition.saturatedFat * servingFactor),
    transFat: roundNutrient(totalNutrition.transFat * servingFactor),
    cholesterol: roundNutrient(totalNutrition.cholesterol * servingFactor, 0),
    sodium: roundNutrient(totalNutrition.sodium * servingFactor, 0),
    totalCarbs: roundNutrient(totalNutrition.totalCarbs * servingFactor),
    dietaryFiber: roundNutrient(totalNutrition.dietaryFiber * servingFactor),
    totalSugars: roundNutrient(totalNutrition.totalSugars * servingFactor),
    addedSugars: roundNutrient(totalNutrition.addedSugars * servingFactor),
    protein: roundNutrient(totalNutrition.protein * servingFactor),
    vitaminD: totalNutrition.vitaminD ? roundNutrient(totalNutrition.vitaminD * servingFactor) : undefined,
    calcium: totalNutrition.calcium ? roundNutrient(totalNutrition.calcium * servingFactor, 0) : undefined,
    iron: totalNutrition.iron ? roundNutrient(totalNutrition.iron * servingFactor) : undefined,
    potassium: totalNutrition.potassium ? roundNutrient(totalNutrition.potassium * servingFactor, 0) : undefined,
  };

  // Calculate percent daily values
  const percentDailyValues = {
    totalFat: calculatePercentDV(servingNutrition.totalFat, 'totalFat'),
    saturatedFat: calculatePercentDV(servingNutrition.saturatedFat, 'saturatedFat'),
    cholesterol: calculatePercentDV(servingNutrition.cholesterol, 'cholesterol'),
    sodium: calculatePercentDV(servingNutrition.sodium, 'sodium'),
    totalCarbs: calculatePercentDV(servingNutrition.totalCarbs, 'totalCarbs'),
    dietaryFiber: calculatePercentDV(servingNutrition.dietaryFiber, 'dietaryFiber'),
    addedSugars: calculatePercentDV(servingNutrition.addedSugars, 'addedSugars'),
    protein: calculatePercentDV(servingNutrition.protein, 'protein'),
    vitaminD: servingNutrition.vitaminD ? calculatePercentDV(servingNutrition.vitaminD, 'vitaminD') : undefined,
    calcium: servingNutrition.calcium ? calculatePercentDV(servingNutrition.calcium, 'calcium') : undefined,
    iron: servingNutrition.iron ? calculatePercentDV(servingNutrition.iron, 'iron') : undefined,
    potassium: servingNutrition.potassium ? calculatePercentDV(servingNutrition.potassium, 'potassium') : undefined,
  };

  return {
    panel: {
      servingSize,
      servingUnit,
      servingsPerContainer,
      ...servingNutrition,
      percentDailyValues,
    },
    ingredients: ingredientNutrition,
    totalWeight: totalWeightGrams,
    servingWeight: servingWeightGrams,
  };
}

async function getNutritionData(ingredientName: string): Promise<NutrientData> {
  // In production, this would call USDA FoodData Central API
  // For now, use mock data
  const normalizedName = ingredientName.toLowerCase();
  
  // Try exact match first
  if (MOCK_NUTRITION_DB[normalizedName]) {
    return MOCK_NUTRITION_DB[normalizedName];
  }

  // Try partial match
  for (const [key, data] of Object.entries(MOCK_NUTRITION_DB)) {
    if (normalizedName.includes(key) || key.includes(normalizedName)) {
      return data;
    }
  }

  // Return default values if not found
  return {
    calories: 100,
    totalFat: 1,
    saturatedFat: 0.5,
    transFat: 0,
    cholesterol: 0,
    sodium: 50,
    totalCarbs: 20,
    dietaryFiber: 2,
    totalSugars: 5,
    addedSugars: 0,
    protein: 3,
  };
}