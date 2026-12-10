import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import { RecipeGenerateImageNode } from './nodes/recipe_generate_image_node.ts'
import { RecipeGenerateNode } from './nodes/recipe_generate_node.ts'
import { RecipeGenerationState } from './recipe_generation_state.ts'
import { RECIPE_GENERATION_MAX_CONCURRENCY } from '../../constants.ts'

@inject()
export class RecipeGenerationGraph {
  constructor(
    private readonly recipeGenerateNode: RecipeGenerateNode,
    private readonly recipeGenerateImageNode: RecipeGenerateImageNode
  ) {}

  async execute(inputs: (typeof RecipeGenerationState.State)['input'][]) {
    const graph = new StateGraph({ state: RecipeGenerationState })
      .addNode('recipe_generate', this.recipeGenerateNode.execute)
      .addNode('recipe_generate_image', this.recipeGenerateImageNode.execute)
      .addEdge(START, 'recipe_generate')
      .addEdge('recipe_generate', 'recipe_generate_image')
      .addEdge('recipe_generate_image', END)
      .compile()
    const results = await graph.batch(
      inputs.map((input) => ({ input })),
      { maxConcurrency: RECIPE_GENERATION_MAX_CONCURRENCY },
      {
        returnExceptions: true,
      }
    )
    return results.map((result) => (result instanceof Error ? result : result.output))
  }
}
