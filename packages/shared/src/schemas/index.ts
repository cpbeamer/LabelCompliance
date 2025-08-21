import { z } from 'zod';
import { TOP_9_ALLERGENS, SERVING_SIZE_UNITS } from '../constants';

// Auth schemas
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  organizationName: z.string().min(1),
  organizationAddress: z.string().min(1),
  organizationPhone: z.string().min(10),
  organizationEmail: z.string().email(),
});

// Recipe schemas
export const createRecipeSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  rawRecipe: z.string().min(1),
  servingSize: z.number().positive(),
  servingUnit: z.enum(SERVING_SIZE_UNITS as any),
  servingsPerBatch: z.number().int().positive(),
  yieldAmount: z.number().positive(),
  yieldUnit: z.string().min(1),
});

export const ingredientSchema = z.object({
  name: z.string().min(1),
  amount: z.number().positive(),
  unit: z.string().min(1),
  percentage: z.number().min(0).max(100).optional(),
  isOptional: z.boolean().default(false),
});

// Nutrition schemas
export const calculateNutritionSchema = z.object({
  recipeId: z.string().cuid(),
  servingSize: z.number().positive().optional(),
  servingUnit: z.enum(SERVING_SIZE_UNITS as any).optional(),
  servingsPerContainer: z.number().int().positive().optional(),
});

export const nutritionPanelSchema = z.object({
  servingSize: z.number().positive(),
  servingUnit: z.string(),
  servingsPerContainer: z.number().int().positive(),
  calories: z.number().min(0),
  totalFat: z.number().min(0),
  saturatedFat: z.number().min(0),
  transFat: z.number().min(0),
  cholesterol: z.number().min(0),
  sodium: z.number().min(0),
  totalCarbs: z.number().min(0),
  dietaryFiber: z.number().min(0),
  totalSugars: z.number().min(0),
  addedSugars: z.number().min(0),
  protein: z.number().min(0),
  vitaminD: z.number().min(0).optional(),
  calcium: z.number().min(0).optional(),
  iron: z.number().min(0).optional(),
  potassium: z.number().min(0).optional(),
});

// Label schemas
export const generateLabelSchema = z.object({
  recipeId: z.string().cuid(),
  nutritionPanelId: z.string().cuid().optional(),
  productName: z.string().min(1),
  brandName: z.string().min(1),
  netQuantity: z.string().min(1),
  distributorInfo: z.object({
    name: z.string().min(1),
    address: z.string().min(1),
    phone: z.string().optional(),
    email: z.string().email().optional(),
  }),
});

// Compliance schemas
export const complianceCheckSchema = z.object({
  recipeId: z.string().cuid().optional(),
  labelId: z.string().cuid().optional(),
  checkType: z.enum(['CFR21', 'USDA_FSIS', 'STATE']),
});

// Registration schemas
export const submitRegistrationSchema = z.object({
  labelId: z.string().cuid(),
  registrationType: z.enum(['FDA_FURLS', 'USDA_FSIS', 'STATE']),
  additionalInfo: z.record(z.any()).optional(),
});

// Allergen check schema
export const allergenCheckSchema = z.object({
  recipeId: z.string().cuid(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateRecipeInput = z.infer<typeof createRecipeSchema>;
export type IngredientInput = z.infer<typeof ingredientSchema>;
export type CalculateNutritionInput = z.infer<typeof calculateNutritionSchema>;
export type NutritionPanelInput = z.infer<typeof nutritionPanelSchema>;
export type GenerateLabelInput = z.infer<typeof generateLabelSchema>;
export type ComplianceCheckInput = z.infer<typeof complianceCheckSchema>;
export type SubmitRegistrationInput = z.infer<typeof submitRegistrationSchema>;
export type AllergenCheckInput = z.infer<typeof allergenCheckSchema>;