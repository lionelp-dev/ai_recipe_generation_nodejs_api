import { RECIPE_DISCOVERY_BATCH_SIZE } from '../constants.ts'
import type { BatchCosts } from './recipe_generation_costs.ts'
import type {
  GeneratedRecipe,
  RecipeGenerationResponse,
} from '../use_cases/recipe_generation_base_use_case.ts'
import type { RecipeGenerationGraph } from '../workflows/recipe_generation/recipe_generation_graph.ts'
import { inject } from '@adonisjs/core'
import { Logger } from '@adonisjs/core/logger'

type ContentGenerationResults = Awaited<ReturnType<RecipeGenerationGraph['execute']>>['results']

@inject()
export class RecipeGenerationResultBuilder {
  constructor(private readonly logger: Logger) {}

  build(
    ownerId: number | undefined,
    contentGenerationResults: ContentGenerationResults,
    costs: BatchCosts
  ): RecipeGenerationResponse {
    const recipes = this.collectRecipes(ownerId, contentGenerationResults)

    return {
      recipes,
      failedRecipeCount: RECIPE_DISCOVERY_BATCH_SIZE - recipes.length,
      costs,
    }
  }

  private collectRecipes(
    ownerId: number | undefined,
    contentGenerationResults: ContentGenerationResults
  ): GeneratedRecipe[] {
    const recipes: GeneratedRecipe[] = []

    for (const [index, result] of contentGenerationResults.entries()) {
      const request = index + 1

      if (result instanceof Error) {
        this.logger.error(
          { error: result.name, ownerId, request },
          'Recipe content generation request failed'
        )
        continue
      }

      if (!result.recipeContent) {
        this.logger.error(
          { ownerId, request },
          'Recipe content generation request completed without a recipe'
        )
        continue
      }

      if (result.recipeImageGenerationFailed) {
        this.logger.warn(
          { ownerId, request, recipeName: result.recipeContent.name },
          'Recipe content generation request excluded because image generation failed'
        )
        continue
      }

      recipes.push({
        ...result.recipeContent,
        image_data_url: result.recipeImageDataUrl,
        image_generation_failed: false,
      })
    }

    return recipes
  }
}
