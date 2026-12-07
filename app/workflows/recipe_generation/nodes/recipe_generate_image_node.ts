import type { GraphNode } from '@langchain/langgraph'
import { RecipeImageOpenRouterGenerator } from '../../../services/recipe_image_openrouter_generator.ts'
import { type RecipeGenerationState } from '../recipe_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeGenerateImageNode {
  constructor(private readonly imageGenerator: RecipeImageOpenRouterGenerator) {}

  execute: GraphNode<typeof RecipeGenerationState> = async (state) => {
    if (!state.recipeContent) return { recipeImageDataUrl: null, recipeImageGenerationFailed: true }

    const { dataUrl: recipeImageDataUrl, cost } = await this.imageGenerator.generateDataUrl(
      state.recipeContent.name
    )

    return {
      recipeImageDataUrl,
      recipeImageGenerationFailed: recipeImageDataUrl === null,
      recipeImageGenerationCost: cost,
    }
  }
}
