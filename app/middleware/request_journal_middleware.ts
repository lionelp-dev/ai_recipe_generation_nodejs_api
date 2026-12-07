import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

export default class RequestJournalMiddleware {
  async handle({ request, response, logger }: HttpContext, next: NextFn) {
    const startedAt = performance.now()

    response.response.once('finish', () => {
      const status = response.response.statusCode
      const details = {
        method: request.method(),
        path: request.url().split('?')[0],
        status,
        durationMs: Math.round(performance.now() - startedAt),
      }

      if (status >= 500) logger.error(details)
      else if (status >= 400) logger.warn(details)
      else logger.info(details)
    })

    return next()
  }
}
