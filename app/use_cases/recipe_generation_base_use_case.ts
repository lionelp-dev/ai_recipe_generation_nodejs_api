import type { MealTime } from '../constants.ts'
import type { BatchCosts } from '../services/generation_cost_aggregator.ts'
import type { Recipe } from '../data/resources/recipe/recipe.resource.schema.ts'

export type GeneratedRecipe = Recipe & {
  image_generation_failed: boolean
}

export type RecipeGenerationRequest = {
  ownerId?: number
  prompt: string
  selectedMealTimes?: MealTime[]
}

export type RecipeGenerationResponse = {
  recipes: GeneratedRecipe[]
  costs: BatchCosts
  failedRecipeCount: number
}

export abstract class RecipeGenerationBase {
  abstract execute(request: RecipeGenerationRequest): Promise<RecipeGenerationResponse>
}
