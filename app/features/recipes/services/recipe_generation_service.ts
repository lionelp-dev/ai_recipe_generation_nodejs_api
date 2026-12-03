import { RECIPE_DISCOVERY_BATCH_SIZE, RECIPE_DISCOVERY_MAX_CONCURRENCY } from '../constants.ts'
import type { RecipeNameDeduplicationScope } from '../contexts/recipe_name_generation_context.ts'
import type {
  RecipeDiscoveryInput,
  RecipeDiscoveryResult,
} from '../contracts/recipe_discovery_use_case_contracts.ts'
import { RecipeGenerationGraph } from '../graphs/recipe_generation_graph.ts'
import { RecipeNameGenerationGraph } from '../graphs/recipe_name_generation_graph.ts'
import { RecipeNameRequestFactory } from './recipe_name_request_factory.ts'
import { RecipesGenerationResultBuilder } from './recipes_generation_result_builder.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeGenerationService {
  constructor(
    private readonly recipeNameGenerationGraph: RecipeNameGenerationGraph,
    private readonly recipeGenerationGraph: RecipeGenerationGraph,
    private readonly recipeNameRequestFactory: RecipeNameRequestFactory,
    private readonly resultBuilder: RecipesGenerationResultBuilder
  ) {}

  async generate(
    input: RecipeDiscoveryInput,
    deduplicationScope: RecipeNameDeduplicationScope
  ): Promise<RecipeDiscoveryResult> {
    const nameGenerationResult = await this.recipeNameGenerationGraph.invoke(
      {
        pendingRecipeNameRequests: this.recipeNameRequestFactory.create(
          input.prompt,
          input.selectedMealTimes
        ),
      },
      { deduplicationScope }
    )

    const recipeNameCandidates = nameGenerationResult.acceptedRecipeNameResults
    if (recipeNameCandidates.length !== RECIPE_DISCOVERY_BATCH_SIZE) {
      throw new Error('Le batch de noms de recettes est incomplet.')
    }

    const contentGenerationResults = await this.recipeGenerationGraph.execute(
      recipeNameCandidates.map((candidate) => ({
        prompt: candidate.prompt,
        generatedRecipeName: candidate.name,
        requiredMealTimeSlug: candidate.requiredMealTimeSlug,
      })),
      { maxConcurrency: RECIPE_DISCOVERY_MAX_CONCURRENCY }
    )

    return this.resultBuilder.build(
      input.ownerId,
      nameGenerationResult.generationCosts,
      contentGenerationResults
    )
  }
}
