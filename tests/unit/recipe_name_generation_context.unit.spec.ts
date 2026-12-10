import { test } from '@japa/runner'
import { RecipeApplicationRepository } from '../../app/repositories/recipe_application_repository.js'
import type { RecipeNameOpenRouterGenerator } from '../../app/services/recipe_name_openrouter_generator.js'
import { RecipeNameRequestFactory } from '../../app/services/recipe_name_request_factory.js'
import { RecipeCheckDuplicateNamesNode } from '../../app/workflows/recipe_name_generation/nodes/recipe_check_duplicate_names_node.js'
import { RecipeGenerateNamesNode } from '../../app/workflows/recipe_name_generation/nodes/recipe_generate_names_node.js'
import { RecipeNameGenerationGraph } from '../../app/workflows/recipe_name_generation/recipe_name_generation_graph.js'

test.group('Contexte de génération des noms', () => {
  test('isole les propriétaires pendant deux exécutions simultanées et régénère les doublons', async ({
    assert,
  }) => {
    const calls: { ownerId: number | undefined; names: string[] }[] = []
    let release!: () => void
    const bothArrived = new Promise<void>((resolve) => {
      release = resolve
    })
    const repository = {
      async findExistingRecipeNames(names: string[], ownerId?: number) {
        calls.push({ ownerId, names })
        if (calls.length <= 2) {
          if (calls.length === 2) release()
          await bothArrived
          return [names[0]!]
        }
        return []
      },
    } as RecipeApplicationRepository
    let generation = 0
    const generator = {
      async generate({ requests }: { requests: unknown[] }) {
        const batch = ++generation
        return {
          raw: {},
          parsed: { names: requests.map((_, index) => `Recette ${batch}-${index}`) },
        }
      },
    } as RecipeNameOpenRouterGenerator
    const graph = new RecipeNameGenerationGraph(
      new RecipeNameRequestFactory(),
      new RecipeGenerateNamesNode(generator),
      new RecipeCheckDuplicateNamesNode(repository)
    )

    const [first, second] = await Promise.all([
      graph.execute({ prompt: 'Premier', selectedMealTimes: ['lunch'], ownerId: 1 }),
      graph.execute({ prompt: 'Second', selectedMealTimes: ['lunch'], ownerId: 2 }),
    ])

    assert.deepEqual(calls.map((call) => call.ownerId).sort(), [1, 1, 2, 2])
    assert.lengthOf(first.modelResponses, 2)
    assert.lengthOf(second.modelResponses, 2)
    assert.equal(first.modelResponses[1]!.parsed.names.length, 1)
    assert.equal(second.modelResponses[1]!.parsed.names.length, 1)
    assert.isFalse(
      first.acceptedRecipeNames.some(
        (result) => result.name === calls.find((call) => call.ownerId === 1)!.names[0]
      )
    )
    assert.isFalse(
      second.acceptedRecipeNames.some(
        (result) => result.name === calls.find((call) => call.ownerId === 2)!.names[0]
      )
    )
  })

  test('conserve la validation lorsque le propriétaire est absent', async ({ assert }) => {
    const repository = new RecipeApplicationRepository()
    const generator = {
      async generate({ requests }: { requests: unknown[] }) {
        return { raw: {}, parsed: { names: requests.map((_, index) => `Recette ${index}`) } }
      },
    } as RecipeNameOpenRouterGenerator
    const graph = new RecipeNameGenerationGraph(
      new RecipeNameRequestFactory(),
      new RecipeGenerateNamesNode(generator),
      new RecipeCheckDuplicateNamesNode(repository)
    )

    await assert.rejects(
      () => graph.execute({ prompt: 'Repas', selectedMealTimes: ['lunch'] }),
      'owner_id est requis en mode generate.'
    )
  })
})
