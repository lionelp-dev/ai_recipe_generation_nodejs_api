import z from 'zod'
import { recipeNameRequestSchema } from '../../requests/recipe/recipe_name_generation.request.schema.ts'

export const recipeNameResultSchema = recipeNameRequestSchema.extend({
  name: z.string().trim().min(1).max(255),
})

export type RecipeNameResult = z.infer<typeof recipeNameResultSchema>
