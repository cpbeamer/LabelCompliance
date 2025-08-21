export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  organizationId: string;
}

export interface RecipeParseResult {
  ingredients: ParsedIngredient[];
  warnings?: string[];
  errors?: string[];
}

export interface ParsedIngredient {
  raw: string;
  name: string;
  amount: number;
  unit: string;
  confidence: number;
}

export interface NutritionCalculation {
  panel: NutritionPanel;
  ingredients: IngredientNutrition[];
  totalWeight: number;
  servingWeight: number;
}

export interface NutritionPanel {
  servingSize: number;
  servingUnit: string;
  servingsPerContainer: number;
  calories: number;
  totalFat: number;
  saturatedFat: number;
  transFat: number;
  cholesterol: number;
  sodium: number;
  totalCarbs: number;
  dietaryFiber: number;
  totalSugars: number;
  addedSugars: number;
  protein: number;
  vitaminD?: number;
  calcium?: number;
  iron?: number;
  potassium?: number;
  percentDailyValues: PercentDailyValues;
}

export interface PercentDailyValues {
  totalFat: number;
  saturatedFat: number;
  cholesterol: number;
  sodium: number;
  totalCarbs: number;
  dietaryFiber: number;
  addedSugars: number;
  protein: number;
  vitaminD?: number;
  calcium?: number;
  iron?: number;
  potassium?: number;
}

export interface IngredientNutrition {
  ingredientId: string;
  name: string;
  amount: number;
  unit: string;
  nutrition: NutrientData;
}

export interface NutrientData {
  calories: number;
  totalFat: number;
  saturatedFat: number;
  transFat: number;
  cholesterol: number;
  sodium: number;
  totalCarbs: number;
  dietaryFiber: number;
  totalSugars: number;
  addedSugars: number;
  protein: number;
  vitaminD?: number;
  calcium?: number;
  iron?: number;
  potassium?: number;
}

export interface AllergenCheckResult {
  hasAllergens: boolean;
  allergens: DetectedAllergen[];
  statement: string;
  warnings?: string[];
}

export interface DetectedAllergen {
  type: string;
  ingredients: string[];
  severity: 'major' | 'minor';
}

export interface ComplianceCheckResult {
  status: 'PASSED' | 'FAILED' | 'PENDING';
  rulesChecked: ComplianceRule[];
  violations: ComplianceViolation[];
  warnings: ComplianceWarning[];
  score: number;
  reportUrl?: string;
}

export interface ComplianceRule {
  id: string;
  name: string;
  description: string;
  passed: boolean;
}

export interface ComplianceViolation {
  ruleId: string;
  ruleName: string;
  description: string;
  severity: 'critical' | 'major' | 'minor';
  suggestion?: string;
}

export interface ComplianceWarning {
  ruleId: string;
  ruleName: string;
  description: string;
  suggestion?: string;
}

export interface LabelGenerationResult {
  labelId: string;
  nutritionFactsUrl: string;
  labelPdfUrl: string;
  labelSvgUrl: string;
  frontPanelUrl?: string;
  backPanelUrl?: string;
}

export interface RegistrationSubmission {
  registrationId: string;
  status: 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  confirmationNumber?: string;
  submittedAt?: Date;
  documentUrl?: string;
}