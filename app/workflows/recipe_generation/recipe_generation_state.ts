import { StateSchema } from '@langchain/langgraph'
import { createOpenRouterTextResponseSchema } from '../../services/openrouter_text_response_schema.ts'
import { recipeSchema } from '../../data/resources/recipe/recipe.resource.schema.ts'
import { openRouterImageResponseSchema } from '../../services/openrouter_image_generator.ts'
import z from 'zod'

export const RecipeGenerationState = new StateSchema({
  input: z.object({
    prompt: z.string(),
    requiredMealTimeSlug: z.string().nullable().default(null),
    generatedRecipeName: z.string().trim().min(1).max(255),
  }),
  output: z
    .object({
      recipe: createOpenRouterTextResponseSchema(recipeSchema).nullable().default(null),
      image: openRouterImageResponseSchema.nullable().default(null),
    })
    .default({ recipe: null, image: null }),
})
