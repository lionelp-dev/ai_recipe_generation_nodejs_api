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
      .post('/internal/recipes/discover', [RecipesGenerationController, 'discover'])
      .as('recipe_discovery.discover')
  })
  .use(middleware.serviceToken())
