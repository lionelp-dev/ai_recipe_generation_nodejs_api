import { StateSchema } from '@langchain/langgraph'
import { createOpenRouterTextResponseSchema } from '../../services/openrouter_text_response_schema.ts'
import { recipeNameRequestSchema } from '../../data/requests/recipe/recipe_name_generation.request.schema.ts'
import { recipeNameResultSchema } from '../../data/resources/recipe/recipe_name_result.resource.schema.ts'
import z from 'zod'

export const RecipeNameGenerationState = new StateSchema({
  input: z.object({ pendingRequests: z.array(recipeNameRequestSchema).default([]) }),
  workflow: z
    .object({
      generatedRecipeNames: z.array(recipeNameResultSchema).default([]),
      excludedRecipeNames: z.array(z.string()).default([]),
    })
    .default({ generatedRecipeNames: [], excludedRecipeNames: [] }),
  output: z
    .object({
      acceptedRecipeNames: z.array(recipeNameResultSchema).default([]),
      modelResponses: z
        .array(createOpenRouterTextResponseSchema(z.object({ names: z.array(z.string()) })))
        .default([]),
    })
    .default({ acceptedRecipeNames: [], modelResponses: [] }),
})
