import db from '@adonisjs/lucid/services/db'
import { normalizeRecipeName } from '../utils/normalize_recipe_name.ts'

type RecipeNameRow = { name: string }

export class RecipeNameApplicationRepository {
  async findExistingRecipeNames(ownerId: number, names: string[]) {
    if (names.length === 0) return []

    const requestedNames = new Set(names.map(normalizeRecipeName))
    const recipes = (await db
      .connection('application')
      .from('recipes')
      .where('user_id', ownerId)
      .select('name')) as RecipeNameRow[]

    return recipes
      .map((recipe) => recipe.name)
      .filter((name) => requestedNames.has(normalizeRecipeName(name)))
  }
}
