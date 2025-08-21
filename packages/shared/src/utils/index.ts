import { DAILY_VALUES } from '../constants';

export function calculatePercentDV(amount: number, nutrient: keyof typeof DAILY_VALUES): number {
  const dv = DAILY_VALUES[nutrient];
  if (!dv) return 0;
  return Math.round((amount / dv) * 100);
}

export function formatIngredientList(ingredients: Array<{ name: string; percentage: number }>): string {
  const sorted = [...ingredients].sort((a, b) => b.percentage - a.percentage);
  return sorted.map(i => i.name).join(', ');
}

export function generateAllergenStatement(allergens: string[]): string {
  if (allergens.length === 0) return '';
  const formattedAllergens = allergens.map(a => 
    a.charAt(0).toUpperCase() + a.slice(1).replace('_', ' ')
  );
  return `Contains: ${formattedAllergens.join(', ')}`;
}

export function parseRecipeLine(line: string): { 
  ingredient?: string; 
  amount?: number; 
  unit?: string; 
} {
  // Simple regex patterns for parsing recipe lines
  const patterns = [
    /^(\d+(?:\.\d+)?)\s*(cups?|tbsp|tsp|oz|lb|g|kg|ml|l)\s+(.+)$/i,
    /^(\d+(?:\.\d+)?)\s+(.+)$/,
    /^(.+)\s+(\d+(?:\.\d+)?)\s*(cups?|tbsp|tsp|oz|lb|g|kg|ml|l)$/i,
  ];

  for (const pattern of patterns) {
    const match = line.trim().match(pattern);
    if (match) {
      if (match.length === 4) {
        return {
          amount: parseFloat(match[1]),
          unit: match[2],
          ingredient: match[3].trim(),
        };
      } else if (match.length === 3) {
        return {
          amount: parseFloat(match[1]),
          ingredient: match[2].trim(),
        };
      }
    }
  }

  // If no pattern matches, treat the whole line as an ingredient
  return { ingredient: line.trim() };
}

export function convertToGrams(amount: number, unit: string): number {
  // Simple unit conversion to grams (approximate)
  const conversions: Record<string, number> = {
    g: 1,
    kg: 1000,
    mg: 0.001,
    oz: 28.35,
    lb: 453.592,
    cup: 240, // Approximate for water/milk
    tbsp: 15,
    tsp: 5,
    ml: 1, // Approximate (1ml water = 1g)
    l: 1000,
  };

  const factor = conversions[unit.toLowerCase()] || 1;
  return amount * factor;
}

export function roundNutrient(value: number, decimals: number = 1): number {
  return Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
}

export function validateServingSize(size: number, unit: string): boolean {
  if (size <= 0) return false;
  const validUnits = ['g', 'mg', 'kg', 'oz', 'lb', 'ml', 'l', 'fl oz', 'cup', 'tbsp', 'tsp'];
  return validUnits.includes(unit.toLowerCase());
}

export function formatNetQuantity(amount: number, unit: string): string {
  // Format net quantity for label display
  const imperialAmount = unit === 'g' ? amount / 28.35 : amount;
  const imperialUnit = unit === 'g' ? 'oz' : unit;
  
  if (unit === 'g' || unit === 'kg') {
    return `${amount}${unit} (${roundNutrient(imperialAmount, 1)}${imperialUnit})`;
  }
  
  return `${amount} ${unit}`;
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function sanitizeFileName(fileName: string): string {
  return fileName
    .replace(/[^a-z0-9.-]/gi, '_')
    .replace(/_+/g, '_')
    .toLowerCase();
}