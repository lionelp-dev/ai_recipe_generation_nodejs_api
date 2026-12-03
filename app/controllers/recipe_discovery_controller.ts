import { MEAL_TIME, type MealTime } from '../features/recipes/constants.ts'
import { RecipeDiscoveryUseCase } from '../features/recipes/contracts/recipe_discovery_use_case_contracts.ts'
import env from '#start/env'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import logger from '@adonisjs/core/services/logger'
import z from 'zod'

const mealTimeSchema = z.enum(MEAL_TIME) satisfies z.ZodType<MealTime>

const discoveryRequestSchema = z.object({
  owner_id: z.number().int().positive().optional(),
  prompt: z.string().trim().min(3).max(5000),
  selected_meal_times: z.array(mealTimeSchema).max(4).default([]),
})

@inject()
export default class RecipeDiscoveryController {
  constructor(private readonly recipeDiscoveryUseCase: RecipeDiscoveryUseCase) {}

  async discover({ request, response }: HttpContext) {
    const parsed = discoveryRequestSchema.safeParse(request.all())
    if (!parsed.success) {
      return response.status(422).send({ errors: z.flattenError(parsed.error).fieldErrors })
    }

    if (env.get('RECIPE_DISCOVERY_MODE') === 'generate' && !parsed.data.owner_id) {
      return response
        .status(422)
        .send({ errors: { owner_id: ['owner_id est requis en mode generate.'] } })
    }

    const result = await this.recipeDiscoveryUseCase.execute({
      ownerId: parsed.data.owner_id,
      prompt: parsed.data.prompt,
      selectedMealTimes: parsed.data.selected_meal_times,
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
