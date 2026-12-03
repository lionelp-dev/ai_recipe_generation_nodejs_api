import type { GraphNode } from '@langchain/langgraph'
import { RECIPE_METADATA } from '../constants.ts'
import { OpenRouterRecipeGenerator } from '../services/openrouter_recipe_generator.ts'
import { type RecipeGenerationState } from '../state/recipe_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class GenerateRecipeNode {
  constructor(private readonly recipeGenerator: OpenRouterRecipeGenerator) {}

  execute: GraphNode<typeof RecipeGenerationState> = async (state) => {
    const recipeMetadataForGeneration = state.requiredMealTimeSlug
      ? {
          ...RECIPE_METADATA,
          mealTimes: RECIPE_METADATA.mealTimes.filter(
            (mealTime) => mealTime.slug === state.requiredMealTimeSlug
          ),
        }
      : RECIPE_METADATA

    if (recipeMetadataForGeneration.mealTimes.length === 0) {
      throw new Error('Le moment de repas imposé est absent du catalogue.')
    }

    const { recipe: generatedRecipeDraft, cost } = await this.recipeGenerator.generate({
      prompt: state.prompt,
      name: state.generatedRecipeName,
      recipeMetadata: recipeMetadataForGeneration,
    })
    const mealTimeIdBySlug = new Map<string, number>(
      recipeMetadataForGeneration.mealTimes.map((mealTime) => [mealTime.slug, mealTime.id])
    )
    const { meal_times: mealTimes, ...recipe } = generatedRecipeDraft

    return {
      generatedRecipe: {
        ...recipe,
        // The name was already selected and de-duplicated by the name graph.
        // The content model must not be allowed to replace it with a new name
        // that bypasses that check.
        name: state.generatedRecipeName,
        meal_times: mealTimes.map((mealTime) => ({
          id: mealTimeIdBySlug.get(mealTime.slug)!,
          slug: mealTime.slug,
        })),
      },
      textGenerationCost: cost,
    }
  }
}
