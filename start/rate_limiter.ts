import limiter from '@adonisjs/limiter/services/main'

export const recipeGenerationThrottle = limiter.define('recipe_generation', ({ request }) => {
  return limiter
    .allowRequests(3)
    .every('1 minute')
    .usingKey(String(request.input('owner_id')))
})
