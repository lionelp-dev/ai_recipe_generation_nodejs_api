import db from '@adonisjs/lucid/services/db'
import type { GeneratedRecipe } from '../contracts/recipe_content_generation_contracts.ts'

type RecipeRow = {
  id: string
  name: string
  description: string
  serving_size: number
  preparation_time: number
  cooking_time: number
  image_path: string | null
}

export type RecipeBookRecipe = GeneratedRecipe & { image_path: string }

export class RecipeBookRepository {
  private readonly connection = db.connection('recipe_book')

  async findRandomRecipes(count: number): Promise<RecipeBookRecipe[]> {
    const rows = (await this.connection
      .from('recipes')
      .whereNotNull('image_path')
      .orderByRaw('RANDOM()')
      .limit(count)
      .select('*')) as RecipeRow[]

    if (rows.length !== count) {
      throw new Error('La bibliothèque ne contient pas assez de recettes avec image.')
    }

    return Promise.all(
      rows.map(async (recipe) => {
        const [ingredients, steps, tags, mealTimes] = await Promise.all([
          this.ingredients(recipe.id),
          this.steps(recipe.id),
          this.tags(recipe.id),
          this.mealTimes(recipe.id),
        ])

        return {
          name: recipe.name,
          description: recipe.description,
          serving_size: recipe.serving_size,
          preparation_time: recipe.preparation_time,
          cooking_time: recipe.cooking_time,
          ingredients: ingredients.map((ingredient) => ({
            ...ingredient,
            quantity: Number(ingredient.quantity),
          })),
          steps,
          tags,
          meal_times: mealTimes,
          image_data_url: null,
          image_path: recipe.image_path!,
        }
      })
    )
  }

  private async ingredients(recipeId: string) {
    return (await this.connection
      .from('recipe_ingredient as ri')
      .join('ingredients as i', 'i.id', 'ri.ingredient_id')
      .where('ri.recipe_id', recipeId)
      .orderBy('ri.id')
      .select('i.name', 'ri.quantity', 'ri.unit', 'i.category_id')) as Array<{
      name: string
      quantity: string | number
      unit: string
      category_id: number
    }>
  }

  private async steps(recipeId: string) {
    return (await this.connection
      .from('steps')
      .where('recipe_id', recipeId)
      .orderBy('order')
      .orderBy('id')
      .select('order', 'description')) as RecipeBookRecipe['steps']
  }

  private async tags(recipeId: string) {
    return (await this.connection
      .from('recipe_tag as rt')
      .join('tags as t', 't.id', 'rt.tag_id')
      .where('rt.recipe_id', recipeId)
      .orderBy('rt.id')
      .select('t.name')) as RecipeBookRecipe['tags']
  }

  private async mealTimes(recipeId: string) {
    return (await this.connection
      .from('recipe_meal_time as rmt')
      .join('meal_times as mt', 'mt.id', 'rmt.meal_time_id')
      .where('rmt.recipe_id', recipeId)
      .orderBy('rmt.id')
      .select('mt.id', 'mt.slug')) as RecipeBookRecipe['meal_times']
  }
}
