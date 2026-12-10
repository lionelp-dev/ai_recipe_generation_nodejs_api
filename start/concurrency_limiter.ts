import env from '#start/env'
import { createConcurrencyLimiter } from '../app/utils/concurrency_limiter.js'

const RECIPE_GENERATION_MAX_CONCURRENT = env.get('RECIPE_GENERATION_MAX_CONCURRENT', 10)

export const recipeGenerationConcurrency = createConcurrencyLimiter(
  RECIPE_GENERATION_MAX_CONCURRENT
)
