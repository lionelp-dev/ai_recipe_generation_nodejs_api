import type { ApiClient } from '@japa/api-client'

export const TEST_SERVICE_TOKEN = 'test-service-token'

export function createGenerationRequest(client: ApiClient, ownerId: number) {
  return client
    .post('/recipes/generate')
    .header('Authorization', `Bearer ${TEST_SERVICE_TOKEN}`)
    .json({ owner_id: ownerId, prompt: 'Une recette de pâtes' })
}
