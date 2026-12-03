import z from 'zod'

const ingredientSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  unit: z.string(),
  category_id: z.number().int(),
})

export const generatedRecipeSchema = z.object({
  name: z.string(),
  description: z.string(),
  serving_size: z.number().int(),
  preparation_time: z.number().int(),
  cooking_time: z.number().int(),
  meal_times: z.array(z.object({ id: z.number().int(), slug: z.string() })),
  ingredients: z.array(ingredientSchema),
  steps: z.array(z.object({ order: z.number().int(), description: z.string() })),
  tags: z.array(z.object({ name: z.string() })),
  image_data_url: z.string().nullable(),
})

export type GeneratedRecipe = z.output<typeof generatedRecipeSchema>
