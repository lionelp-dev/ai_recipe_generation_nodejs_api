import { StateSchema } from '@langchain/langgraph'
import { generationCostSchema } from '../contracts/generation_costs.ts'
import {
  recipeNameRequestSchema,
  recipeNameResultSchema,
} from '../contracts/recipe_name_generation_contracts.ts'
import z from 'zod'

export const RecipeNameGenerationState = new StateSchema({
  pendingRecipeNameRequests: z.array(recipeNameRequestSchema).default([]),
  generatedRecipeNameResults: z.array(recipeNameResultSchema).default([]),
  acceptedRecipeNameResults: z.array(recipeNameResultSchema).default([]),
  excludedRecipeNames: z.array(z.string()).default([]),
  generationCosts: z.array(generationCostSchema).default([]),
})
