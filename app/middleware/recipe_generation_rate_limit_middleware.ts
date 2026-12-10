import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import env from '#start/env'
import { recipeGenerationThrottle } from '#start/rate_limiter'
import z from 'zod'

const ownerSchema = z.number().int().positive()

export default class RecipeGenerationRateLimitMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const { request, response } = ctx
    if (env.get('RECIPE_GENERATION_MODE') !== 'generate') return next()

    const owner = ownerSchema.safeParse(request.input('owner_id'))
    if (!owner.success) {
      return response.status(422).send({
        errors: { owner_id: ['owner_id doit être un entier strictement positif.'] },
      })
    }

    return recipeGenerationThrottle(ctx, next)
  }
}
