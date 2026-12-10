import { RECIPE_GENERATION_BATCH_SIZE } from '../constants.ts'
import type { BatchCosts } from './generation_cost_aggregator.ts'
import type {
  GeneratedRecipe,
  RecipeGenerationResponse,
} from '../use_cases/recipe_generation_base_use_case.ts'
import type { RecipeGenerationGraph } from '../workflows/recipe_generation/recipe_generation_graph.ts'
import { inject } from '@adonisjs/core'
import { Logger } from '@adonisjs/core/logger'

type RecipeGenerationResults = Awaited<ReturnType<RecipeGenerationGraph['execute']>>

@inject()
export class RecipeGenerationResultBuilder {
  constructor(private readonly logger: Logger) {}

  build(
    ownerId: number | undefined,
    recipeGenerationResults: RecipeGenerationResults,
    costs: BatchCosts
  ): RecipeGenerationResponse {
    const recipes = this.collectRecipes(ownerId, recipeGenerationResults)

    return {
      recipes,
      failedRecipeCount: RECIPE_GENERATION_BATCH_SIZE - recipes.length,
      costs,
    }
  }

  private collectRecipes(
    ownerId: number | undefined,
    recipeGenerationResults: RecipeGenerationResults
  ): GeneratedRecipe[] {
    const recipes: GeneratedRecipe[] = []

    for (const [index, result] of recipeGenerationResults.entries()) {
      const request = index + 1

      if (result instanceof Error) {
        this.logger.error(
          { error: result.name, ownerId, request },
          'Recipe generation request failed'
        )
        continue
      }

      const recipe = result.recipe?.parsed
      if (!recipe) {
        this.logger.error(
          { ownerId, request },
          'Recipe generation request completed without a recipe'
        )
        continue
      }

      const image = result.image?.data[0]
      if (!image) {
        this.logger.warn(
          { ownerId, request, recipeName: recipe.name },
          'Recipe generation request excluded because image generation failed'
        )
        continue
      }

      recipes.push({
        ...recipe,
        image_data_url: `data:${image.media_type};base64,${image.b64_json}`,
        image_generation_failed: false,
      })
    }

    return recipes
  }
}
