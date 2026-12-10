import { RECIPE_GENERATION_BATCH_SIZE, RECIPE_METADATA } from '../constants.ts'
import type { MealTime } from '../constants.ts'

export class RecipeNameRequestFactory {
  create(prompt: string, selectedMealTimes: MealTime[]) {
    return Array.from({ length: RECIPE_GENERATION_BATCH_SIZE }, (_, index) => ({
      prompt,
      requiredMealTimeSlug: this.getMealTimeSlug(index, selectedMealTimes),
    }))
  }

  private getMealTimeSlug(index: number, selectedMealTimes: MealTime[]): MealTime {
    if (selectedMealTimes.length > 0) {
      return selectedMealTimes[index % selectedMealTimes.length]
    }

    const randomMealTime = this.getRandomMealTime()

    if (!randomMealTime) {
      throw new Error('Le catalogue des moments de repas est vide.')
    }

    return randomMealTime
  }

  private getRandomMealTime(): MealTime | undefined {
    const { mealTimes } = RECIPE_METADATA
    const randomIndex = Math.floor(Math.random() * mealTimes.length)

    return mealTimes[randomIndex]?.slug
  }
}
