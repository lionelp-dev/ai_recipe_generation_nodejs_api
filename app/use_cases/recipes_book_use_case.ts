import { RECIPE_DISCOVERY_BATCH_SIZE } from '../constants.ts'
import {
  RecipeGenerationBase,
  type RecipeGenerationResponse,
} from './recipe_generation_base_use_case.ts'
import { RecipeBookRepository } from '../repositories/recipe_book_repository.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipesBookUseCase extends RecipeGenerationBase {
  constructor(private readonly recipeBookRepository: RecipeBookRepository) {
    super()
  }

  async execute(): Promise<RecipeGenerationResponse> {
    const recipes = await this.recipeBookRepository.findRandomRecipes(RECIPE_DISCOVERY_BATCH_SIZE)

    return {
      recipes,
      failedRecipeCount: 0,
      costs: {
        currency: 'USD',
        total_cost: 0,
        text_total_cost: 0,
        image_total_cost: 0,
        is_complete: true,
      },
    }
  }
}
