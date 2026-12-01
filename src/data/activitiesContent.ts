export type ScheduleDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type ScheduleCategory =
  | 'Fitness & Agility'
  | 'Batting'
  | 'Tape Ball Bowling'
  | 'Fielding'
  | 'Match Simulation';

export const SCHEDULE_DAYS: ScheduleDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const SCHEDULE_CATEGORIES: ScheduleCategory[] = [
  'Fitness & Agility',
  'Batting',
  'Tape Ball Bowling',
  'Fielding',
  'Match Simulation',
];

export type AchievementCategory =
  | 'Tournament Honors'
  | 'Player Milestones'
  | 'Academy Recognition';

export const ACHIEVEMENT_CATEGORIES: Array<'All' | AchievementCategory> = [
  'All',
  'Tournament Honors',
  'Player Milestones',
  'Academy Recognition',
];

export type GalleryCategory = 'Training Drills' | 'Match Highlights' | 'Bowling Clinic' | 'Campus & Ground';

export const GALLERY_CATEGORIES: Array<'All' | GalleryCategory> = [
  'All',
  'Training Drills',
  'Match Highlights',
  'Bowling Clinic',
  'Campus & Ground',
];
