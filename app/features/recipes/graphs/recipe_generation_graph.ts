import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import { RecipeImageGenerationNode } from '../node/recipe_image_generation_node.ts'
import { GenerateRecipeNode } from '../node/generate_recipe_node.ts'
import { RecipeGenerationState } from '../state/recipe_generation_state.ts'

@inject()
export class RecipeGenerationGraph {
  private readonly graph

  constructor(
    generateRecipeNode: GenerateRecipeNode,
    recipeImageGenerationNode: RecipeImageGenerationNode
  ) {
    this.graph = new StateGraph({ state: RecipeGenerationState })
      .addNode('generate_recipe', generateRecipeNode.execute)
      .addNode('recipe_image_generation', recipeImageGenerationNode.execute)
      .addEdge(START, 'generate_recipe')
      .addEdge('generate_recipe', 'recipe_image_generation')
      .addEdge('recipe_image_generation', END)
      .compile()
  }

  execute(
    inputs: Pick<
      typeof RecipeGenerationState.State,
      'prompt' | 'generatedRecipeName' | 'requiredMealTimeSlug'
    >[],
    options: { maxConcurrency: number }
  ) {
    return this.graph.batch(inputs, options, { returnExceptions: true })
  }
}
