import { TraceExternalCall } from './trace_external_call.ts'
import { emptyGenerationCost, generationCostFromLlmResult } from './recipe_generation_costs.ts'
import { recipeNameRequestSchema } from '../data/requests/recipe/recipe_name_generation.request.schema.ts'
import { RecipeOpenRouterChatModelFactory } from './recipe_openrouter_chat_model_factory.ts'
import { inject } from '@adonisjs/core'
import type { LLMResult } from '@langchain/core/outputs'
import z from 'zod'

export const recipeNameGenerationInputSchema = z.object({
  requests: z.array(recipeNameRequestSchema),
  excludedNames: z.array(z.string()),
})

export type RecipeNameGenerationInput = z.infer<typeof recipeNameGenerationInputSchema>

export const createRecipeNamesOutputSchema = (expectedCount: number) =>
  z.object({ names: z.array(z.string().trim().min(1).max(255)).length(expectedCount) })

const RECIPE_NAMES_SYSTEM_PROMPT = `
  Tu es un chef cuisinier. Propose exactement un nom de recette réaliste par demande, dans le même ordre.
  Tous les noms doivent être distincts : ne propose pas deux variantes quasiment identiques du même plat.
  Cherche une bonne diversité dans les plats, les ingrédients principaux, les cuisines et les méthodes de préparation.
  Chaque nom doit aussi être distinct des noms exclus. Le moment de repas de chaque demande est obligatoire : le nom proposé doit désigner une recette adaptée uniquement à ce moment.
`

@inject()
export class RecipeNameOpenRouterGenerator {
  constructor(
    private readonly modelFactory: RecipeOpenRouterChatModelFactory,
    private readonly traceExternalCall: TraceExternalCall
  ) {}

  async generate({ requests, excludedNames }: RecipeNameGenerationInput) {
    if (requests.length === 0) return { names: [], cost: emptyGenerationCost() }

    let llmResult: LLMResult | undefined

    const response = await this.traceExternalCall.trace({
      service: 'OpenRouter',
      operation: 'recipe names',
      execute: () =>
        this.modelFactory
          .create()
          .withStructuredOutput(createRecipeNamesOutputSchema(requests.length), {
            method: 'jsonSchema',
            strict: true,
          })
          .invoke(
            [
              { role: 'system', content: RECIPE_NAMES_SYSTEM_PROMPT },
              { role: 'user', content: recipeNamesPrompt(requests, excludedNames) },
            ],
            {
              callbacks: [{ handleLLMEnd: (result: LLMResult) => (llmResult = result) }],
            }
          ),
    })

    return {
      names: response.names,
      cost: llmResult ? generationCostFromLlmResult(llmResult) : emptyGenerationCost(),
    }
  }
}

function recipeNamesPrompt(
  requests: RecipeNameGenerationInput['requests'],
  excludedNames: string[]
) {
  const formattedRequests = requests
    .map(
      (request, index) =>
        `${index + 1}. Demande : ${request.prompt}\nMoment de repas obligatoire et exclusif : ${request.requiredMealTimeSlug}`
    )
    .join('\n\n')

  return `Demandes :\n${formattedRequests}\n\nNoms exclus : ${excludedNames.join(', ') || 'aucun'}`
}
