import { RECIPE_DISCOVERY_BATCH_SIZE } from '../constants.ts'
import {
  aggregateBatchCosts,
  emptyGenerationCost,
  type BatchCosts,
  type GenerationCost,
} from '../contracts/generation_costs.ts'
import type {
  DiscoveredRecipe,
  RecipeDiscoveryResult,
} from '../contracts/recipe_discovery_use_case_contracts.ts'
import type { RecipeGenerationGraph } from '../graphs/recipe_generation_graph.ts'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'

type ContentGenerationResults = Awaited<ReturnType<RecipeGenerationGraph['execute']>>

@inject()
export class RecipesGenerationResultBuilder {
  build(
    ownerId: number | undefined,
    nameGenerationCosts: GenerationCost[],
    contentGenerationResults: ContentGenerationResults
  ): RecipeDiscoveryResult {
    const recipes = this.collectRecipes(ownerId, contentGenerationResults)

    return {
      recipes,
      failedRecipeCount: RECIPE_DISCOVERY_BATCH_SIZE - recipes.length,
      costs: this.collectCosts(nameGenerationCosts, contentGenerationResults),
    }
  }

  private collectRecipes(
    ownerId: number | undefined,
    contentGenerationResults: ContentGenerationResults
  ): DiscoveredRecipe[] {
    const recipes: DiscoveredRecipe[] = []

    for (const [index, result] of contentGenerationResults.entries()) {
      const request = index + 1

      if (result instanceof Error) {
        logger.error({ err: result, ownerId, request }, 'Recipe content generation request failed')
        continue
      }

      if (!result.generatedRecipe) {
        logger.error(
          { ownerId, request },
          'Recipe content generation request completed without a recipe'
        )
        continue
      }

      if (result.imageGenerationFailed) {
        logger.warn(
          { ownerId, request, recipeName: result.generatedRecipe.name },
          'Recipe content generation request excluded because image generation failed'
        )
        continue
      }

      recipes.push({
        ...result.generatedRecipe,
        image_data_url: result.imageDataUrl,
        image_generation_failed: false,
      })
    }

    return recipes
  }

  private collectCosts(
    nameGenerationCosts: GenerationCost[],
    contentGenerationResults: ContentGenerationResults
  ): BatchCosts {
    const textCosts =
      nameGenerationCosts.length > 0 ? [...nameGenerationCosts] : [emptyGenerationCost()]
    const imageCosts: GenerationCost[] = []

    for (const result of contentGenerationResults) {
      if (result instanceof Error) {
        textCosts.push(emptyGenerationCost())
        continue
      }

      textCosts.push(result.textGenerationCost ?? emptyGenerationCost())
      imageCosts.push(result.imageGenerationCost ?? emptyGenerationCost())
    }

    return aggregateBatchCosts(textCosts, imageCosts)
  }
}
