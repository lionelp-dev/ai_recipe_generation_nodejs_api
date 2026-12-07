import z from 'zod'

export const recipeNameRequestSchema = z.object({
  prompt: z.string(),
  requiredMealTimeSlug: z.string().trim().min(1).nullable(),
})

export type RecipeNameRequest = z.infer<typeof recipeNameRequestSchema>
