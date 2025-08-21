import { AllergenCheckResult, DetectedAllergen } from '@label-compliance/shared';
import { generateAllergenStatement, TOP_9_ALLERGENS } from '@label-compliance/shared';

export async function checkAllergens(recipeIngredients: any[]): Promise<AllergenCheckResult> {
  const detectedAllergens: DetectedAllergen[] = [];
  const allergenIngredients: Record<string, string[]> = {};

  for (const recipeIngredient of recipeIngredients) {
    const ingredient = recipeIngredient.ingredient;
    
    if (ingredient.isAllergen && ingredient.allergenType) {
      if (!allergenIngredients[ingredient.allergenType]) {
        allergenIngredients[ingredient.allergenType] = [];
      }
      allergenIngredients[ingredient.allergenType].push(ingredient.name);
    }

    // Check for hidden allergens in ingredient names
    const hiddenAllergen = detectHiddenAllergen(ingredient.name);
    if (hiddenAllergen && !ingredient.isAllergen) {
      if (!allergenIngredients[hiddenAllergen]) {
        allergenIngredients[hiddenAllergen] = [];
      }
      allergenIngredients[hiddenAllergen].push(ingredient.name);
    }
  }

  // Convert to DetectedAllergen format
  for (const [type, ingredients] of Object.entries(allergenIngredients)) {
    detectedAllergens.push({
      type,
      ingredients,
      severity: TOP_9_ALLERGENS.includes(type as any) ? 'major' : 'minor',
    });
  }

  // Sort by severity (major first)
  detectedAllergens.sort((a, b) => {
    if (a.severity === 'major' && b.severity === 'minor') return -1;
    if (a.severity === 'minor' && b.severity === 'major') return 1;
    return 0;
  });

  const hasAllergens = detectedAllergens.length > 0;
  const allergenTypes = detectedAllergens.map(a => a.type);
  const statement = generateAllergenStatement(allergenTypes);

  const warnings: string[] = [];

  // Add warnings for potential cross-contamination
  if (detectedAllergens.some(a => a.type === 'tree_nuts' || a.type === 'peanuts')) {
    warnings.push('Products containing nuts may be subject to additional labeling requirements');
  }

  if (detectedAllergens.some(a => a.type === 'wheat')) {
    warnings.push('Products containing wheat should also include gluten information');
  }

  // Check for ingredients that commonly contain hidden allergens
  for (const recipeIngredient of recipeIngredients) {
    const ingredient = recipeIngredient.ingredient;
    const hiddenRisk = checkHiddenAllergenRisk(ingredient.name);
    if (hiddenRisk) {
      warnings.push(hiddenRisk);
    }
  }

  return {
    hasAllergens,
    allergens: detectedAllergens,
    statement,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

function detectHiddenAllergen(ingredientName: string): string | null {
  const name = ingredientName.toLowerCase();
  
  // Common ingredients that contain hidden allergens
  const hiddenAllergenMap: Record<string, string> = {
    'worcestershire sauce': 'fish', // Contains anchovies
    'caesar dressing': 'fish', // Contains anchovies
    'marshmallow': 'eggs', // Often contains egg whites
    'mayonnaise': 'eggs',
    'aioli': 'eggs',
    'nougat': 'eggs',
    'marzipan': 'tree_nuts', // Contains almonds
    'pesto': 'tree_nuts', // Contains pine nuts
    'nutella': 'tree_nuts', // Contains hazelnuts
    'tahini': 'sesame',
    'hummus': 'sesame',
    'baba ganoush': 'sesame',
    'tempeh': 'soybeans',
    'miso': 'soybeans',
    'tofu': 'soybeans',
    'soy sauce': 'soybeans',
    'teriyaki': 'soybeans',
    'bread crumbs': 'wheat',
    'panko': 'wheat',
    'seitan': 'wheat',
    'couscous': 'wheat',
    'bulgur': 'wheat',
    'farro': 'wheat',
    'spelt': 'wheat',
    'semolina': 'wheat',
  };

  for (const [ingredient, allergen] of Object.entries(hiddenAllergenMap)) {
    if (name.includes(ingredient)) {
      return allergen;
    }
  }

  return null;
}

function checkHiddenAllergenRisk(ingredientName: string): string | null {
  const name = ingredientName.toLowerCase();
  
  const riskMap: Record<string, string> = {
    'natural flavor': 'Natural flavors may contain allergens - verify with supplier',
    'spices': 'Spice blends may contain allergens - verify composition',
    'artificial flavor': 'Artificial flavors may contain allergen-derived ingredients',
    'modified starch': 'Modified starch may be derived from wheat or corn',
    'caramel color': 'Caramel color may contain gluten - verify source',
    'maltodextrin': 'Maltodextrin may be derived from wheat',
    'dextrin': 'Dextrin may be derived from wheat',
    'hydrolyzed protein': 'Hydrolyzed proteins may contain allergens - verify source',
    'lecithin': 'Lecithin may be derived from soy or eggs - specify source',
    'mono and diglycerides': 'May be derived from soy - verify source',
    'vitamin e': 'Vitamin E may be derived from soy',
    'vitamin d3': 'Vitamin D3 may be derived from fish or lanolin',
  };

  for (const [ingredient, risk] of Object.entries(riskMap)) {
    if (name.includes(ingredient)) {
      return risk;
    }
  }

  return null;
}

export function validateAllergenStatement(statement: string, detectedAllergens: string[]): boolean {
  // Ensure all detected allergens are mentioned in the statement
  for (const allergen of detectedAllergens) {
    const formattedAllergen = allergen.replace('_', ' ');
    if (!statement.toLowerCase().includes(formattedAllergen.toLowerCase())) {
      return false;
    }
  }
  
  // Check for proper formatting
  if (detectedAllergens.length > 0 && !statement.startsWith('Contains:')) {
    return false;
  }

  return true;
}