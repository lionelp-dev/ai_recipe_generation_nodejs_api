import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import limiter from '@adonisjs/limiter/services/main'
import env from '#start/env'
import { OpenRouterBudgetService } from '#services/openrouter_budget_service'
import { TraceExternalCall } from '#services/trace_external_call'
import { RecipeGenerationBase } from '../../app/use_cases/recipe_generation_base_use_case.js'
import type { RecipeGenerationRequest } from '../../app/use_cases/recipe_generation_base_use_case.js'
import {
  createGenerationRequest,
  TEST_SERVICE_TOKEN,
} from '../helpers/create_generation_request.js'

class FakeBudgetService extends OpenRouterBudgetService {
  enoughBudget = true
  checks = 0

  override async hasEnoughBudget(): Promise<boolean> {
    this.checks++
    return this.enoughBudget
  }
}

class FakeRecipeGeneration extends RecipeGenerationBase {
  calls = 0
  lastRequest?: RecipeGenerationRequest

  async execute(request: RecipeGenerationRequest) {
    this.calls++
    this.lastRequest = request
    return {
      recipes: [],
      costs: {
        currency: 'USD' as const,
        total_cost: 0,
        steps: {
          recipe_names: { model: null, cost: 0, total_tokens: 0 },
          recipes: { model: null, cost: 0, total_tokens: 0 },
          images: { model: null, cost: 0, total_tokens: 0 },
        },
      },
      failedRecipeCount: 0,
    }
  }
}

test.group('Quota de requêtes de génération de recettes', (group) => {
  let fakeRecipeGeneration: FakeRecipeGeneration
  let fakeBudgetService: FakeBudgetService

  group.each.setup(async () => {
    const originalMode = env.get('RECIPE_GENERATION_MODE')
    const originalToken = env.get('SERVICE_TOKEN')

    env.set('RECIPE_GENERATION_MODE', 'generate')
    env.set('SERVICE_TOKEN', TEST_SERVICE_TOKEN)
    fakeRecipeGeneration = new FakeRecipeGeneration()
    fakeBudgetService = new FakeBudgetService(await app.container.make(TraceExternalCall))

    app.container.swap(OpenRouterBudgetService, () => fakeBudgetService)
    app.container.swap(RecipeGenerationBase, () => fakeRecipeGeneration)

    return async () => {
      try {
        await limiter.clear(['memory'])
      } finally {
        app.container.restore(OpenRouterBudgetService)
        app.container.restore(RecipeGenerationBase)
        env.set('RECIPE_GENERATION_MODE', originalMode)
        env.set('SERVICE_TOKEN', originalToken)
      }
    }
  })

  test('autorise trois requêtes puis bloque la quatrième', async ({ client, assert }) => {
    for (let i = 0; i < 3; i++) {
      const response = await createGenerationRequest(client, 1)

      response.assertStatus(200)
    }

    const response = await createGenerationRequest(client, 1)

    response.assertStatus(429)
    assert.exists(response.header('retry-after'))
    assert.equal(fakeRecipeGeneration.calls, 3)
  })

  test('autorise la requête d’un utilisateur même si un autre a atteint son quota', async ({
    client,
  }) => {
    for (let i = 0; i < 3; i++) {
      const response = await createGenerationRequest(client, 1)

      response.assertStatus(200)
    }

    const blocked = await createGenerationRequest(client, 1)
    blocked.assertStatus(429)

    const otherOwner = await createGenerationRequest(client, 2)
    otherOwner.assertStatus(200)
  })

  test('autorise quatre requêtes du même utilisateur en mode read', async ({ client, assert }) => {
    env.set('RECIPE_GENERATION_MODE', 'read')

    for (let i = 0; i < 4; i++) {
      const response = await createGenerationRequest(client, 1)

      response.assertStatus(200)
    }

    assert.equal(fakeRecipeGeneration.calls, 4)
  })

  test('valide le propriétaire avant de vérifier le budget', async ({ client, assert }) => {
    const response = await createGenerationRequest(client, 0)

    response.assertStatus(422)
    assert.equal(fakeBudgetService.checks, 0)
    assert.equal(fakeRecipeGeneration.calls, 0)
  })

  test('refuse la génération si le budget est insuffisant après le contrôle du quota', async ({
    client,
    assert,
  }) => {
    fakeBudgetService.enoughBudget = false

    for (let i = 0; i < 3; i++) {
      const response = await createGenerationRequest(client, 1)
      response.assertStatus(503)
    }

    const response = await createGenerationRequest(client, 1)
    response.assertStatus(429)
    assert.equal(fakeBudgetService.checks, 3)
    assert.equal(fakeRecipeGeneration.calls, 0)
  })
})
