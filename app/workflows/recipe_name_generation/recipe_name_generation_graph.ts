import { END, START, StateGraph } from '@langchain/langgraph'
import { inject } from '@adonisjs/core'
import { RECIPE_GENERATION_BATCH_SIZE } from '../../constants.ts'
import type { MealTime } from '../../constants.ts'
import { RecipeNameRequestFactory } from '../../services/recipe_name_request_factory.ts'
import { RecipeCheckDuplicateNamesNode } from './nodes/recipe_check_duplicate_names_node.ts'
import { RecipeGenerateNamesNode } from './nodes/recipe_generate_names_node.ts'
import { RecipeNameGenerationState } from './recipe_name_generation_state.ts'
import { recipeNameGenerationContextSchema } from './recipe_name_generation_context.ts'

@inject()
export class RecipeNameGenerationGraph {
  constructor(
    private readonly recipeNameRequestFactory: RecipeNameRequestFactory,
    private readonly recipeGenerateNamesNode: RecipeGenerateNamesNode,
    private readonly recipeCheckDuplicateNamesNode: RecipeCheckDuplicateNamesNode
  ) {}

  async execute(input: (typeof RecipeNameGenerationState.State)['input'] & { ownerId: string }) {
    const state = await new StateGraph({
      state: RecipeNameGenerationState,
      context: recipeNameGenerationContextSchema,
    })
      .addNode('recipe_generate_names', this.recipeGenerateNamesNode.execute)
      .addNode('recipe_check_duplicate_names', this.recipeCheckDuplicateNamesNode.execute)
      .addEdge(START, 'recipe_generate_names')
      .addEdge('recipe_generate_names', 'recipe_check_duplicate_names')
      .addConditionalEdges(
        'recipe_check_duplicate_names',
        (currentState) =>
          currentState.output.acceptedRecipeNames.length === RECIPE_GENERATION_BATCH_SIZE
            ? END
            : 'recipe_generate_names',
        ['recipe_generate_names', END]
      )
      .compile()
      .invoke(
        {
          input: {
            pendingRequests: this.recipeNameRequestFactory.create(
              input.prompt,
              input.selectedMealTimes
            ),
          },
        },
        { context: { ownerId: input.ownerId } }
      )
    return state.output
  }
}
