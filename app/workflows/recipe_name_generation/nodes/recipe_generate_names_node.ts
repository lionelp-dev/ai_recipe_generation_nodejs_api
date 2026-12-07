import type { GraphNode } from '@langchain/langgraph'
import { RecipeNameOpenRouterGenerator } from '../../../services/recipe_name_openrouter_generator.ts'
import { type RecipeNameGenerationState } from '../recipe_name_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipeGenerateNamesNode {
  constructor(private readonly recipeNameGenerator: RecipeNameOpenRouterGenerator) {}

  execute: GraphNode<typeof RecipeNameGenerationState> = async (state) => {
    if (state.recipeNameRequestsPending.length === 0) {
      throw new Error('Aucun nom de recette ne manque dans le batch.')
    }

    const { names, cost } = await this.recipeNameGenerator.generate({
      requests: state.recipeNameRequestsPending,
      excludedNames: state.recipeNamesExcluded,
    })

    if (names.length !== state.recipeNameRequestsPending.length) {
      throw new Error('La génération de noms de recettes est incomplète.')
    }

    return {
      recipeNameResultsGenerated: state.recipeNameRequestsPending.map((request, index) => ({
        ...request,
        name: names[index]!,
      })),
      recipeNameGenerationCosts: [...state.recipeNameGenerationCosts, cost],
    }
  }
}
