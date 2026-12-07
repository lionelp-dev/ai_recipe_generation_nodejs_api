import db from '@adonisjs/lucid/services/db'
import { RecipeRepository } from './recipe_repository.ts'

export class RecipeApplicationRepository extends RecipeRepository {
  validateOwnerId(ownerId?: number): asserts ownerId is number {
    if (ownerId === undefined) throw new Error('owner_id est requis en mode generate.')
  }

  protected async fetchRecipeNameRows(ownerId?: number): Promise<{ name: string }[]> {
    this.validateOwnerId(ownerId)
    return db.connection('application').from('recipes').where('user_id', ownerId).select('name')
  }
}
