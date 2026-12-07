import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import { RECIPE_DISCOVERY_BATCH_SIZE } from '../../constants.ts'
import type { RecipeRepository } from '../../repositories/recipe_repository.ts'
import { addCost } from '../../services/recipe_generation_costs.ts'
import { RecipeCheckDuplicateNamesNode } from './nodes/recipe_check_duplicate_names_node.ts'
import { RecipeGenerateNamesNode } from './nodes/recipe_generate_names_node.ts'
import { RecipeNameGenerationState } from './recipe_name_generation_state.ts'

@inject()
export class RecipeNameGenerationGraph {
  constructor(private readonly recipeGenerateNamesNode: RecipeGenerateNamesNode) {}

  async invoke(
    input: Pick<typeof RecipeNameGenerationState.State, 'recipeNameRequestsPending'>,
    repository: Pick<RecipeRepository, 'findExistingRecipeNames'>,
    ownerId?: number
  ) {
    const recipeCheckDuplicateNamesNode = new RecipeCheckDuplicateNamesNode(repository, ownerId)
    const state = await new StateGraph({ state: RecipeNameGenerationState })
      .addNode('recipe_generate_names', this.recipeGenerateNamesNode.execute)
      .addNode('recipe_check_duplicate_names', recipeCheckDuplicateNamesNode.execute)
      .addEdge(START, 'recipe_generate_names')
      .addEdge('recipe_generate_names', 'recipe_check_duplicate_names')
      .addConditionalEdges(
        'recipe_check_duplicate_names',
        (currentState) =>
          currentState.recipeNameResultsAccepted.length === RECIPE_DISCOVERY_BATCH_SIZE
            ? END
            : 'recipe_generate_names',
        ['recipe_generate_names', END]
      )
      .compile()
      .invoke(input)

    const textTotalCost = state.recipeNameGenerationCosts.reduce<number | null>(
      (subtotal, { cost }) => addCost(subtotal, cost),
      state.recipeNameGenerationCosts.length === 0 ? null : 0
    )

    return { ...state, textTotalCost }
  }
}
