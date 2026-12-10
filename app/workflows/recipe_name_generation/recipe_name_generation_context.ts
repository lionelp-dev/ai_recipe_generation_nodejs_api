import z from 'zod'

export const recipeNameGenerationContextSchema = z.object({
  ownerId: z.number().optional(),
})

export type RecipeNameGenerationContext = z.infer<typeof recipeNameGenerationContextSchema>
