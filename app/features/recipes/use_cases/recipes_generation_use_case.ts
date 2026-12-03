import type {
  RecipeDiscoveryInput,
  RecipeDiscoveryResult,
} from '../contracts/recipe_discovery_use_case_contracts.ts'
import { RecipeDiscoveryUseCase } from '../contracts/recipe_discovery_use_case_contracts.ts'
import { RecipeGenerationService } from '../services/recipe_generation_service.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipesGenerationUseCase extends RecipeDiscoveryUseCase {
  constructor(private readonly generationService: RecipeGenerationService) {
    super()
  }

  async execute(input: RecipeDiscoveryInput): Promise<RecipeDiscoveryResult> {
    if (!input.ownerId || !Number.isInteger(input.ownerId) || input.ownerId <= 0) {
      throw new Error(
        'owner_id est requis pour générer des recettes pour un utilisateur de l’application.'
      )
    }

    return this.generationService.generate(input, {
      source: 'application',
      ownerId: input.ownerId,
    })
  }
}
