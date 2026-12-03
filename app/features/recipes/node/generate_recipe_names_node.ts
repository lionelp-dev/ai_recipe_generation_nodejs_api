import type { GraphNode } from '@langchain/langgraph'
import type { RecipeNameGenerationContext } from '../contexts/recipe_name_generation_context.ts'
import { OpenRouterRecipeNameGenerator } from '../services/openrouter_recipe_name_generator.ts'
import { type RecipeNameGenerationState } from '../state/recipe_name_generation_state.ts'
import { inject } from '@adonisjs/core'

@inject()
export class GenerateRecipeNamesNode {
  constructor(private readonly recipeNameGenerator: OpenRouterRecipeNameGenerator) {}

  execute: GraphNode<typeof RecipeNameGenerationState, RecipeNameGenerationContext> = async (
    state
  ) => {
    if (state.pendingRecipeNameRequests.length === 0) {
      throw new Error('Aucun nom de recette ne manque dans le batch.')
    }

    const { names, cost } = await this.recipeNameGenerator.generate({
      requests: state.pendingRecipeNameRequests,
      excludedNames: state.excludedRecipeNames,
    })

    if (names.length !== state.pendingRecipeNameRequests.length) {
      throw new Error('La génération de noms de recettes est incomplète.')
    }

    return {
      generatedRecipeNameResults: state.pendingRecipeNameRequests.map((request, index) => ({
        ...request,
        name: names[index]!,
      })),
      generationCosts: [...state.generationCosts, cost],
    }
  }
}
