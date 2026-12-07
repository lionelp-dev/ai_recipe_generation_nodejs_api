import { RECIPE_DISCOVERY_BATCH_SIZE, RECIPE_DISCOVERY_MAX_CONCURRENCY } from '../constants.ts'
import { RecipeApplicationRepository } from '../repositories/recipe_application_repository.ts'
import {
  RecipeGenerationBase,
  type RecipeGenerationRequest,
  type RecipeGenerationResponse,
} from './recipe_generation_base_use_case.ts'
import { RecipeGenerationGraph } from '../workflows/recipe_generation/recipe_generation_graph.ts'
import { RecipeNameGenerationGraph } from '../workflows/recipe_name_generation/recipe_name_generation_graph.ts'
import { RecipeNameRequestFactory } from '../services/recipe_name_request_factory.ts'
import { RecipeGenerationResultBuilder } from '../services/recipe_generation_result_builder.ts'
import { addCost, buildBatchCosts } from '../services/recipe_generation_costs.ts'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'

@inject()
export class RecipeGenerationUseCase extends RecipeGenerationBase {
  constructor(
    private readonly recipeNameRequestFactory: RecipeNameRequestFactory,
    private readonly recipeNameGenerationGraph: RecipeNameGenerationGraph,
    private readonly recipeGenerationGraph: RecipeGenerationGraph,
    private readonly resultBuilder: RecipeGenerationResultBuilder,
    private readonly recipeRepository: RecipeApplicationRepository
  ) {
    super()
  }

  async execute(input: RecipeGenerationRequest): Promise<RecipeGenerationResponse> {
    const startedAt = performance.now()

    try {
      this.recipeRepository.validateOwnerId?.(input.ownerId)

      const nameGenerationResult = await this.recipeNameGenerationGraph.invoke(
        {
          recipeNameRequestsPending: this.recipeNameRequestFactory.create(
            input.prompt,
            input.selectedMealTimes ?? []
          ),
        },
        this.recipeRepository,
        input.ownerId
      )

      const recipeNameCandidates = nameGenerationResult.recipeNameResultsAccepted
      if (recipeNameCandidates.length !== RECIPE_DISCOVERY_BATCH_SIZE) {
        throw new Error('Le batch de noms de recettes est incomplet.')
      }

      const { results, textTotalCost, imageTotalCost } = await this.recipeGenerationGraph.execute(
        recipeNameCandidates.map((candidate) => ({
          prompt: candidate.prompt,
          generatedRecipeName: candidate.name,
          requiredMealTimeSlug: candidate.requiredMealTimeSlug,
        })),
        { maxConcurrency: RECIPE_DISCOVERY_MAX_CONCURRENCY }
      )

      const costs = buildBatchCosts({
        text: addCost(nameGenerationResult.textTotalCost, textTotalCost),
        image: imageTotalCost,
      })
      const result = {
        ...this.resultBuilder.build(input.ownerId, results, costs),
        durationMs: Math.round(performance.now() - startedAt),
      }

      logger.info(
        {
          ownerId: input.ownerId,
          recipeCount: result.recipes.length,
          failedRecipeCount: result.failedRecipeCount,
          durationMs: Math.round(performance.now() - startedAt),
        },
        'Recipe generation completed'
      )

      return result
    } catch (error) {
      logger.warn(
        {
          ownerId: input.ownerId,
          durationMs: Math.round(performance.now() - startedAt),
        },
        'Recipe generation failed'
      )
      throw error
    }
  }
}
