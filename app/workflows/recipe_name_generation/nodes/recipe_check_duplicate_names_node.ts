import type { GraphNode } from '@langchain/langgraph'
import { type RecipeNameGenerationState } from '../recipe_name_generation_state.ts'
import { RecipeRepository } from '../../../repositories/recipe_repository.ts'

export class RecipeCheckDuplicateNamesNode {
  constructor(
    private readonly repository: Pick<RecipeRepository, 'findExistingRecipeNames'>,
    private readonly ownerId?: number
  ) {}

  execute: GraphNode<typeof RecipeNameGenerationState> = async (state) => {
    if (state.recipeNameResultsGenerated.length === 0) {
      throw new Error('Aucun nom de recette généré à vérifier.')
    }

    const generatedNames = state.recipeNameResultsGenerated.map(
      (recipeNameResult) => recipeNameResult.name
    )
    const existingNames = await this.repository.findExistingRecipeNames(
      generatedNames,
      this.ownerId
    )
    const existingNameSet = new Set(existingNames.map(RecipeRepository.normalizeRecipeName))
    const acceptedNameSet = new Set(
      state.recipeNameResultsAccepted.map((recipeNameResult) =>
        RecipeRepository.normalizeRecipeName(recipeNameResult.name)
      )
    )
    const recipeNameResultsAccepted = [...state.recipeNameResultsAccepted]
    const recipeNameRequestsPending = [] as typeof state.recipeNameRequestsPending
    const rejectedRecipeNames: string[] = []

    for (const recipeNameResult of state.recipeNameResultsGenerated) {
      const normalizedName = RecipeRepository.normalizeRecipeName(recipeNameResult.name)

      if (existingNameSet.has(normalizedName) || acceptedNameSet.has(normalizedName)) {
        recipeNameRequestsPending.push({
          prompt: recipeNameResult.prompt,
          requiredMealTimeSlug: recipeNameResult.requiredMealTimeSlug,
        })
        rejectedRecipeNames.push(recipeNameResult.name)
        continue
      }

      acceptedNameSet.add(normalizedName)
      recipeNameResultsAccepted.push(recipeNameResult)
    }

    return {
      recipeNameResultsAccepted,
      recipeNameRequestsPending,
      recipeNameResultsGenerated: [],
      recipeNamesExcluded: [
        ...new Set([
          ...state.recipeNamesExcluded,
          ...recipeNameResultsAccepted.map((recipeNameResult) => recipeNameResult.name),
          ...rejectedRecipeNames,
        ]),
      ],
    }
  }
}
