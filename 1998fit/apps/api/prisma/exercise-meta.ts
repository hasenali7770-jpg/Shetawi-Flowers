/**
 * Exercise metadata for the 47 seed exercises (muscle taxonomy from section 12, difficulty 1..3, mechanics,
 * equipment types). Names come from seed/seed.json; this file only adds classification.
 */
export interface ExerciseMeta {
  primary: string[];
  secondary: string[];
  difficulty: 1 | 2 | 3;
  mechanics: 'COMPOUND' | 'ISOLATION';
  equipment: string[];
}

const m = (primary: string[], secondary: string[], difficulty: 1 | 2 | 3, mechanics: 'COMPOUND' | 'ISOLATION', equipment: string[]): ExerciseMeta => ({
  primary, secondary, difficulty, mechanics, equipment,
});

export const EXERCISE_META: Record<string, ExerciseMeta> = {
  back_squat: m(['quads', 'glutes'], ['adductors', 'lower_back'], 2, 'COMPOUND', ['barbell', 'squat_rack']),
  bench_press: m(['chest'], ['triceps', 'front_delts'], 2, 'COMPOUND', ['barbell', 'flat_bench']),
  lat_pulldown: m(['lats'], ['biceps', 'upper_back'], 1, 'COMPOUND', ['lat_pulldown_machine']),
  seated_db_press: m(['front_delts'], ['side_delts', 'triceps'], 1, 'COMPOUND', ['dumbbells', 'adjustable_bench']),
  leg_curl: m(['hamstrings'], [], 1, 'ISOLATION', ['leg_curl_machine']),
  plank: m(['abs'], ['obliques', 'lower_back'], 1, 'ISOLATION', ['bodyweight']),
  db_romanian_deadlift: m(['hamstrings', 'glutes'], ['lower_back'], 1, 'COMPOUND', ['dumbbells']),
  incline_db_press: m(['upper_chest'], ['front_delts', 'triceps'], 1, 'COMPOUND', ['dumbbells', 'adjustable_bench']),
  seated_cable_row: m(['upper_back', 'lats'], ['biceps', 'rear_delts'], 1, 'COMPOUND', ['cable_row']),
  leg_press: m(['quads', 'glutes'], ['adductors'], 1, 'COMPOUND', ['leg_press_machine']),
  lateral_raise: m(['side_delts'], [], 1, 'ISOLATION', ['dumbbells']),
  db_curl: m(['biceps'], ['forearms'], 1, 'ISOLATION', ['dumbbells']),
  triceps_pushdown: m(['triceps'], [], 1, 'ISOLATION', ['cable_station']),
  barbell_row: m(['upper_back', 'lats'], ['biceps', 'rear_delts', 'lower_back'], 2, 'COMPOUND', ['barbell']),
  overhead_press: m(['front_delts'], ['side_delts', 'triceps', 'abs'], 2, 'COMPOUND', ['barbell', 'squat_rack']),
  pull_up_pulldown: m(['lats'], ['biceps', 'upper_back'], 2, 'COMPOUND', ['pull_up_bar', 'lat_pulldown_machine']),
  barbell_curl: m(['biceps'], ['forearms'], 1, 'ISOLATION', ['barbell']),
  skull_crusher: m(['triceps'], [], 2, 'ISOLATION', ['ez_bar', 'flat_bench']),
  romanian_deadlift: m(['hamstrings', 'glutes'], ['lower_back', 'traps'], 2, 'COMPOUND', ['barbell']),
  standing_calf_raise: m(['calves'], [], 1, 'ISOLATION', ['calf_raise_machine']),
  cable_crunch: m(['abs'], ['obliques'], 1, 'ISOLATION', ['cable_station']),
  one_arm_db_row: m(['lats', 'upper_back'], ['biceps', 'rear_delts'], 1, 'COMPOUND', ['dumbbells', 'flat_bench']),
  cable_fly: m(['chest'], ['front_delts'], 1, 'ISOLATION', ['cable_station']),
  face_pull: m(['rear_delts'], ['upper_back', 'traps'], 1, 'ISOLATION', ['cable_station']),
  hammer_curl: m(['biceps', 'forearms'], [], 1, 'ISOLATION', ['dumbbells']),
  rope_pushdown: m(['triceps'], [], 1, 'ISOLATION', ['cable_station']),
  hip_thrust: m(['glutes'], ['hamstrings'], 2, 'COMPOUND', ['barbell', 'flat_bench']),
  bulgarian_split_squat: m(['quads', 'glutes'], ['adductors'], 2, 'COMPOUND', ['dumbbells', 'flat_bench']),
  leg_extension: m(['quads'], [], 1, 'ISOLATION', ['leg_extension_machine']),
  seated_leg_curl: m(['hamstrings'], [], 1, 'ISOLATION', ['seated_leg_curl_machine']),
  seated_calf_raise: m(['calves'], [], 1, 'ISOLATION', ['seated_calf_machine']),
  hanging_leg_raise: m(['abs'], ['obliques'], 2, 'ISOLATION', ['pull_up_bar']),
  db_shoulder_press: m(['front_delts'], ['side_delts', 'triceps'], 1, 'COMPOUND', ['dumbbells', 'adjustable_bench']),
  dips: m(['chest', 'triceps'], ['front_delts'], 2, 'COMPOUND', ['dip_station']),
  deadlift: m(['glutes', 'hamstrings', 'lower_back'], ['quads', 'traps', 'forearms'], 3, 'COMPOUND', ['barbell']),
  weighted_pull_up: m(['lats'], ['biceps', 'upper_back'], 3, 'COMPOUND', ['pull_up_bar', 'dip_belt']),
  incline_bench_press: m(['upper_chest'], ['front_delts', 'triceps'], 2, 'COMPOUND', ['barbell', 'incline_bench']),
  machine_chest_press: m(['chest'], ['triceps', 'front_delts'], 1, 'COMPOUND', ['chest_press_machine']),
  machine_shoulder_press: m(['front_delts'], ['side_delts', 'triceps'], 1, 'COMPOUND', ['shoulder_press_machine']),
  cable_lateral_raise: m(['side_delts'], [], 1, 'ISOLATION', ['cable_station']),
  overhead_triceps_ext: m(['triceps'], [], 1, 'ISOLATION', ['cable_station']),
  close_grip_pulldown: m(['lats'], ['biceps', 'upper_back'], 1, 'COMPOUND', ['lat_pulldown_machine']),
  straight_arm_pulldown: m(['lats'], ['rear_delts'], 1, 'ISOLATION', ['cable_station']),
  rear_delt_fly: m(['rear_delts'], ['upper_back'], 1, 'ISOLATION', ['dumbbells']),
  incline_db_curl: m(['biceps'], [], 1, 'ISOLATION', ['dumbbells', 'incline_bench']),
  cable_curl: m(['biceps'], ['forearms'], 1, 'ISOLATION', ['cable_station']),
  hack_squat: m(['quads'], ['glutes', 'adductors'], 2, 'COMPOUND', ['hack_squat_machine']),
};
