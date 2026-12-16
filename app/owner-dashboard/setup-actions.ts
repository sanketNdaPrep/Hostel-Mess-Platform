'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { PUBLIC_LISTINGS_TAG } from '@/lib/discovery/public-listings'
import { z } from 'zod'
import { createClient } from '@/utils/supabase/server'
import { requireRole } from '@/utils/supabase/require-role'

export type SetupActionResult =
  | { success: true; message: string }
  | { success: false; message: string }

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'] as const
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function text(formData: FormData, key: string): string | undefined {
  const value = formData.get(key)
  return typeof value === 'string' ? value : undefined
}

function optionalText(formData: FormData, key: string): string | undefined {
  const value = text(formData, key)?.trim()
  return value ? value : undefined
}

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback
}

function refresh(): void {
  revalidatePath('/owner-dashboard')
  revalidatePath('/student-dashboard')
  revalidateTag(PUBLIC_LISTINGS_TAG, 'max')
}

// All writes below use the signed-in owner's own session, so Row Level Security
// (own mess only, mess_owner role only) is the real guard. The role check is an early exit.

const detailsSchema = z.object({
  messId: z.string().uuid(),
  addressLine: z.string().trim().min(3, 'Enter the street address.').max(200, 'Address is too long.'),
  city: z.string().trim().min(2, 'Enter the city.').max(80, 'City is too long.'),
  state: z.string().trim().min(2, 'Enter the state.').max(80, 'State is too long.'),
  postalCode: z.string().trim().regex(/^[0-9A-Za-z -]{4,10}$/, 'Enter a valid postal code.').optional(),
  foodType: z.enum(['veg', 'non_veg', 'both']),
  description: z.string().trim().max(500, 'Description is too long (500 characters at most).').optional(),
})

export async function saveMessDetails(formData: FormData): Promise<SetupActionResult> {
  await requireRole('mess_owner')
  const parsed = detailsSchema.safeParse({
    messId: text(formData, 'mess_id'),
    addressLine: text(formData, 'address_line'),
    city: text(formData, 'city'),
    state: text(formData, 'state'),
    postalCode: optionalText(formData, 'postal_code'),
    foodType: text(formData, 'food_type'),
    description: optionalText(formData, 'description'),
  })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'Check the details and try again.') }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('messes')
    .update({
      address_line: parsed.data.addressLine,
      city: parsed.data.city,
      state: parsed.data.state,
      postal_code: parsed.data.postalCode ?? null,
      food_type: parsed.data.foodType,
      description: parsed.data.description ?? null,
    })
    .eq('id', parsed.data.messId)
    .select('id')

  if (error || !data || data.length !== 1) {
    return { success: false, message: 'The details could not be saved. Check that this mess belongs to your account.' }
  }
  refresh()
  return { success: true, message: 'Mess details saved.' }
}

const planSchema = z.object({
  messId: z.string().uuid(),
  name: z.string().trim().min(2, 'Plan name needs at least 2 characters.').max(80, 'Plan name is too long.'),
  billingMode: z.enum(['MEAL_COUNTER', 'DAY_WISE']),
  entitledMeals: z.coerce.number().int('Meals must be a whole number.').min(1, 'A plan needs at least 1 meal.').max(1000, 'That is too many meals for one plan.'),
  mealTypes: z.array(z.enum(MEAL_TYPES)).min(1, 'Choose at least one meal.'),
  priceInr: z.coerce.number().min(0, 'Price cannot be negative.').max(100000, 'Price is too high.'),
  description: z.string().trim().max(300, 'Description is too long.').optional(),
})

export async function addMessPlan(formData: FormData): Promise<SetupActionResult> {
  await requireRole('mess_owner')
  const parsed = planSchema.safeParse({
    messId: text(formData, 'mess_id'),
    name: text(formData, 'name'),
    billingMode: text(formData, 'billing_mode'),
    entitledMeals: text(formData, 'entitled_meals'),
    mealTypes: formData.getAll('meal_types').filter((v): v is string => typeof v === 'string'),
    priceInr: text(formData, 'price_inr'),
    description: optionalText(formData, 'description'),
  })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'Check the plan details and try again.') }

  const supabase = await createClient()
  const { error } = await supabase.from('mess_plans').insert({
    mess_id: parsed.data.messId,
    name: parsed.data.name,
    billing_mode: parsed.data.billingMode,
    entitled_meals: parsed.data.entitledMeals,
    meal_types: parsed.data.mealTypes,
    price_minor: Math.round(parsed.data.priceInr * 100),
    description: parsed.data.description ?? null,
  })
  if (error) {
    if (error.code === '23505') return { success: false, message: 'You already have a plan with this name. Pick a different name.' }
    return { success: false, message: 'The plan could not be saved. Please try again.' }
  }
  refresh()
  return { success: true, message: 'Plan added.' }
}

