import type { SelectOption } from '@/src/types/common';
import { TRAINING_PROGRAMS_DATA } from './academyInfo';

const CONFIRMED_PROGRAM_SLUGS = new Set([
  'fitness-agility',
  'batting',
  'fast-bowling',
  'fielding',
]);

export const PROGRAM_SELECT_OPTIONS: SelectOption[] = [
  { label: 'Select a training program', value: '' },
  ...TRAINING_PROGRAMS_DATA.filter((program) => CONFIRMED_PROGRAM_SLUGS.has(program.slug)).map(
    (program) => ({ label: program.title, value: program.slug }),
  ),
];

export const GENDER_OPTIONAL_OPTIONS: SelectOption[] = [
  { label: 'Prefer not to specify (Optional)', value: '' },
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
];

export const RELATIONSHIP_OPTIONS: SelectOption[] = [
  { label: 'Select relationship', value: '' },
  { label: 'Father', value: 'father' },
  { label: 'Mother', value: 'mother' },
  { label: 'Legal Guardian', value: 'legal-guardian' },
  { label: 'Sibling / Family Member', value: 'family-member' },
  { label: 'Self (Adult Applicant 18+)', value: 'self' },
];

export const EXPERIENCE_OPTIONS: SelectOption[] = [
  { label: 'Select cricket experience level', value: '' },
  { label: 'Beginner', value: 'beginner' },
  { label: 'Intermediate', value: 'intermediate' },
  { label: 'Competitive', value: 'competitive' },
  { label: 'Advanced / Specialist Role', value: 'advanced' },
];

// These are preference windows, not a published training timetable. Exact slots
// remain admin-editable and are shown as To be confirmed until provided.
export const PREFERRED_BATCH_OPTIONS: SelectOption[] = [
  { label: 'Select preferred training window', value: '' },
  { label: 'Morning', value: 'morning' },
  { label: 'Afternoon', value: 'afternoon' },
  { label: 'Evening', value: 'evening' },
  { label: 'Weekend', value: 'weekend' },
];
