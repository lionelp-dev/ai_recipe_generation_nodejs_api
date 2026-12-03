import { RECIPE_DISCOVERY_BATCH_SIZE } from '../constants.ts'
import type {
  DiscoveredRecipe,
  RecipeDiscoveryInput,
  RecipeDiscoveryResult,
} from '../contracts/recipe_discovery_use_case_contracts.ts'
import { RecipeDiscoveryUseCase } from '../contracts/recipe_discovery_use_case_contracts.ts'
import {
  RecipeBookRepository,
  type RecipeBookRecipe,
} from '../repositories/recipe_book_repository.ts'
import { inject } from '@adonisjs/core'

@inject()
export class RecipesBookReadUseCase extends RecipeDiscoveryUseCase {
  constructor(private readonly recipeBook: RecipeBookRepository) {
    super()
  }

  async execute(_input: RecipeDiscoveryInput): Promise<RecipeDiscoveryResult> {
    const storedRecipes = await this.recipeBook.findRandomRecipes(RECIPE_DISCOVERY_BATCH_SIZE)
    const recipes = await Promise.all(storedRecipes.map((recipe) => this.discoverRecipe(recipe)))

    return {
      recipes,
      failedRecipeCount: 0,
      costs: {
        currency: 'USD',
        total_cost: 0,
        text_total_cost: 0,
        image_total_cost: 0,
        is_complete: true,
      },
    }
  }

  private async discoverRecipe(recipe: RecipeBookRecipe): Promise<DiscoveredRecipe> {
    const { image_path: imagePath, ...discoveredRecipe } = recipe
    const imageDataUrl = await this.loadImageDataUrl(imagePath, recipe.name)

    return {
      ...discoveredRecipe,
      image_data_url: imageDataUrl,
      image_generation_failed: false,
    }
  }

  private async loadImageDataUrl(imagePath: string, recipeName: string): Promise<string> {
    if (imagePath.startsWith('data:')) return imagePath

    const response = await fetch(imagePath, { signal: AbortSignal.timeout(20_000) })
    if (!response.ok) throw new Error(`Image de la bibliothèque inaccessible : ${recipeName}`)

    const mimeType = response.headers.get('content-type')?.split(';')[0]?.toLowerCase()
    if (mimeType !== 'image/jpeg' && mimeType !== 'image/jpg' && mimeType !== 'image/png') {
      throw new Error(`Format d'image de la bibliothèque non supporté : ${recipeName}`)
    }

    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length > 5 * 1024 * 1024) {
      throw new Error(`Image de la bibliothèque trop volumineuse : ${recipeName}`)
    }

    return `data:${mimeType};base64,${bytes.toString('base64')}`
  }
}
