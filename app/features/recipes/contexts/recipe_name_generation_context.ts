import z from 'zod'

export const RecipeNameDeduplicationScopeSchema = z.discriminatedUnion('source', [
  z.object({
    source: z.literal('application'),
    ownerId: z.number().int().positive(),
  }),
  z.object({
    source: z.literal('recipe_book'),
  }),
])

export const RecipeNameGenerationContextSchema = z.object({
  deduplicationScope: RecipeNameDeduplicationScopeSchema,
})

export type RecipeNameGenerationContext = z.output<typeof RecipeNameGenerationContextSchema>
export type RecipeNameDeduplicationScope = z.output<typeof RecipeNameDeduplicationScopeSchema>
