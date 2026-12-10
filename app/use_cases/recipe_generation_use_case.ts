import { RECIPE_GENERATION_BATCH_SIZE } from '../constants.ts'
import { RecipeApplicationRepository } from '../repositories/recipe_application_repository.ts'
import {
  RecipeGenerationBase,
  type RecipeGenerationRequest,
  type RecipeGenerationResponse,
} from './recipe_generation_base_use_case.ts'
import { RecipeGenerationGraph } from '../workflows/recipe_generation/recipe_generation_graph.ts'
import { RecipeNameGenerationGraph } from '../workflows/recipe_name_generation/recipe_name_generation_graph.ts'
import { RecipeGenerationResultBuilder } from '../services/recipe_generation_result_builder.ts'
import { GenerationCostAggregator } from '../services/generation_cost_aggregator.ts'
import { inject } from '@adonisjs/core'
import { textUsage } from '../services/openrouter_text_response_schema.ts'
import env from '#start/env'

@inject()
export class RecipeGenerationUseCase extends RecipeGenerationBase {
  constructor(
    private readonly recipeNameGenerationGraph: RecipeNameGenerationGraph,
    private readonly recipeGenerationGraph: RecipeGenerationGraph,
    private readonly recipeRepository: RecipeApplicationRepository,
    private readonly resultBuilder: RecipeGenerationResultBuilder
  ) {
    super()
  }

  async execute(input: RecipeGenerationRequest): Promise<RecipeGenerationResponse> {
    const startedAt = performance.now()

    try {
      this.recipeRepository.validateOwnerId?.(input.ownerId)

      const { acceptedRecipeNames, modelResponses } = await this.recipeNameGenerationGraph.execute({
        prompt: input.prompt,
        selectedMealTimes: input.selectedMealTimes ?? [],
        ownerId: input.ownerId,
      })

      if (acceptedRecipeNames.length !== RECIPE_GENERATION_BATCH_SIZE) {
        throw new Error('Le batch de noms de recettes est incomplet.')
      }

      const recipeGenerationResults = await this.recipeGenerationGraph.execute(
        acceptedRecipeNames.map((candidate) => ({
          prompt: candidate.prompt,
          generatedRecipeName: candidate.name,
          requiredMealTimeSlug: candidate.requiredMealTimeSlug,
        }))
      )

      const generationCostAggregator = new GenerationCostAggregator([
        'recipe_names',
        'recipes',
        'images',
      ])

      for (const response of modelResponses) {
        generationCostAggregator.add('recipe_names', textUsage(response.raw.response_metadata))
      }

      for (const recipeResult of recipeGenerationResults) {
        if (recipeResult instanceof Error) continue

        if (recipeResult.recipe) {
          generationCostAggregator.add(
            'recipes',
            textUsage(recipeResult.recipe.raw.response_metadata)
          )
        }
        if (recipeResult.image) {
          generationCostAggregator.add('images', {
            model: env.get('OPENROUTER_IMAGE_MODEL'),
            cost: recipeResult.image.usage.cost,
            total_tokens: recipeResult.image.usage.total_tokens,
          })
        }
      }

      const costs = generationCostAggregator.build()

      const result = {
        ...this.resultBuilder.build(input.ownerId, recipeGenerationResults, costs),
        durationMs: Math.round(performance.now() - startedAt),
      }

      return result
    } catch (error) {
      throw error
    }
  }
}
