import { StateSchema } from '@langchain/langgraph'
import { generationCostSchema } from '../contracts/generation_costs.ts'
import { generatedRecipeSchema } from '../contracts/recipe_content_generation_contracts.ts'
import z from 'zod'

export const RecipeGenerationState = new StateSchema({
  prompt: z.string(),
  requiredMealTimeSlug: z.string().nullable().default(null),
  generatedRecipeName: z.string().trim().min(1).max(255),
  generatedRecipe: generatedRecipeSchema.nullable().default(null),
  imageDataUrl: z.string().nullable().default(null),
  imageGenerationFailed: z.boolean().default(false),
  textGenerationCost: generationCostSchema.nullable().default(null),
  imageGenerationCost: generationCostSchema.nullable().default(null),
})
