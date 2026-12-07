import type { MealTime } from '../constants.ts'
import type { BatchCosts } from '../services/recipe_generation_costs.ts'
import type { RecipeContent } from '../data/resources/recipe/recipe_content.resource.schema.ts'

export type GeneratedRecipe = RecipeContent & {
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
