import { RecipeParseResult, ParsedIngredient } from '@label-compliance/shared';
import { parseRecipeLine } from '@label-compliance/shared';

export async function parseRecipe(rawRecipe: string): Promise<RecipeParseResult> {
  const lines = rawRecipe.split('\n').filter(line => line.trim());
  const ingredients: ParsedIngredient[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  for (const line of lines) {
    try {
      const parsed = parseRecipeLine(line);
      
      if (parsed.ingredient) {
        ingredients.push({
          raw: line,
          name: parsed.ingredient,
          amount: parsed.amount || 0,
          unit: parsed.unit || 'unit',
          confidence: parsed.amount ? 0.9 : 0.5,
        });
      } else {
        warnings.push(`Could not fully parse: "${line}"`);
      }
    } catch (error) {
      errors.push(`Error parsing line: "${line}"`);
    }
  }

  // Post-process ingredients
  const processedIngredients = ingredients.map(ing => {
    // Clean up ingredient names
    let cleanName = ing.name
      .replace(/^\d+\s*/, '') // Remove leading numbers
      .replace(/\s+/g, ' ') // Normalize spaces
      .trim();

    // Standardize common ingredients
    cleanName = standardizeIngredientName(cleanName);

    return {
      ...ing,
      name: cleanName,
    };
  });

  return {
    ingredients: processedIngredients,
    warnings: warnings.length > 0 ? warnings : undefined,
    errors: errors.length > 0 ? errors : undefined,
  };
}

function standardizeIngredientName(name: string): string {
  const standardizations: Record<string, string> = {
    'flour': 'all-purpose flour',
    'sugar': 'granulated sugar',
    'butter': 'unsalted butter',
    'oil': 'vegetable oil',
    'milk': 'whole milk',
    'eggs': 'large eggs',
    'egg': 'large eggs',
    'salt': 'salt',
    'pepper': 'black pepper',
    'baking powder': 'baking powder',
    'baking soda': 'sodium bicarbonate',
    'vanilla': 'vanilla extract',
    'chocolate chips': 'semi-sweet chocolate chips',
  };

  const lowerName = name.toLowerCase();
  
  for (const [key, value] of Object.entries(standardizations)) {
    if (lowerName === key || lowerName === value) {
      return value;
    }
  }

  // Capitalize first letter of each word
  return name
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function parseCSVRecipe(csvContent: string): Promise<RecipeParseResult> {
  const lines = csvContent.split('\n').filter(line => line.trim());
  const ingredients: ParsedIngredient[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  // Skip header if present
  const startIndex = lines[0].toLowerCase().includes('ingredient') ? 1 : 0;

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.split(',').map(p => p.trim());

    if (parts.length >= 2) {
      const name = parts[0];
      const amount = parseFloat(parts[1]) || 0;
      const unit = parts[2] || 'unit';

      ingredients.push({
        raw: line,
        name: standardizeIngredientName(name),
        amount,
        unit,
        confidence: 0.95,
      });
    } else {
      warnings.push(`Invalid CSV line: "${line}"`);
    }
  }

  return {
    ingredients,
    warnings: warnings.length > 0 ? warnings : undefined,
    errors: errors.length > 0 ? errors : undefined,
  };
}