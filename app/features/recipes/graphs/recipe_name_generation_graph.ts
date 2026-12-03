import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import {
  RecipeNameGenerationContextSchema,
  type RecipeNameGenerationContext,
} from '../contexts/recipe_name_generation_context.ts'
import { RECIPE_DISCOVERY_BATCH_SIZE } from '../constants.ts'
import { RecipesNameCheckDuplicateNode } from '../node/recipes_name_check_duplicate_node.ts'
import { GenerateRecipeNamesNode } from '../node/generate_recipe_names_node.ts'
import { RecipeNameGenerationState } from '../state/recipe_name_generation_state.ts'

@inject()
export class RecipeNameGenerationGraph {
  private readonly graph

  constructor(
    generateRecipeNamesNode: GenerateRecipeNamesNode,
    recipesNameCheckDuplicateNode: RecipesNameCheckDuplicateNode
  ) {
    this.graph = new StateGraph({
      state: RecipeNameGenerationState,
      context: RecipeNameGenerationContextSchema,
    })
      .addNode('generate_recipe_names', generateRecipeNamesNode.execute)
      .addNode('recipes_name_check_duplicate', recipesNameCheckDuplicateNode.execute)
      .addEdge(START, 'generate_recipe_names')
      .addEdge('generate_recipe_names', 'recipes_name_check_duplicate')
      .addConditionalEdges(
        'recipes_name_check_duplicate',
        (state) =>
          state.acceptedRecipeNameResults.length === RECIPE_DISCOVERY_BATCH_SIZE
            ? END
            : 'generate_recipe_names',
        ['generate_recipe_names', END]
      )
      .compile()
  }

  invoke(
    input: Pick<typeof RecipeNameGenerationState.State, 'pendingRecipeNameRequests'>,
    context: RecipeNameGenerationContext
  ) {
    return this.graph.invoke(input, { context })
  }
}
