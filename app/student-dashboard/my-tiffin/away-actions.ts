'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getIstDate } from '@/lib/ledger/ist'
import { parseAwayForm } from '@/lib/tracker/away-form'
import { isMealType } from '@/lib/tracker/rows'
import type { MealType } from '@/lib/tracker/types'
import { requireRole } from '@/utils/supabase/require-role'
import { createClient } from '@/utils/supabase/server'

export type AwayActionResult = { success: true; message: string } | { success: false; message: string }

const idSchema = z.string().uuid()

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === 'string' ? value : ''
}

function messageForDatabaseError(message: string): string {
  if (message.includes('short reason')) return 'Please add a short reason (at least 3 letters) for a future date or for more than one meal.'
  if (message.includes('already has 200')) return 'This tracker already has 200 away entries. Remove old ones first.'
  if (message.includes('has ended')) return 'This tracker has ended, so it can no longer be changed.'
  if (message.includes('cannot start before')) return 'Away days cannot start before the plan start date.'
  if (message.includes('too far ahead')) return 'That date is too far ahead.'
  if (message.includes('Tracker not found')) return 'That tracker could not be found.'
  return 'We could not save this. Please try again.'
}

function refresh(trackerId: string) {
  revalidatePath('/student-dashboard/my-tiffin/' + trackerId)
  revalidatePath('/student-dashboard')
  revalidatePath('/student-dashboard/profile')
}

/**
 * Marks days or meals as "away" on one of the student's own trackers (a private calculator, never the
 * verified ledger). The server decides today (IST) and re-checks every rule; the database checks them again.
 */
export async function addAwayAction(formData: FormData): Promise<AwayActionResult> {
  const user = await requireRole('student')
  const trackerId = idSchema.safeParse(text(formData, 'tracker_id'))
  if (!trackerId.success) return { success: false, message: 'That tracker could not be found.' }

  const supabase = await createClient()
  const [trackerResult, slotsResult] = await Promise.all([
    supabase.from('personal_trackers').select('id, start_date, status').eq('id', trackerId.data).maybeSingle(),
    supabase.from('personal_tracker_slots').select('meal_type').eq('tracker_id', trackerId.data),
  ])
  if (trackerResult.error || slotsResult.error) return { success: false, message: 'We could not check this tracker. Please try again.' }
  const tracker = trackerResult.data
  if (!tracker) return { success: false, message: 'That tracker could not be found.' }
  if (tracker.status !== 'active') return { success: false, message: 'This tracker has ended, so it can no longer be changed.' }

  const trackerMeals: MealType[] = []
  for (const row of slotsResult.data ?? []) {
    if (isMealType(row.meal_type) && trackerMeals.indexOf(row.meal_type) === -1) trackerMeals.push(row.meal_type)
  }

  const parsed = parseAwayForm(
    { fromDate: text(formData, 'from_date'), toDate: text(formData, 'to_date'), meal: text(formData, 'meal'), reason: text(formData, 'reason') },
    trackerMeals,
    { today: getIstDate(), trackerStartDate: tracker.start_date },
  )
  if (!parsed.ok) return { success: false, message: parsed.error }

  const { error } = await supabase.from('personal_tracker_away').insert({
    tracker_id: tracker.id,
    student_id: user.id,
    from_date: parsed.value.fromDate,
    to_date: parsed.value.toDate,
    meal_type: parsed.value.mealType,
    reason: parsed.value.reason,
  })
  if (error) return { success: false, message: messageForDatabaseError(error.message) }

  refresh(tracker.id)
  return { success: true, message: 'Marked as away. Your end date has been updated.' }
}

/** Removes one away entry (the undo). Only the student's own rows can be removed (RLS). */
export async function removeAwayAction(trackerId: string, awayId: string): Promise<AwayActionResult> {
  await requireRole('student')
  const tracker = idSchema.safeParse(trackerId)
  const away = idSchema.safeParse(awayId)
  if (!tracker.success || !away.success) return { success: false, message: 'That entry could not be found.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('personal_tracker_away')
    .delete()
    .eq('id', away.data)
    .eq('tracker_id', tracker.data)
    .select('id')
  if (error) return { success: false, message: 'We could not remove this. Please try again.' }
  if (!data || data.length === 0) return { success: false, message: 'That entry was already removed.' }

  refresh(tracker.data)
  return { success: true, message: 'Removed.' }
}
