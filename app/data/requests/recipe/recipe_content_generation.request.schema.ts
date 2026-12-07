import z from 'zod'

export const recipeContentGenerationRequestSchema = z.object({
  prompt: z.string(),
  requiredMealTimeSlug: z.string().nullable().default(null),
  generatedRecipeName: z.string().trim().min(1).max(255),
})
