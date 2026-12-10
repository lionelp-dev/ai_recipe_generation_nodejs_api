/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

const placeholder: any = {}

const routes = {
  'recipe_discovery.discover': {
    methods: ["POST"],
    pattern: '/internal/recipes/discover',
    tokens: [{"old":"/internal/recipes/discover","type":0,"val":"internal","end":""},{"old":"/internal/recipes/discover","type":0,"val":"recipes","end":""},{"old":"/internal/recipes/discover","type":0,"val":"discover","end":""}],
    types: placeholder as Registry['recipe_discovery.discover']['types'],
  },
  'recipes.generate': {
    methods: ["POST"],
    pattern: '/recipes/generate',
    tokens: [{"old":"/recipes/generate","type":0,"val":"recipes","end":""},{"old":"/recipes/generate","type":0,"val":"generate","end":""}],
    types: placeholder as Registry['recipes.generate']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
