import { ComplianceCheckResult, ComplianceRule, ComplianceViolation, ComplianceWarning } from '@label-compliance/shared';
import { CFR_21_RULES } from '@label-compliance/shared';
import { validateServingSize } from '@label-compliance/shared';

export async function checkCompliance(
  entity: any,
  checkType: string
): Promise<ComplianceCheckResult> {
  switch (checkType) {
    case 'CFR21':
      return checkCFR21Compliance(entity);
    case 'USDA_FSIS':
      return checkUSDACompliance(entity);
    default:
      throw new Error(`Unknown compliance check type: ${checkType}`);
  }
}

async function checkCFR21Compliance(entity: any): Promise<ComplianceCheckResult> {
  const rulesChecked: ComplianceRule[] = [];
  const violations: ComplianceViolation[] = [];
  const warnings: ComplianceWarning[] = [];

  // Check if this is a label or recipe
  const isLabel = entity.nutritionPanel !== undefined;
  const recipe = isLabel ? entity.recipe : entity;

  // Rule 1: Serving Size Declaration
  const servingSizeRule: ComplianceRule = {
    id: CFR_21_RULES.SERVING_SIZE.id,
    name: CFR_21_RULES.SERVING_SIZE.name,
    description: CFR_21_RULES.SERVING_SIZE.description,
    passed: true,
  };

  if (isLabel && entity.nutritionPanel) {
    const validServing = validateServingSize(
      entity.nutritionPanel.servingSize,
      entity.nutritionPanel.servingUnit
    );
    
    if (!validServing) {
      servingSizeRule.passed = false;
      violations.push({
        ruleId: CFR_21_RULES.SERVING_SIZE.id,
        ruleName: CFR_21_RULES.SERVING_SIZE.name,
        description: 'Invalid serving size or unit',
        severity: 'major',
        suggestion: 'Ensure serving size is positive and uses standard units',
      });
    }

    // Check for dual declaration (metric and US customary)
    const unit = entity.nutritionPanel.servingUnit.toLowerCase();
    if (!['g', 'mg', 'kg', 'ml', 'l'].includes(unit) && !['oz', 'fl oz', 'lb'].includes(unit)) {
      warnings.push({
        ruleId: CFR_21_RULES.SERVING_SIZE.id,
        ruleName: CFR_21_RULES.SERVING_SIZE.name,
        description: 'Serving size should be declared in both metric and US customary units',
        suggestion: 'Add dual unit declaration (e.g., "28g (1oz)")',
      });
    }
  }

  rulesChecked.push(servingSizeRule);

  // Rule 2: Net Quantity Statement
  const netQuantityRule: ComplianceRule = {
    id: CFR_21_RULES.NET_QUANTITY.id,
    name: CFR_21_RULES.NET_QUANTITY.name,
    description: CFR_21_RULES.NET_QUANTITY.description,
    passed: true,
  };

  if (isLabel && entity.netQuantity) {
    // Check format of net quantity
    if (!entity.netQuantity.match(/\d+(\.\d+)?\s*[a-zA-Z]+/)) {
      netQuantityRule.passed = false;
      violations.push({
        ruleId: CFR_21_RULES.NET_QUANTITY.id,
        ruleName: CFR_21_RULES.NET_QUANTITY.name,
        description: 'Net quantity format is invalid',
        severity: 'major',
        suggestion: 'Use format like "12 oz (340g)" or "500ml (16.9 fl oz)"',
      });
    }
  } else if (isLabel) {
    netQuantityRule.passed = false;
    violations.push({
      ruleId: CFR_21_RULES.NET_QUANTITY.id,
      ruleName: CFR_21_RULES.NET_QUANTITY.name,
      description: 'Net quantity statement is missing',
      severity: 'critical',
      suggestion: 'Add net quantity of contents',
    });
  }

  rulesChecked.push(netQuantityRule);

  // Rule 3: Ingredient List
  const ingredientListRule: ComplianceRule = {
    id: CFR_21_RULES.INGREDIENT_LIST.id,
    name: CFR_21_RULES.INGREDIENT_LIST.name,
    description: CFR_21_RULES.INGREDIENT_LIST.description,
    passed: true,
  };

  if (recipe && recipe.ingredients) {
    // Check if ingredients are sorted by weight
    const sorted = [...recipe.ingredients].sort((a: any, b: any) => b.percentage - a.percentage);
    const isSorted = recipe.ingredients.every((ing: any, idx: number) => 
      ing.ingredientId === sorted[idx].ingredientId
    );

    if (!isSorted) {
      warnings.push({
        ruleId: CFR_21_RULES.INGREDIENT_LIST.id,
        ruleName: CFR_21_RULES.INGREDIENT_LIST.name,
        description: 'Ingredients may not be in descending order by weight',
        suggestion: 'Verify ingredient order matches weight percentages',
      });
    }

    // Check for sub-ingredients
    for (const ing of recipe.ingredients) {
      if (ing.ingredient.name.includes('(') && ing.ingredient.name.includes(')')) {
        warnings.push({
          ruleId: CFR_21_RULES.INGREDIENT_LIST.id,
          ruleName: CFR_21_RULES.INGREDIENT_LIST.name,
          description: `Sub-ingredients detected in "${ing.ingredient.name}"`,
          suggestion: 'Ensure sub-ingredients are properly declared',
        });
        break;
      }
    }
  }

  rulesChecked.push(ingredientListRule);

  // Rule 4: Allergen Declaration
  const allergenRule: ComplianceRule = {
    id: CFR_21_RULES.ALLERGEN_STATEMENT.id,
    name: CFR_21_RULES.ALLERGEN_STATEMENT.name,
    description: CFR_21_RULES.ALLERGEN_STATEMENT.description,
    passed: true,
  };

  if (recipe && recipe.ingredients) {
    const hasAllergens = recipe.ingredients.some((ing: any) => ing.ingredient.isAllergen);
    
    if (hasAllergens && isLabel) {
      if (!entity.allergenStatement) {
        allergenRule.passed = false;
        violations.push({
          ruleId: CFR_21_RULES.ALLERGEN_STATEMENT.id,
          ruleName: CFR_21_RULES.ALLERGEN_STATEMENT.name,
          description: 'Allergen statement is missing',
          severity: 'critical',
          suggestion: 'Add "Contains:" statement with all major allergens',
        });
      }
    }
  }

  rulesChecked.push(allergenRule);

  // Rule 5: Nutrition Facts Panel
  const nutritionFactsRule: ComplianceRule = {
    id: CFR_21_RULES.NUTRITION_FACTS.id,
    name: CFR_21_RULES.NUTRITION_FACTS.name,
    description: CFR_21_RULES.NUTRITION_FACTS.description,
    passed: true,
  };

  if (isLabel && entity.nutritionPanel) {
    // Check required nutrients
    const requiredNutrients = [
      'calories', 'totalFat', 'saturatedFat', 'transFat', 'cholesterol',
      'sodium', 'totalCarbs', 'dietaryFiber', 'totalSugars', 'addedSugars', 'protein'
    ];

    for (const nutrient of requiredNutrients) {
      if (entity.nutritionPanel[nutrient] === undefined || entity.nutritionPanel[nutrient] === null) {
        nutritionFactsRule.passed = false;
        violations.push({
          ruleId: CFR_21_RULES.NUTRITION_FACTS.id,
          ruleName: CFR_21_RULES.NUTRITION_FACTS.name,
          description: `Missing required nutrient: ${nutrient}`,
          severity: 'major',
          suggestion: 'All mandatory nutrients must be declared',
        });
        break;
      }
    }
  } else if (isLabel) {
    nutritionFactsRule.passed = false;
    violations.push({
      ruleId: CFR_21_RULES.NUTRITION_FACTS.id,
      ruleName: CFR_21_RULES.NUTRITION_FACTS.name,
      description: 'Nutrition Facts panel is missing',
      severity: 'critical',
      suggestion: 'Generate nutrition facts panel from recipe',
    });
  }

  rulesChecked.push(nutritionFactsRule);

  // Rule 6: Contact Information
  const contactInfoRule: ComplianceRule = {
    id: CFR_21_RULES.CONTACT_INFO.id,
    name: CFR_21_RULES.CONTACT_INFO.name,
    description: CFR_21_RULES.CONTACT_INFO.description,
    passed: true,
  };

  if (isLabel) {
    // In a real implementation, we'd check for distributor info
    // For now, we'll assume it's required but not provided in the current structure
    warnings.push({
      ruleId: CFR_21_RULES.CONTACT_INFO.id,
      ruleName: CFR_21_RULES.CONTACT_INFO.name,
      description: 'Verify contact information is complete',
      suggestion: 'Include name and address of manufacturer, packer, or distributor',
    });
  }

  rulesChecked.push(contactInfoRule);

  // Calculate compliance score
  const totalRules = rulesChecked.length;
  const passedRules = rulesChecked.filter(r => r.passed).length;
  const score = Math.round((passedRules / totalRules) * 100);

  // Determine overall status
  let status: 'PASSED' | 'FAILED' | 'PENDING';
  if (violations.some(v => v.severity === 'critical')) {
    status = 'FAILED';
  } else if (violations.length > 0) {
    status = 'FAILED';
  } else if (warnings.length > 0) {
    status = 'PENDING';
  } else {
    status = 'PASSED';
  }

  return {
    status,
    rulesChecked,
    violations,
    warnings,
    score,
  };
}

