import z from 'zod'

export const recipeNameRequestSchema = z.object({
  prompt: z.string(),
  requiredMealTimeSlug: z.string().trim().min(1).nullable(),
})

export type RecipeNameRequest = z.infer<typeof recipeNameRequestSchema>

export const recipeNameResultSchema = recipeNameRequestSchema.extend({
  name: z.string().trim().min(1).max(255),
})

export type RecipeNameResult = z.infer<typeof recipeNameResultSchema>
