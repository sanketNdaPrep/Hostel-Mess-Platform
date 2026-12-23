import { describe, expect, it } from 'vitest'
import { dashboardPathForRole } from '@/lib/auth/dashboard-path'

describe('dashboardPathForRole', () => {
  it('sends each trusted role to its own dashboard', () => {
    expect(dashboardPathForRole('student')).toBe('/student-dashboard')
    expect(dashboardPathForRole('mess_owner')).toBe('/owner-dashboard')
    expect(dashboardPathForRole('admin')).toBe('/admin-dashboard')
  })

  it('returns null for a missing or unknown role so nobody is redirected into a loop', () => {
    expect(dashboardPathForRole(null)).toBeNull()
    expect(dashboardPathForRole(undefined)).toBeNull()
    expect(dashboardPathForRole('')).toBeNull()
    expect(dashboardPathForRole('superuser')).toBeNull()
    expect(dashboardPathForRole('Student')).toBeNull()
  })
})
