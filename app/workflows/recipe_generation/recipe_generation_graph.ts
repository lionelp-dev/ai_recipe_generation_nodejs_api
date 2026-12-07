import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import { addCost } from '../../services/recipe_generation_costs.ts'
import { RecipeGenerateImageNode } from './nodes/recipe_generate_image_node.ts'
import { RecipeGenerateContentNode } from './nodes/recipe_generate_content_node.ts'
import { RecipeGenerationState } from './recipe_generation_state.ts'

@inject()
export class RecipeGenerationGraph {
  private readonly graph

  constructor(
    recipeGenerateContentNode: RecipeGenerateContentNode,
    recipeGenerateImageNode: RecipeGenerateImageNode
  ) {
    this.graph = new StateGraph({ state: RecipeGenerationState })
      .addNode('recipe_generate_content', recipeGenerateContentNode.execute)
      .addNode('recipe_generate_image', recipeGenerateImageNode.execute)
      .addEdge(START, 'recipe_generate_content')
      .addEdge('recipe_generate_content', 'recipe_generate_image')
      .addEdge('recipe_generate_image', END)
      .compile()
  }

  async execute(
    inputs: Pick<
      typeof RecipeGenerationState.State,
      'prompt' | 'generatedRecipeName' | 'requiredMealTimeSlug'
    >[],
    options: { maxConcurrency: number }
  ) {
    const results = await this.graph.batch(inputs, options, { returnExceptions: true })
    let textTotalCost: number | null = 0
    let imageTotalCost: number | null = 0

    for (const result of results) {
      if (result instanceof Error) {
        textTotalCost = null
        continue
      }

      textTotalCost = addCost(textTotalCost, result.recipeContentGenerationCost?.cost ?? null)
      imageTotalCost = addCost(imageTotalCost, result.recipeImageGenerationCost?.cost ?? null)
    }

    return { results, textTotalCost, imageTotalCost }
  }
}
