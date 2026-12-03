import type { ApplicationService } from '@adonisjs/core/types'
import env from '#start/env'
import { RecipeDiscoveryUseCase } from '../app/features/recipes/contracts/recipe_discovery_use_case_contracts.ts'
import { RecipesBookReadUseCase } from '../app/features/recipes/use_cases/recipes_book_read_use_case.ts'
import { RecipesGenerationUseCase } from '../app/features/recipes/use_cases/recipes_generation_use_case.ts'

export default class RecipeDiscoveryProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.singleton(RecipeDiscoveryUseCase, async (resolver) => {
      const mode = env.get('RECIPE_DISCOVERY_MODE')

      return mode === 'read'
        ? resolver.make(RecipesBookReadUseCase)
        : resolver.make(RecipesGenerationUseCase)
    })
  }

  async boot() {
    // Console commands (including seed) validate their own prerequisites.
    if (this.app.getEnvironment() !== 'web') return
    if (env.get('RECIPE_DISCOVERY_MODE') === 'read') {
      if (!env.get('RECIPE_BOOK_SQLITE_DB'))
        throw new Error('RECIPE_BOOK_SQLITE_DB est requise en mode read.')
      return
    }
    if (!env.get('OPENROUTER_API_KEY')) {
      throw new Error('OPENROUTER_API_KEY est requise en mode generate.')
    }
    if (env.get('NODE_ENV') === 'development') {
      if (!env.get('SQLITE_DB'))
        throw new Error('SQLITE_DB est requise en mode generate en développement.')
      return
    }
    for (const key of ['DB_HOST', 'DB_USERNAME', 'DB_DATABASE', 'DB_PASSWORD'] as const) {
      if (!env.get(key)) throw new Error(`${key} est requise en mode generate hors développement.`)
    }
  }
}
