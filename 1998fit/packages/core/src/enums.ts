export const ROLES = ['OWNER', 'MANAGER', 'HEAD_COACH', 'COACH', 'NUTRITIONIST', 'RECEPTION', 'MEMBER', 'PLATFORM_ADMIN'] as const;
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES: readonly Role[] = ['OWNER', 'MANAGER', 'HEAD_COACH', 'COACH', 'NUTRITIONIST', 'RECEPTION'];

export const MUSCLES = [
  'chest', 'upper_chest', 'front_delts', 'side_delts', 'rear_delts', 'lats', 'upper_back', 'traps', 'biceps',
  'triceps', 'forearms', 'abs', 'obliques', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MEAL_SLOTS = ['BREAKFAST', 'SNACK_AM', 'LUNCH', 'PRE_WORKOUT', 'DINNER', 'SNACK_PM', 'SUHOOR', 'IFTAR'] as const;
export const BADGE_CODES = [
  'FIRST_SESSION', 'STREAK_7', 'STREAK_30', 'SESSIONS_50', 'SESSIONS_100', 'TONNAGE_10T', 'PR_FIRST',
  'BENCH_100KG', 'SQUAT_140KG', 'DEADLIFT_180KG', 'NUTRITION_7DAYS',
] as const;
