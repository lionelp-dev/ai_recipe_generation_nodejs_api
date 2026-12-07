import { StateSchema } from '@langchain/langgraph'
import { generationCostSchema } from '../../services/recipe_generation_costs.ts'
import { recipeNameRequestSchema } from '../../data/requests/recipe/recipe_name_generation.request.schema.ts'
import { recipeNameResultSchema } from '../../data/resources/recipe/recipe_name_result.resource.schema.ts'
import z from 'zod'

export const RecipeNameGenerationState = new StateSchema({
  recipeNameRequestsPending: z.array(recipeNameRequestSchema).default([]),
  recipeNameResultsGenerated: z.array(recipeNameResultSchema).default([]),
  recipeNameResultsAccepted: z.array(recipeNameResultSchema).default([]),
  recipeNamesExcluded: z.array(z.string()).default([]),
  recipeNameGenerationCosts: z.array(generationCostSchema).default([]),
})