async function checkUSDACompliance(entity: any): Promise<ComplianceCheckResult> {
  // Simplified USDA FSIS compliance check
  const rulesChecked: ComplianceRule[] = [];
  const violations: ComplianceViolation[] = [];
  const warnings: ComplianceWarning[] = [];

  // USDA-specific rules for meat and poultry products
  const usdaRules = [
    {
      id: 'USDA_FSIS_001',
      name: 'Safe Handling Instructions',
      description: 'Raw meat and poultry must include safe handling instructions',
    },
    {
      id: 'USDA_FSIS_002',
      name: 'USDA Inspection Legend',
      description: 'Must include USDA inspection legend for meat and poultry',
    },
    {
      id: 'USDA_FSIS_003',
      name: 'Product Name Standards',
      description: 'Product name must meet USDA standards of identity',
    },
  ];

  // Check if product contains meat or poultry
  const hasMeatPoultry = entity.ingredients?.some((ing: any) => {
    const name = ing.ingredient.name.toLowerCase();
    return name.includes('beef') || name.includes('pork') || name.includes('chicken') ||
           name.includes('turkey') || name.includes('meat') || name.includes('poultry');
  });

  if (hasMeatPoultry) {
    for (const rule of usdaRules) {
      rulesChecked.push({
        ...rule,
        passed: false, // Would need actual checks in production
      });

      warnings.push({
        ruleId: rule.id,
        ruleName: rule.name,
        description: `Verify compliance with ${rule.name}`,
        suggestion: rule.description,
      });
    }
  } else {
    // Product doesn't require USDA FSIS compliance
    rulesChecked.push({
      id: 'USDA_FSIS_NA',
      name: 'USDA FSIS Not Applicable',
      description: 'Product does not contain meat or poultry',
      passed: true,
    });
  }

  const score = hasMeatPoultry ? 50 : 100; // Needs verification in production
  const status = hasMeatPoultry ? 'PENDING' : 'PASSED';

  return {
    status,
    rulesChecked,
    violations,
    warnings,
    score,
  };
}