export type FoodType = 'veg' | 'non_veg' | 'both' | null
export type FoodFilter = 'all' | 'veg' | 'non_veg'

export type DiscoveryPlan = {
  id: string
  name: string
  entitledMeals: number
  mealTypes: string[]
  billingMode: string
  priceMinor: number
  currencyCode: string
}

export type DiscoveryMess = {
  id: string
  name: string
  description: string | null
  location: string | null
  city: string | null
  state: string | null
  foodType: FoodType
  coverImageUrl: string | null
  startingPriceMinor: number | null
  plans: DiscoveryPlan[]
  upiId: string | null
  phoneNumber: string | null
  qrCodeUrl: string | null
  distanceKm: number | null
  averageRating: number | null
  reviewCount: number
}

export type StudentSubscriptionOverview = {
  planName: string
  messName: string
  messLocation: string | null
  startDate: string
  entitledMeals: number | null
  mealTypes: string[]
  priceMinor: number | null
  currencyCode: string | null
  summary: {
    consumedMeals: number
    pausedMeals: number
    remainingMeals: number | null
    endDate: string | null
    projectionAvailable: boolean
  }
}
