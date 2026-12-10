import { test } from '@japa/runner'
import type { Logger } from '@adonisjs/core/logger'
import { GenerationCostAggregator } from '../../app/services/generation_cost_aggregator.js'
import { textUsage } from '../../app/services/openrouter_text_response_schema.js'
import { RecipeGenerationResultBuilder } from '../../app/services/recipe_generation_result_builder.js'
import type { OpenRouterImageGenerator } from '../../app/services/openrouter_image_generator.js'
import type { RecipeGenerateNode } from '../../app/workflows/recipe_generation/nodes/recipe_generate_node.js'
import { RecipeGenerateImageNode } from '../../app/workflows/recipe_generation/nodes/recipe_generate_image_node.js'
import { RecipeGenerationGraph } from '../../app/workflows/recipe_generation/recipe_generation_graph.js'

const recipe = {
  name: 'Salade',
  description: 'Salade',
  serving_size: 1,
  preparation_time: 5,
  cooking_time: 0,
  meal_times: [],
  ingredients: [],
  steps: [],
  tags: [],
  image_data_url: null,
}
const logger = { warn() {}, error() {} } as unknown as Logger

test.group('Génération des images de recettes', () => {
  test('conserve l’ordre et les erreurs des résultats en batch', async ({ assert }) => {
    const recipeNode = {
      execute: async (state: { input: { generatedRecipeName: string } }) => {
        if (state.input.generatedRecipeName === 'Erreur') throw new Error('Generation failed')
        return {
          output: {
            recipe: { raw: {}, parsed: { ...recipe, name: state.input.generatedRecipeName } },
            image: null,
          },
        }
      },
    } as unknown as RecipeGenerateNode
    const imageGenerator = {
      async generateImage() {
        return null
      },
    } as unknown as OpenRouterImageGenerator
    const graph = new RecipeGenerationGraph(
      recipeNode,
      new RecipeGenerateImageNode(imageGenerator, logger)
    )

    const results = await graph.execute(
      ['Première', 'Erreur', 'Dernière'].map((generatedRecipeName) => ({
        prompt: 'test',
        generatedRecipeName,
        requiredMealTimeSlug: null,
      }))
    )

    assert.equal(results.length, 3)
    const first = results[0]!
    const last = results[2]!
    if (first instanceof Error || last instanceof Error) throw new Error('Unexpected batch failure')
    assert.equal(first.recipe?.parsed.name, 'Première')
    assert.instanceOf(results[1], Error)
    assert.equal(last.recipe?.parsed.name, 'Dernière')
  })

  for (const scenario of ['success', 'failure', 'no_call'] as const) {
    test(`traite le cas ${scenario} et ses coûts`, async ({ assert }) => {
      const generator = {
        async generateImage() {
          if (scenario === 'failure') throw new Error('image failed')
          if (scenario === 'no_call') return null
          return {
            data: [{ b64_json: 'abc', media_type: 'image/png' }],
            usage: { cost: 0.1, total_tokens: 10 },
          }
        },
      } as unknown as OpenRouterImageGenerator
      const recipeNode = {
        execute: async () => ({
          output: {
            recipe: {
              raw: { response_metadata: { tokenUsage: { cost: 0.2, total_tokens: 20 } } },
              parsed: recipe,
            },
            image: null,
          },
        }),
      } as unknown as RecipeGenerateNode
      const graph = new RecipeGenerationGraph(
        recipeNode,
        new RecipeGenerateImageNode(generator, logger)
      )
      const results = await graph.execute([
        { prompt: 'test', generatedRecipeName: 'Salade', requiredMealTimeSlug: null },
      ])
      const aggregator = new GenerationCostAggregator(['recipe_names', 'recipes', 'images'])
      const result = results[0]!
      if (result instanceof Error) throw result
      if (result.recipe) {
        aggregator.add('recipes', textUsage(result.recipe.raw.response_metadata))
      }
      if (result.image) {
        aggregator.add('images', {
          model: null,
          cost: result.image.usage.cost,
          total_tokens: result.image.usage.total_tokens,
        })
      }
      const costs = aggregator.build()
      const response = new RecipeGenerationResultBuilder(logger).build(undefined, results, costs)

      assert.deepEqual(costs.steps.images, {
        model: null,
        cost: scenario === 'success' ? 0.1 : 0,
        total_tokens: scenario === 'success' ? 10 : 0,
      })
      assert.equal(response.recipes.length, scenario === 'success' ? 1 : 0)
      if (scenario === 'success')
        assert.equal(response.recipes[0]!.image_data_url, 'data:image/png;base64,abc')
      assert.approximately(costs.total_cost!, scenario === 'success' ? 0.3 : 0.2, 0.000001)
    })
  }
})
