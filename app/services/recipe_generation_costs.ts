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

export function addCost(subtotal: number | null, amount: number | null): number | null {
  return subtotal === null || amount === null ? null : subtotal + amount
}

export function buildBatchCosts({
  text,
  image,
}: {
  text: number | null
  image: number | null
}): BatchCosts {
  const total = addCost(text, image)

  return {
    currency: 'USD',
    total_cost: total,
    text_total_cost: text,
    image_total_cost: image,
    is_complete: total !== null,
  }
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
