import { RECIPE_GENERATION_BATCH_SIZE } from '../constants.ts'
import {
  RecipeGenerationBase,
  type RecipeGenerationResponse,
} from './recipe_generation_base_use_case.ts'
import { RecipeBookRepository } from '../repositories/recipe_book_repository.ts'
import { inject } from '@adonisjs/core'
import { GenerationCostAggregator } from '../services/generation_cost_aggregator.ts'

@inject()
export class RecipesBookUseCase extends RecipeGenerationBase {
  constructor(private readonly recipeBookRepository: RecipeBookRepository) {
    super()
  }

  async execute(): Promise<RecipeGenerationResponse> {
    const recipes = await this.recipeBookRepository.findRandomRecipes(RECIPE_GENERATION_BATCH_SIZE)

    return {
      recipes,
      failedRecipeCount: 0,
      costs: new GenerationCostAggregator(['recipe_names', 'recipes', 'images']).build(),
    }
  }
}
