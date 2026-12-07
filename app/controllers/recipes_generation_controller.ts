import { MEAL_TIME, type MealTime } from '../constants.ts'
import { RecipeGenerationBase } from '../use_cases/recipe_generation_base_use_case.ts'
import env from '#start/env'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import z from 'zod'

const mealTimeSchema = z.enum(MEAL_TIME) satisfies z.ZodType<MealTime>

const recipesGenerationRequestSchema = z.object({
  owner_id: z.number().int().positive().optional(),
  prompt: z.string().trim().min(3).max(5000),
  selected_meal_times: z.array(mealTimeSchema).max(4).default([]),
})

@inject()
export default class RecipesGenerationController {
  constructor(private readonly recipeGeneration: RecipeGenerationBase) {}

  async discover({ request, response }: HttpContext) {
    const parsed = recipesGenerationRequestSchema.safeParse(request.all())

    if (!parsed.success) {
      return response.status(422).send({ errors: z.flattenError(parsed.error).fieldErrors })
    }

    if (env.get('RECIPE_DISCOVERY_MODE') === 'generate' && parsed.data.owner_id === undefined) {
      return response
        .status(422)
        .send({ errors: { owner_id: ['owner_id est requis en mode generate.'] } })
    }

    const result = await this.recipeGeneration.execute({
      ownerId: parsed.data.owner_id,
      prompt: parsed.data.prompt,
    })
    logger.info(
      {
        ownerId: parsed.data.owner_id,
        recipeCount: result.recipes.length,
        failedRecipeCount: result.failedRecipeCount,
        costs: result.costs,
      },
      'Recipe discovery completed'
    )

    return result
  }
}
