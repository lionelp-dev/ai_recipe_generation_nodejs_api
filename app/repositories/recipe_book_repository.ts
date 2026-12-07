import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import type { QueryClientContract } from '@adonisjs/lucid/types/database'
import type { GeneratedRecipe } from '../use_cases/recipe_generation_base_use_case.ts'
import { RecipeRepository } from './recipe_repository.ts'

type RecipeRow = {
  id: string
  name: string
  description: string
  serving_size: number
  preparation_time: number
  cooking_time: number
  image_path: string | null
}

export type RecipeBookRecipe = GeneratedRecipe & { image_path: string | null }

export class RecipeBookRepository extends RecipeRepository {
  private readonly connection = db.connection('recipe_book')

  protected async fetchRecipeNameRows(): Promise<{ name: string }[]> {
    return this.connection.from('recipes').select('name')
  }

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
          image_data_url:
            (recipe.image_path && (await this.loadImageDataUrl(recipe.image_path, recipe.name))) ??
            null,
          image_path: recipe.image_path,
          image_generation_failed: false,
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

  async write(recipes: GeneratedRecipe[]): Promise<void> {
    await this.connection.transaction(async (transaction) => {
      const existingRows = (await transaction.from('recipes').select('name')) as Array<{
        name: string
      }>
      const usedNames = new Set(
        existingRows.map(({ name }) => RecipeRepository.normalizeRecipeName(name))
      )

      for (const recipe of recipes) {
        const normalizedName = RecipeRepository.normalizeRecipeName(recipe.name)
        if (usedNames.has(normalizedName)) {
          continue
        }

        this.assertRecipeHasImage(recipe)
        await this.insertRecipe(transaction, recipe)
        usedNames.add(normalizedName)
      }
    })
  }

  private assertRecipeHasImage(recipe: GeneratedRecipe) {
    if (!recipe.image_data_url || recipe.image_generation_failed) {
      throw new Error(`Image de la bibliothèque absente pour : ${recipe.name}`)
    }
  }

  private async insertRecipe(client: QueryClientContract, recipe: GeneratedRecipe) {
    const recipeId = randomUUID()

    await this.insert(client, 'recipes', {
      id: recipeId,
      name: recipe.name,
      description: recipe.description,
      serving_size: recipe.serving_size,
      preparation_time: recipe.preparation_time,
      cooking_time: recipe.cooking_time,
      image_path: recipe.image_data_url,
    })

    for (const ingredient of recipe.ingredients) {
      const ingredientId = randomUUID()
      await this.insert(client, 'ingredients', {
        id: ingredientId,
        name: ingredient.name,
        category_id: ingredient.category_id,
      })
      await this.insert(client, 'recipe_ingredient', {
        id: randomUUID(),
        recipe_id: recipeId,
        ingredient_id: ingredientId,
        quantity: ingredient.quantity,
        unit: ingredient.unit,
      })
    }

    for (const step of recipe.steps) {
      await this.insert(client, 'steps', {
        id: randomUUID(),
        recipe_id: recipeId,
        order: step.order,
        description: step.description,
      })
    }

    for (const tag of recipe.tags) {
      const tagId = randomUUID()
      await this.insert(client, 'tags', { id: tagId, name: tag.name })
      await this.insert(client, 'recipe_tag', {
        id: randomUUID(),
        recipe_id: recipeId,
        tag_id: tagId,
      })
    }

    for (const mealTime of recipe.meal_times) {
      await this.insert(client, 'recipe_meal_time', {
        id: randomUUID(),
        recipe_id: recipeId,
        meal_time_id: mealTime.id,
      })
    }
  }

  private insert(
    client: QueryClientContract,
    table: string,
    values: Record<string, unknown> | Array<Record<string, unknown>>
  ) {
    return client.insertQuery().table(table).insert(values)
  }
}
