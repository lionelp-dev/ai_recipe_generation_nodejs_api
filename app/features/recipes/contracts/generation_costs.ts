import type { LLMResult } from '@langchain/core/outputs'
import z from 'zod'

export const generationCostSchema = z.object({
  cost: z.number().nullable(),
  inputTokens: z.number().nullable(),
  outputTokens: z.number().nullable(),
  totalTokens: z.number().nullable(),
})

export type GenerationCost = z.output<typeof generationCostSchema>

export type BatchCosts = {
  currency: 'USD'
  total_cost: number | null
  text_total_cost: number | null
  image_total_cost: number | null
  is_complete: boolean
}

type OpenRouterUsage = {
  cost?: unknown
  prompt_tokens?: unknown
  completion_tokens?: unknown
  total_tokens?: unknown
}

export function emptyGenerationCost(): GenerationCost {
  return { cost: null, inputTokens: null, outputTokens: null, totalTokens: null }
}

export function zeroGenerationCost(): GenerationCost {
  return { cost: 0, inputTokens: null, outputTokens: null, totalTokens: null }
}

export function generationCostFromLlmResult(result: LLMResult): GenerationCost {
  const usage = result.llmOutput?.tokenUsage as OpenRouterUsage | undefined

  return {
    cost: numberOrNull(usage?.cost),
    inputTokens: numberOrNull(usage?.prompt_tokens),
    outputTokens: numberOrNull(usage?.completion_tokens),
    totalTokens: numberOrNull(usage?.total_tokens),
  }
}

export function aggregateBatchCosts(
  textCosts: GenerationCost[],
  imageCosts: GenerationCost[]
): BatchCosts {
  const textTotal = sumCosts(textCosts)
  const imageTotal = sumCosts(imageCosts)

  return {
    currency: 'USD',
    total_cost: textTotal === null || imageTotal === null ? null : textTotal + imageTotal,
    text_total_cost: textTotal,
    image_total_cost: imageTotal,
    is_complete: [...textCosts, ...imageCosts].every((cost) => cost.cost !== null),
  }
}

function sumCosts(costs: GenerationCost[]): number | null {
  if (costs.some((cost) => cost.cost === null)) return null
  return costs.reduce((total, cost) => total + cost.cost!, 0)
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
