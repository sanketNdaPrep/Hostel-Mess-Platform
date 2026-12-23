/**
 * Where a signed-in person belongs. Pure on purpose: the role comes from the trusted `profiles.role`
 * column, never from user-editable metadata. An unknown or missing role returns null so callers show
 * the public page instead of redirecting into a loop.
 */
export function dashboardPathForRole(role: string | null | undefined): string | null {
  switch (role) {
    case 'student':
      return '/student-dashboard'
    case 'mess_owner':
      return '/owner-dashboard'
    case 'admin':
      return '/admin-dashboard'
    default:
      return null
  }
}
