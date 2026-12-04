import type { Profile } from './context'

/** 관리자 화면은 승인된 현재 임원진에게만 표시한다. */
export function canAccessAdmin(
  profile: Profile | null,
  alumni: boolean,
  alumniVerified: boolean,
): boolean {
  return alumniVerified
    && profile?.status === 'approved'
    && profile.role === 'officer'
    && !alumni
}
