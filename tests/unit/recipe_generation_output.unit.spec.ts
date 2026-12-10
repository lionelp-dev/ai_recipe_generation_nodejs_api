import { test } from '@japa/runner'
import z from 'zod'
import { createRecipeStoreRequestSchema } from '../../app/data/requests/recipe/recipe_store.request.schema.js'
import { createOpenRouterTextResponseSchema, textUsage } from '../../app/services/openrouter_text_response_schema.js'
import { GenerationCostAggregator } from '../../app/services/generation_cost_aggregator.js'
import { RecipeNameOpenRouterGenerator } from '../../app/services/recipe_name_openrouter_generator.js'
import type { RecipeOpenRouterChatModelFactory } from '../../app/services/recipe_openrouter_chat_model_factory.js'
import type { TraceExternalCall } from '../../app/services/trace_external_call.js'

const mealTimes = [
  { id: 1, slug: 'breakfast' },
  { id: 2, slug: 'lunch' },
]
const schema = createRecipeStoreRequestSchema({
  ingredient_categories: [{ id: 1, slug: 'fruit', name: 'Fruit' }],
  meal_times: mealTimes,
  expected_name: 'Salade',
})
const recipe = {
  name: 'Salade',
  description: 'Une salade',
  serving_size: 1,
  preparation_time: 5,
  cooking_time: 0,
  ingredients: [{ name: 'Pomme', quantity: 1, unit: 'piece', category_id: 1 }],
  steps: [{ order: 1, description: 'Couper' }],
  tags: [{ name: 'Rapide' }],
  meal_times: [mealTimes[0]],
  image: null,
  image_data_url: null,
}

test.group('Réponses de génération des recettes', () => {
  test('valide les couples de moments et le nom imposé', ({ assert }) => {
    assert.isTrue(schema.safeParse(recipe).success)
    assert.isTrue(schema.safeParse({ ...recipe, meal_times: [mealTimes[1]] }).success)
    assert.isFalse(schema.safeParse({ ...recipe, meal_times: [{ id: 1, slug: 'lunch' }] }).success)
    assert.isFalse(schema.safeParse({ ...recipe, name: 'Autre nom' }).success)
    const singleMealSchema = createRecipeStoreRequestSchema({
      ingredient_categories: [{ id: 1, slug: 'fruit', name: 'Fruit' }],
      meal_times: [mealTimes[0]!],
      expected_name: 'Salade',
    })
    assert.isTrue(singleMealSchema.safeParse(recipe).success)
    assert.isFalse(singleMealSchema.safeParse({ ...recipe, meal_times: [mealTimes[1]] }).success)
  })

  test('conserve les métadonnées déclarées et agrège les coûts de plusieurs réponses', ({ assert }) => {
    const responseSchema = createOpenRouterTextResponseSchema(z.object({ names: z.array(z.string()) }))
    const responses = [1, 2].map((cost) =>
      responseSchema.parse({
        raw: { response_metadata: { model: 'model', tokenUsage: { cost, total_tokens: 10, extra: true }, extra: true } },
        parsed: { names: ['Salade'] },
      })
    )
    assert.deepEqual(responses[0], {
      raw: { response_metadata: { model: 'model', tokenUsage: { cost: 1, total_tokens: 10 } } },
      parsed: { names: ['Salade'] },
    })
    const aggregator = new GenerationCostAggregator()
    for (const response of responses) {
      aggregator.add('recipe_names', textUsage(response.raw.response_metadata))
    }
    assert.deepEqual(aggregator.build().steps.recipe_names, { model: 'model', cost: 3, total_tokens: 20 })
    assert.deepEqual(textUsage(undefined), { model: null, cost: null, total_tokens: null })
  })

  test('retourne une réponse vide sans appel du modèle pour aucune demande', async ({ assert }) => {
    const generator = new RecipeNameOpenRouterGenerator(
      {} as RecipeOpenRouterChatModelFactory,
      {} as TraceExternalCall
    )
    assert.deepEqual(await generator.generate({ requests: [], excludedNames: [] }), {
      raw: {},
      parsed: { names: [] },
    })
  })
})
