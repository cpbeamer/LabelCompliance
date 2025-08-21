export const TOP_9_ALLERGENS = [
  'milk',
  'eggs',
  'fish',
  'shellfish',
  'tree_nuts',
  'peanuts',
  'wheat',
  'soybeans',
  'sesame',
] as const;

export const SERVING_SIZE_UNITS = [
  'g',
  'mg',
  'kg',
  'oz',
  'lb',
  'ml',
  'l',
  'fl oz',
  'cup',
  'tbsp',
  'tsp',
  'piece',
  'slice',
  'each',
] as const;

export const CLAIM_TYPES = [
  'low_fat',
  'reduced_fat',
  'fat_free',
  'low_sodium',
  'reduced_sodium',
  'sodium_free',
  'sugar_free',
  'no_added_sugar',
  'high_fiber',
  'good_source_fiber',
  'high_protein',
  'gluten_free',
  'organic',
  'natural',
] as const;

export const CFR_21_RULES = {
  SERVING_SIZE: {
    id: 'CFR_21_101_9',
    name: 'Serving Size Declaration',
    description: 'Serving size must be declared in both metric and US customary units',
  },
  NET_QUANTITY: {
    id: 'CFR_21_101_105',
    name: 'Net Quantity Statement',
    description: 'Net quantity must appear in the lower 30% of the principal display panel',
  },
  INGREDIENT_LIST: {
    id: 'CFR_21_101_4',
    name: 'Ingredient List',
    description: 'Ingredients must be listed in descending order by weight',
  },
  ALLERGEN_STATEMENT: {
    id: 'CFR_21_101_5',
    name: 'Allergen Declaration',
    description: 'Major food allergens must be declared',
  },
  NUTRITION_FACTS: {
    id: 'CFR_21_101_9',
    name: 'Nutrition Facts Panel',
    description: 'Nutrition information must be provided in the specified format',
  },
  CONTACT_INFO: {
    id: 'CFR_21_101_5',
    name: 'Contact Information',
    description: 'Name and address of manufacturer, packer, or distributor required',
  },
} as const;

export const DAILY_VALUES = {
  totalFat: 78,          // g
  saturatedFat: 20,      // g
  cholesterol: 300,      // mg
  sodium: 2300,          // mg
  totalCarbs: 275,       // g
  dietaryFiber: 28,      // g
  addedSugars: 50,       // g
  protein: 50,           // g
  vitaminD: 20,          // mcg
  calcium: 1300,         // mg
  iron: 18,              // mg
  potassium: 4700,       // mg
} as const;