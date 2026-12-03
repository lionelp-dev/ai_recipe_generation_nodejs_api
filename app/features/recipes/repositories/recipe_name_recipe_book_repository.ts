import db from '@adonisjs/lucid/services/db'
import { normalizeRecipeName } from '../utils/normalize_recipe_name.ts'

type RecipeRow = { name: string }

/**
 * Recipe names are deduplicated across the entire recipe book, without an owner.
 */
export class RecipeNameRecipeBookRepository {
  async findExistingRecipeNames(names: string[]) {
    if (names.length === 0) return []

    const requestedNames = new Set(names.map(normalizeRecipeName))
    const recipes = (await db
      .connection('recipe_book')
      .from('recipes')
      .select('name')) as RecipeRow[]

    return recipes
      .map((recipe) => recipe.name)
      .filter((name) => requestedNames.has(normalizeRecipeName(name)))
  }
}
