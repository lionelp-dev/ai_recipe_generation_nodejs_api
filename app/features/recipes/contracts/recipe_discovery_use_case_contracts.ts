import type { MealTime } from '../constants.ts'
import type { BatchCosts } from './generation_costs.ts'
import type { GeneratedRecipe } from './recipe_content_generation_contracts.ts'

export type DiscoveredRecipe = GeneratedRecipe & {
  image_data_url: string | null
  image_generation_failed: boolean
}

export type RecipeDiscoveryInput = {
  ownerId?: number
  prompt: string
  selectedMealTimes: MealTime[]
}

export type RecipeDiscoveryResult = {
  recipes: DiscoveredRecipe[]
  failedRecipeCount: number
  costs: BatchCosts
}

export abstract class RecipeDiscoveryUseCase {
  abstract execute(input: RecipeDiscoveryInput): Promise<RecipeDiscoveryResult>
}