const planActiveSchema = z.object({ planId: z.string().uuid(), isActive: z.enum(['true', 'false']) })

export async function setMessPlanActive(formData: FormData): Promise<SetupActionResult> {
  await requireRole('mess_owner')
  const parsed = planActiveSchema.safeParse({ planId: text(formData, 'plan_id'), isActive: text(formData, 'is_active') })
  if (!parsed.success) return { success: false, message: 'That plan could not be updated.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('mess_plans')
    .update({ is_active: parsed.data.isActive === 'true' })
    .eq('id', parsed.data.planId)
    .select('id')
  if (error || !data || data.length !== 1) return { success: false, message: 'That plan could not be updated.' }
  refresh()
  return { success: true, message: parsed.data.isActive === 'true' ? 'Plan is visible to students again.' : 'Plan hidden from students. Existing subscribers are not affected.' }
}

const mealSettingSchema = z
  .object({
    messId: z.string().uuid(),
    mealType: z.enum(MEAL_TYPES),
    cutoffTime: z.string().regex(TIME_PATTERN, 'Enter a valid cutoff time.'),
    serviceStart: z.string().regex(TIME_PATTERN, 'Enter a valid start time.'),
    serviceEnd: z.string().regex(TIME_PATTERN, 'Enter a valid end time.'),
    availableDays: z.array(z.coerce.number().int().min(1).max(7)).min(1, 'Choose at least one serving day.'),
    isAvailable: z.boolean(),
  })
  .refine((v) => v.serviceEnd > v.serviceStart, { message: 'Service must end after it starts.', path: ['serviceEnd'] })
  .refine((v) => v.cutoffTime < v.serviceStart, { message: 'The pause cutoff must be before service starts.', path: ['cutoffTime'] })

export async function saveMealSetting(formData: FormData): Promise<SetupActionResult> {
  await requireRole('mess_owner')
  const parsed = mealSettingSchema.safeParse({
    messId: text(formData, 'mess_id'),
    mealType: text(formData, 'meal_type'),
    cutoffTime: text(formData, 'cutoff_time'),
    serviceStart: text(formData, 'service_start_time'),
    serviceEnd: text(formData, 'service_end_time'),
    availableDays: formData.getAll('available_days').filter((v): v is string => typeof v === 'string'),
    isAvailable: text(formData, 'is_available') === 'on',
  })
  if (!parsed.success) return { success: false, message: firstIssue(parsed.error, 'Check the meal settings and try again.') }

  const days = Array.from(new Set(parsed.data.availableDays)).sort((a, b) => a - b)
  const values = {
    cutoff_time: parsed.data.cutoffTime,
    service_start_time: parsed.data.serviceStart,
    service_end_time: parsed.data.serviceEnd,
    available_days: days,
    is_available: parsed.data.isAvailable,
  }

  const supabase = await createClient()
  const existing = await supabase
    .from('mess_meal_settings')
    .select('meal_type')
    .eq('mess_id', parsed.data.messId)
    .eq('meal_type', parsed.data.mealType)
    .maybeSingle()
  if (existing.error) return { success: false, message: 'The meal settings could not be saved. Please try again.' }

  const result = existing.data
    ? await supabase
        .from('mess_meal_settings')
        .update(values)
        .eq('mess_id', parsed.data.messId)
        .eq('meal_type', parsed.data.mealType)
        .select('meal_type')
    : await supabase
        .from('mess_meal_settings')
        .insert({ mess_id: parsed.data.messId, meal_type: parsed.data.mealType, ...values })
        .select('meal_type')

  if (result.error || !result.data || result.data.length !== 1) {
    return { success: false, message: 'The meal settings could not be saved. Check that this mess belongs to your account.' }
  }
  refresh()
  return { success: true, message: 'Meal settings saved.' }
}
