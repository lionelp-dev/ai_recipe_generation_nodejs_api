import type { TraceExternalCall } from './trace_external_call.ts'
import env from '#start/env'
import z from 'zod'
import { RECIPE_GENERATION_IMAGE_TIMEOUT_MS } from '../constants.ts'

export const openRouterImageResponseSchema = z.object({
  data: z
    .array(
      z.object({
        b64_json: z.string(),
        media_type: z.string(),
      })
    )
    .min(1),
  usage: z.object({
    total_tokens: z.number(),
    cost: z.number(),
  }),
})

export type OpenRouterImageResponse = z.infer<typeof openRouterImageResponseSchema>

type OpenRouterImageGeneratorOptions = {
  apiKey?: string
  baseUrl?: string
  model?: string
  timeoutMs?: number
  fetch?: typeof fetch
}

type OpenRouterImageGeneratorConfig = {
  apiKey: string | undefined
  baseUrl: string
  model: string
  timeoutMs: number
  image: {
    size: string
    quality: 'low' | 'medium' | 'high'
    output_format: 'jpeg' | 'png' | 'webp'
    output_compression: number
  }
}

export class OpenRouterImageGenerator {
  private readonly config: OpenRouterImageGeneratorConfig
  private readonly request: typeof fetch

  constructor(
    options: OpenRouterImageGeneratorOptions = {},
    private readonly traceExternalCall: TraceExternalCall
  ) {
    this.config = {
      apiKey: options.apiKey ?? env.get('OPENROUTER_API_KEY'),
      baseUrl: (options.baseUrl ?? env.get('OPENROUTER_BASE_URL')).replace(/\/+$/, ''),
      model: options.model ?? env.get('OPENROUTER_IMAGE_MODEL'),
      timeoutMs: options.timeoutMs ?? RECIPE_GENERATION_IMAGE_TIMEOUT_MS,
      image: {
        size: env.get('OPENROUTER_IMAGE_SIZE'),
        quality: env.get('OPENROUTER_IMAGE_QUALITY'),
        output_format: env.get('OPENROUTER_IMAGE_OUTPUT_FORMAT'),
        output_compression: env.get('OPENROUTER_IMAGE_OUTPUT_COMPRESSION'),
      },
    }
    this.request = options.fetch ?? fetch
  }

  async generateImage(name: string): Promise<OpenRouterImageResponse | null> {
    if (!this.config.apiKey) return null

    const signal = AbortSignal.timeout(this.config.timeoutMs)

    try {
      const response = await this.traceExternalCall.trace({
        service: 'OpenRouter',
        operation: 'recipe image',
        execute: () =>
          this.request(`${this.config.baseUrl}/images`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${this.config.apiKey}`,
              'Content-Type': 'application/json',
            },
            signal,
            body: JSON.stringify({
              model: this.config.model,
              prompt: this.instructions(name),
              n: 1,
              ...this.config.image,
            }),
          }),
      })

      if (!response.ok) {
        throw new Error(`Recipe image generation failed with status ${response.status}`)
      }

      const data: unknown = await response.json()
      const parsed = openRouterImageResponseSchema.safeParse(data)

      if (!parsed.success) {
        throw new Error(
          `Recipe image generation response validation failed: ${parsed.error.message}`
        )
      }

      return parsed.data
    } catch (error) {
      if (signal.aborted) {
        throw new Error(`Recipe image generation timed out after ${this.config.timeoutMs}ms`, {
          cause: error,
        })
      }
      throw error
    }
  }

  private instructions(name: string): string {
    return (
      `A professional food photography of ${name}, appetizing presentation, ` +
      'high quality, well-lit, centered on a clean white plate, neutral background, ' +
      'culinary magazine style, realistic, detailed, ' +
      'no text, no typography, no letters, no words, no labels, no logos, no watermark'
    )
  }
}
