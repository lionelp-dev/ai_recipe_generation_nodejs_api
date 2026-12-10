import { test } from '@japa/runner'
import { createConcurrencyLimiter } from '../../app/utils/concurrency_limiter.js'

test.group('Limiteur de concurrence', () => {
  test('rejette les limites invalides', ({ assert }) => {
    for (const limit of [0, -1, 1.5, Number.NaN, Infinity]) {
      assert.throws(() => createConcurrencyLimiter(limit))
    }
  })

  test('un second appel à releaseCallback ne libère pas la réservation suivante', ({ assert }) => {
    const limiter = createConcurrencyLimiter(1)
    const releaseCallback = limiter.tryAcquire()
    assert.isNotNull(releaseCallback)
    if (releaseCallback === null) throw new Error('La première place devrait être disponible')
    assert.isNull(limiter.tryAcquire())
    releaseCallback()
    const nextReleaseCallback = limiter.tryAcquire()
    assert.isNotNull(nextReleaseCallback)
    if (nextReleaseCallback === null) throw new Error('La place libérée devrait être disponible')
    releaseCallback()
    assert.isNull(limiter.tryAcquire())
    nextReleaseCallback()
  })
})
