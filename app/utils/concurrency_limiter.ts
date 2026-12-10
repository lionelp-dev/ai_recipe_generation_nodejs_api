import z from 'zod'

const concurrencyLimitSchema = z.number().int().positive()

export function createConcurrencyLimiter(maxConcurrent: number) {
  concurrencyLimitSchema.parse(maxConcurrent)

  let active = 0

  return {
    tryAcquire(): (() => void) | null {
      if (active >= maxConcurrent) return null

      active++
      let released = false

      return () => {
        if (released) return
        released = true
        active--
      }
    },
  }
}
