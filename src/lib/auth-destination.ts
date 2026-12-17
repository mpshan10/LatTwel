import type { Role } from '@/types/domain'

export function authDestination(role: Role, newAccount = false) {
  if (role === 'vendor') return '/vendor'
  return newAccount ? '/onboarding' : '/learn'
}
