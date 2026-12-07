import type { TraceExternalCall } from './trace_external_call.ts'
import env from '#start/env'
import type { Logger } from '@adonisjs/core/logger'
import { RECIPE_DISCOVERY_IMAGE_TIMEOUT_MS } from '../constants.ts'
import {
  emptyGenerationCost,
  type GenerationCost,
  zeroGenerationCost,
} from './recipe_generation_costs.ts'

interface OpenRouterImageResponse {
  data?: { b64_json?: string }[]
  usage?: { cost?: unknown }
}

export type RecipeImageGenerationResult = {
  dataUrl: string | null
  cost: GenerationCost
}

type RecipeImageOpenRouterGeneratorOptions = {
  apiKey?: string
  baseUrl?: string
  model?: string
  timeoutMs?: number
  fetch?: typeof fetch
}

export class RecipeImageOpenRouterGenerator {
  private readonly baseUrl: string
  private readonly model: string
  private readonly apiKey: string | undefined
  private readonly timeoutMs: number
  private readonly request: typeof fetch
  private readonly imageOptions: {
    size: string
    quality: 'low' | 'medium' | 'high'
    output_format: 'jpeg' | 'png' | 'webp'
    output_compression: number
  }

  constructor(
    options: RecipeImageOpenRouterGeneratorOptions = {},
    private readonly logger: Logger,
    private readonly traceExternalCall: TraceExternalCall
  ) {
    this.baseUrl = options.baseUrl ?? env.get('OPENROUTER_BASE_URL')
    this.model = options.model ?? env.get('OPENROUTER_IMAGE_MODEL')
    this.apiKey = options.apiKey ?? env.get('OPENROUTER_API_KEY')
    this.timeoutMs = options.timeoutMs ?? RECIPE_DISCOVERY_IMAGE_TIMEOUT_MS
    this.request = options.fetch ?? fetch
    this.imageOptions = {
      size: env.get('OPENROUTER_IMAGE_SIZE'),
      quality: env.get('OPENROUTER_IMAGE_QUALITY'),
      output_format: env.get('OPENROUTER_IMAGE_OUTPUT_FORMAT'),
      output_compression: env.get('OPENROUTER_IMAGE_OUTPUT_COMPRESSION'),
    }
  }

  async generateDataUrl(name: string): Promise<RecipeImageGenerationResult> {
    if (!this.apiKey) {
      return { dataUrl: null, cost: zeroGenerationCost() }
    }

    const startedAt = performance.now()
    const context = { recipeName: name, model: this.model }
    const logContext = (extra: Record<string, unknown> = {}) => ({
      ...context,
      ...extra,
      durationMs: Math.round(performance.now() - startedAt),
    })
    const signal = AbortSignal.timeout(this.timeoutMs)

    try {
      const response = await this.traceExternalCall.trace({
        service: 'OpenRouter',
        operation: 'recipe image',
        execute: () =>
          this.request(`${this.baseUrl}/images`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${this.apiKey}`,
              'Content-Type': 'application/json',
            },
            signal,
            body: JSON.stringify({
              model: this.model,
              prompt: this.instructions(name),
              n: 1,
              ...this.imageOptions,
            }),
          }),
      })

      if (!response.ok) {
        this.logger.warn(
          logContext({
            status: response.status,
            requestId: response.headers.get('x-request-id'),
            generationId: response.headers.get('x-generation-id'),
            retryAfter: response.headers.get('retry-after'),
          }),
          'Recipe image generation failed'
        )
        return { dataUrl: null, cost: zeroGenerationCost() }
      }

      const json = (await response.json()) as OpenRouterImageResponse
      const b64Json = json.data?.[0]?.b64_json

      if (!b64Json) {
        this.logger.warn(
          logContext({ status: response.status }),
          'Recipe image generation returned no image data'
        )
        return {
          dataUrl: null,
          cost: { ...emptyGenerationCost(), cost: numberOrNull(json.usage?.cost) },
        }
      }

      return {
        dataUrl: `data:image/${this.imageOptions.output_format};base64,${b64Json}`,
        cost: { ...emptyGenerationCost(), cost: numberOrNull(json.usage?.cost) },
      }
    } catch (error) {
      this.logger.warn(
        logContext(
          signal.aborted
            ? { timeoutMs: this.timeoutMs }
            : { error: error instanceof Error ? error.name : 'Unknown error' }
        ),
        signal.aborted
          ? 'Recipe image generation timed out'
          : 'Recipe image generation request errored'
      )
      return { dataUrl: null, cost: emptyGenerationCost() }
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

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
