import type { Membership } from './api';

/** Role → i18n key (keys are literal so the i18n checker can see them). */
export const ROLE_KEY: Record<Membership['role'], string> = {
  OWNER: 'roleOwner',
  MANAGER: 'roleManager',
  HEAD_COACH: 'roleHeadCoach',
  COACH: 'roleCoach',
  NUTRITIONIST: 'roleNutritionist',
  RECEPTION: 'roleReception',
  MEMBER: 'roleMember',
  PLATFORM_ADMIN: 'rolePlatformAdmin',
};
