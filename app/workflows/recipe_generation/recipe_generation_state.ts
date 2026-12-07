import { recipeContentGenerationRequestSchema } from '../../data/requests/recipe/recipe_content_generation.request.schema.ts'
import { StateSchema } from '@langchain/langgraph'
import { generationCostSchema } from '../../services/recipe_generation_costs.ts'
import { recipeContentSchema } from '../../data/resources/recipe/recipe_content.resource.schema.ts'
import z from 'zod'

export const RecipeGenerationState = new StateSchema({
  ...recipeContentGenerationRequestSchema.shape,
  recipeContent: recipeContentSchema.nullable().default(null),
  recipeImageDataUrl: z.string().nullable().default(null),
  recipeImageGenerationFailed: z.boolean().default(false),
  recipeContentGenerationCost: generationCostSchema.nullable().default(null),
  recipeImageGenerationCost: generationCostSchema.nullable().default(null),
})
