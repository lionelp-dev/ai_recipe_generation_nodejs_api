import type { GraphNode } from '@langchain/langgraph'
import { RECIPE_METADATA } from '../../../constants.ts'
import { RecipeOpenRouterGenerator } from '../../../services/recipe_openrouter_generator.ts'
import { type RecipeGenerationState } from '../recipe_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeGenerateNode {
  constructor(private readonly recipeGenerator: RecipeOpenRouterGenerator) {}

  execute: GraphNode<typeof RecipeGenerationState> = async (state) => {
    const recipeMetadataForGeneration = state.input.requiredMealTimeSlug
      ? {
          ...RECIPE_METADATA,
          mealTimes: RECIPE_METADATA.mealTimes.filter(
            (mealTime) => mealTime.slug === state.input.requiredMealTimeSlug
          ),
        }
      : RECIPE_METADATA

    if (recipeMetadataForGeneration.mealTimes.length === 0) {
      throw new Error('Le moment de repas imposé est absent du catalogue.')
    }

    const recipeResponse = await this.recipeGenerator.generate({
      prompt: state.input.prompt,
      name: state.input.generatedRecipeName,
      recipeMetadata: recipeMetadataForGeneration,
    })

    return { output: { ...state.output, recipe: recipeResponse } }
  }
}
