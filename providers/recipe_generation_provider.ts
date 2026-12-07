import type { ApplicationService } from '@adonisjs/core/types'
import { Logger } from '@adonisjs/core/logger'
import env from '#start/env'
import { RecipeImageOpenRouterGenerator } from '../app/services/recipe_image_openrouter_generator.ts'
import { TraceExternalCall } from '../app/services/trace_external_call.ts'
import { RecipeGenerationBase } from '../app/use_cases/recipe_generation_base_use_case.ts'
import { RecipesBookUseCase } from '../app/use_cases/recipes_book_use_case.ts'
import { RecipeGenerationUseCase } from '../app/use_cases/recipe_generation_use_case.ts'

export default class RecipeGenerationProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.bind(RecipeImageOpenRouterGenerator, async (resolver) => {
      return new RecipeImageOpenRouterGenerator(
        {},
        await resolver.make(Logger),
        await resolver.make(TraceExternalCall)
      )
    })

    this.app.container.bind(RecipeGenerationBase, async (resolver) => {
      const mode = env.get('RECIPE_DISCOVERY_MODE')

      return mode === 'read'
        ? resolver.make(RecipesBookUseCase)
        : resolver.make(RecipeGenerationUseCase)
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
