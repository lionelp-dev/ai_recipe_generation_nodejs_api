import z from 'zod'
import type { StepCost } from './generation_cost_aggregator.ts'

const metadataSchema = z.object({
  model: z.string().optional(),
  tokenUsage: z
    .object({
      cost: z.number().optional(),
      total_tokens: z.number().optional(),
    })
    .optional(),
})

export function createOpenRouterTextResponseSchema<T extends z.ZodType>(parsed: T) {
  return z.object({
    raw: z.object({ response_metadata: metadataSchema.optional() }),
    parsed,
  })
}

export function textUsage(metadata: z.infer<typeof metadataSchema> | undefined): StepCost {
  return {
    model: metadata?.model ?? null,
    cost: metadata?.tokenUsage?.cost ?? null,
    total_tokens: metadata?.tokenUsage?.total_tokens ?? null,
  }
}
