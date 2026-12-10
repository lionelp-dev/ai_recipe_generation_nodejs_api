import app from '@adonisjs/core/services/app'
import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'
import type { ConnectionConfig } from '@adonisjs/lucid/types/database'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const recipeBookPath = env.get('RECIPE_BOOK_SQLITE_DB')
const recipeBookDatabasePath = recipeBookPath ? app.makePath(recipeBookPath) : undefined
if (recipeBookDatabasePath) mkdirSync(dirname(recipeBookDatabasePath), { recursive: true })

const applicationDatabase = createApplicationConnection()

function createApplicationConnection(): ConnectionConfig | undefined {
  if (env.get('RECIPE_GENERATION_MODE') !== 'generate') return undefined

  // The HTTP provider validates required values; seed commands do not need this connection.
  if (env.get('NODE_ENV') === 'development') {
    const path = env.get('SQLITE_DB')
    if (!path) return undefined
    return {
      client: 'better-sqlite3',
      connection: { filename: app.makePath(path) },
      useNullAsDefault: true,
    }
  }

  return {
    client: 'pg',
    connection: {
      host: env.get('DB_HOST'),
      port: env.get('DB_PORT', 5432),
      user: env.get('DB_USERNAME'),
      password: env.get('DB_PASSWORD')?.release(),
      database: env.get('DB_DATABASE'),
      ssl: env.get('DB_SSL')
        ? {
            rejectUnauthorized: env.get('DB_SSL_REJECT_UNAUTHORIZED', true),
          }
        : undefined,
    },
    pool: { min: 0, max: 5 },
  }
}

const dbConfig = defineConfig({
  connection: env.get('RECIPE_GENERATION_MODE') === 'generate' ? 'application' : 'recipe_book',

  connections: {
    ...(applicationDatabase ? { application: applicationDatabase } : {}),

    ...(recipeBookDatabasePath
      ? {
          recipe_book: {
            client: 'better-sqlite3' as const,
            connection: { filename: recipeBookDatabasePath },
            useNullAsDefault: true,
            migrations: {
              naturalSort: true,
              paths: ['database/catalog_migrations'],
            },
            // The recipe book must not overwrite application model schemas.
            schemaGeneration: { enabled: false },
          },
        }
      : {}),
  },
})

export default dbConfig
