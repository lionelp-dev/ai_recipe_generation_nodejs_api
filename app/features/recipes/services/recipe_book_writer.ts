import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import type { QueryClientContract } from '@adonisjs/lucid/types/database'
import type { DiscoveredRecipe } from '../contracts/recipe_discovery_use_case_contracts.ts'
import { normalizeRecipeName } from '../utils/normalize_recipe_name.ts'

/** Writes a complete seed batch into the separate recipe book database. */
export class RecipeBookWriter {
  async write(recipes: DiscoveredRecipe[]) {
    await db.connection('recipe_book').transaction(async (transaction) => {
      // The generation graph already performs de-duplication, but the writer is
      // the final integrity boundary. A batch can be generated concurrently and
      // another process may have inserted a name between the graph check and
      // this transaction. Filter against the committed book and the current
      // batch before inserting any related rows.
      const existingRows = (await transaction.from('recipes').select('name')) as Array<{
        name: string
      }>
      const usedNames = new Set(existingRows.map(({ name }) => normalizeRecipeName(name)))

      for (const recipe of recipes) {
        const normalizedName = normalizeRecipeName(recipe.name)
        if (usedNames.has(normalizedName)) {
          continue
        }

        this.assertRecipeHasImage(recipe)
        await this.insertRecipe(transaction, recipe)
        usedNames.add(normalizedName)
      }
    })
  }

  private assertRecipeHasImage(recipe: DiscoveredRecipe) {
    if (!recipe.image_data_url || recipe.image_generation_failed) {
      throw new Error(`Image de la bibliothèque absente pour : ${recipe.name}`)
    }
  }

  private async insertRecipe(client: QueryClientContract, recipe: DiscoveredRecipe) {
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
