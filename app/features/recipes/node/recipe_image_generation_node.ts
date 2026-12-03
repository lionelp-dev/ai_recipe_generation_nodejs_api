import type { GraphNode } from '@langchain/langgraph'
import { OpenRouterRecipeImageGenerator } from '../services/openrouter_recipe_image_generator.ts'
import { type RecipeGenerationState } from '../state/recipe_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeImageGenerationNode {
  constructor(private readonly imageGenerator: OpenRouterRecipeImageGenerator) {}

  execute: GraphNode<typeof RecipeGenerationState> = async (state) => {
    if (!state.generatedRecipe) return { imageDataUrl: null, imageGenerationFailed: true }

    const { dataUrl: imageDataUrl, cost } = await this.imageGenerator.generateDataUrl(
      state.generatedRecipe.name
    )

    return { imageDataUrl, imageGenerationFailed: imageDataUrl === null, imageGenerationCost: cost }
  }
}
