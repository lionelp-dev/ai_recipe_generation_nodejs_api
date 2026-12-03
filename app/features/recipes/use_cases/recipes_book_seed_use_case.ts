import type {
  RecipeDiscoveryInput,
  RecipeDiscoveryResult,
} from '../contracts/recipe_discovery_use_case_contracts.ts'
import { RecipeGenerationService } from '../services/recipe_generation_service.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipesBookSeedUseCase {
  constructor(private readonly generationService: RecipeGenerationService) {}

  execute(input: Omit<RecipeDiscoveryInput, 'ownerId'>): Promise<RecipeDiscoveryResult> {
    return this.generationService.generate(input, {
      source: 'recipe_book',
    })
  }
}
