import type { GraphNode } from '@langchain/langgraph'
import { OpenRouterImageGenerator } from '../../../services/openrouter_image_generator.ts'
import { type RecipeGenerationState } from '../recipe_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeGenerateImageNode {
  constructor(private readonly imageGenerator: OpenRouterImageGenerator) {}

  execute: GraphNode<typeof RecipeGenerationState> = async (state) => {
    const recipe = state.output.recipe?.parsed
    if (!recipe) return {}

    try {
      const recipeImageResponse = await this.imageGenerator.generateImage(recipe.name)
      return { output: { ...state.output, image: recipeImageResponse } }
    } catch (error) {
      throw new Error(
        `Recipe image generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }
}
