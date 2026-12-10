import { TraceExternalCall } from './trace_external_call.ts'
import { createRecipeStoreRequestSchema } from '../data/requests/recipe/recipe_store.request.schema.ts'
import { createOpenRouterTextResponseSchema } from './openrouter_text_response_schema.ts'
import type { RecipeMetadata } from '../contracts/recipe_metadata.ts'
import { RecipeOpenRouterChatModelFactory } from './recipe_openrouter_chat_model_factory.ts'
import { inject } from '@adonisjs/core'

export type RecipeGenerationInput = {
  prompt: string
  name: string
  recipeMetadata: RecipeMetadata
}

@inject()
export class RecipeOpenRouterGenerator {
  constructor(
    private readonly modelFactory: RecipeOpenRouterChatModelFactory,
    private readonly traceExternalCall: TraceExternalCall
  ) {}

  async generate({ prompt, name, recipeMetadata }: RecipeGenerationInput) {
    const schema = createRecipeStoreRequestSchema({
      ingredient_categories: recipeMetadata.ingredientCategories,
      meal_times: recipeMetadata.mealTimes,
      expected_name: name,
    })
    const response = await this.traceExternalCall.trace({
      service: 'OpenRouter',
      operation: 'recipe',
      execute: () =>
        this.modelFactory
          .create()
          .withStructuredOutput(schema, { method: 'jsonSchema', strict: true, includeRaw: true })
          .invoke([
            { role: 'system', content: recipeSystemPrompt(recipeMetadata) },
            { role: 'user', content: `Demande : ${prompt}\nNom imposé : ${name}` },
          ]),
    })

    return createOpenRouterTextResponseSchema(schema).parse(response)
  }
}

function recipeSystemPrompt(recipeMetadata: RecipeGenerationInput['recipeMetadata']) {
  return `Tu es un chef cuisinier expert. Génère une recette complète et réaliste pour le nom fourni.
Respecte strictement le schéma. Le nom doit correspondre exactement au nom demandé.
Catégories autorisées : ${recipeMetadata.ingredientCategories.map((category) => `${category.id}: ${category.name}`).join(', ')}.
Moments de repas autorisés : ${recipeMetadata.mealTimes.map((mealTime) => mealTime.slug).join(', ')}.
Les moments de repas sont une contrainte métier, jamais une simple étiquette : la recette doit concrètement convenir à au moins l’un de ceux autorisés. Adapte le type de plat, les ingrédients et les portions, puis n’associe que les moments pour lesquels elle est réellement adaptée.
L'image et image_data_url doivent être null.`
}
