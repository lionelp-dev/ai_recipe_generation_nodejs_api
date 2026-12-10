import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'

const RecipesGenerationController = () => import('#controllers/recipes_generation_controller')

router.get('/health', () => {
  return { status: 'ok' }
})

router
  .group(() => {
    router.get('/internal/ping', () => {
      return {
        status: 'ok',
        message: 'Authenticated request',
      }
    })
    router
      .post('/internal/recipes/discover', ({ response }) => {
        return response.status(307).header('Location', '/recipes/generate').send('')
      })
      .as('recipe_discovery.discover')
    router
      .post('/recipes/generate', [RecipesGenerationController, 'generate'])
      .as('recipes.generate')
      .use(middleware.recipeGenerationRateLimit())
      .use(middleware.recipeGenerationBudget())
      .use(middleware.recipeGenerationConcurrency())
  })
  .use(middleware.serviceToken())
