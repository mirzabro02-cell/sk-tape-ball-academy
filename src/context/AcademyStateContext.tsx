import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import heroImg from '@/src/assets/images/hero_cricket_academy_1795439223672.jpg';
import lanesImg from '@/src/assets/images/academy_training_lanes_1795439225599.jpg';
import battingImg from '@/src/assets/images/drill_power_batting_1795439224792.jpg';
import paceImg from '@/src/assets/images/drill_pace_bowling_1795439224452.jpg';
import fieldingImg from '@/src/assets/images/drill_fielding_agility_1795439226739.jpg';
import {
  ABOUT_HERO_GROUND_VISUAL,
  HERO_STADIUM_VISUAL,
  OFFICIAL_LOGO_CONFIG,
} from '@/src/assets/branding';
import { ACADEMY_BRAND } from '@/src/data/brand';
import { DEFAULT_LEGAL_DOCUMENTS } from '@/src/data/legalContent';
import { isSupabaseConfigured, rawSupabase } from '@/src/services/supabaseClient';
import {
  deleteSupabaseBatch,
  deleteSupabaseMatch,
  deleteSupabaseStudent,
  fetchCoreSupabaseData,
  fetchSupabaseCmsSnapshot,
  insertSupabaseAdmission,
  isValidUuid,
  lookupSupabaseApplicationStatus,
  saveSupabaseCmsSnapshot,
  updateSupabaseAdmission,
  upsertSupabaseBatch,
  upsertSupabaseMatch,
  upsertSupabaseStudent,
  type RegistrationSubmitInput,
  type RepositoryActionResult,
} from '@/src/services/supabaseAcademyService';
import type {
  AdminAchievement,
  AdminApplication,
  AdminBatch,
  AdminBlogPost,
  AdminCoach,
  AdminFacilityItem,
  AdminFaqItem,
  AdminFeePackage,
  AdminFeeRecord,
  AdminLegalDocument,
  AdminMatch,
  AdminMediaItem,
  AdminPaymentHistoryItem,
  AdminProgram,
  AdminScheduleItem,
  AdminStudent,
  AdminTestimonial,
  AdminWebsiteContentSection,
  AdmissionDecisionStatus,
} from '@/src/types/admin';
import { createManagedMedia, type ManagedMediaValue } from '@/src/types/media';
import { sanitizeExternalUrl } from '@/src/utils/validation';

export interface AcademySocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  tiktok: string;
}

export interface AcademyMaintenanceSettings {
  enabled: boolean;
  heading: string;
  message: string;
  reopeningDateTime: string;
  contactPhone: string;
  contactEmail: string;
  whatsapp: string;
  backgroundMedia: ManagedMediaValue;
}

export interface PublicPageHeroDefinition {
  key: string;
  label: string;
  path: string;
}

export const PUBLIC_PAGE_HERO_DEFINITIONS: PublicPageHeroDefinition[] = [
  { key: 'home', label: 'Home Page', path: '/' },
  { key: 'about', label: 'About Us', path: '/about' },
  { key: 'programs', label: 'Training Programs', path: '/programs' },
  { key: 'coaches', label: 'Coaches', path: '/coaches' },
  { key: 'matches', label: 'Matches & Results', path: '/matches' },
  { key: 'achievements', label: 'Achievements', path: '/achievements' },
  { key: 'gallery', label: 'Gallery', path: '/gallery' },
  { key: 'updates', label: 'Updates & News', path: '/updates' },
  { key: 'contact', label: 'Contact Us', path: '/contact' },
  { key: 'admissions', label: 'Admissions', path: '/admissions' },
  { key: 'schedule', label: 'Schedule', path: '/schedule' },
  { key: 'facilities', label: 'Facilities', path: '/facilities' },
  { key: 'fees', label: 'Fees & Plans', path: '/fees' },
  { key: 'faqs', label: 'FAQs', path: '/faqs' },
  { key: 'register', label: 'Player Registration', path: '/register' },
  { key: 'application-status', label: 'Track Application', path: '/application-status' },
  { key: 'legal', label: 'Policies & Legal', path: '/privacy-policy' },
];

export interface AdmissionsCmsDetails {
  whoCanJoin: string;
  ageRange: string;
  ageGroups: string;
  previousExperience: string;
  eligibilitySafety: string;
  admissionProcess: string;
  trialSessions: string;
  requiredDocuments: string;
  whoReceivesApplications: string;
  whoConfirmsAdmission: string;
}

export interface ScheduleCmsDetails {
  trainingDays: string;
  morningEveningTimings: string;
  otherBatchTimings: string;
  maxStudentsPerBatch: string;
  sessionDuration: string;
  exactVenueAddress: string;
  groundOwnership: string;
  seasonalChanges: string;
}

export interface AchievementsCmsDetails {
  leaguesOverview: string;
  recordsStatus: string;
  playerStoriesStatus: string;
  partnershipsStatus: string;
}

export interface FacilitiesCmsDetails {
  availabilityStatus: string;
}

export interface FeesCmsDetails {
  publicFeeDisplayNote: string;
  admissionFee: string;
  monthlyAndPackages: string;
  trialClassFee: string;
  paymentMethods: string;
  dueDatesDiscountsRefund: string;
}

export interface ProgramsCmsDetails {
  approachSummary: string;
  progressionPlans: string;
  additionalFormats: string;
  hardBallTraining: string;
}

export interface AcademySiteSettings {
  academyName: string;
  shortName: string;
  tagline: string;
  footerBio: string;
  founderName: string;
  founderRole: string;
  launchedNote: string;
  aboutStory: string;
  aboutMission: string;
  aboutVision: string;
  aboutValues: string[];
  admissionsDetails: AdmissionsCmsDetails;
  scheduleDetails: ScheduleCmsDetails;
  achievementsDetails: AchievementsCmsDetails;
  facilitiesDetails: FacilitiesCmsDetails;
  feesDetails: FeesCmsDetails;
  programsDetails: ProgramsCmsDetails;
  phone: string;
  whatsappUrlOrNumber: string;
  email: string;
  locationText: string;
  mapUrl: string;
  trainingHours: string;
  socials: AcademySocialLinks;
  logo: ManagedMediaValue;
  heroMedia: ManagedMediaValue;
  aboutMedia: ManagedMediaValue;
  ownerMedia: ManagedMediaValue;
  pageHeroBackgrounds: Record<string, ManagedMediaValue>;
  maintenance: AcademyMaintenanceSettings;
  showPublicFees: boolean;
  seoTitle: string;
  seoDescription: string;
  notifyApplications: boolean;
  notifyFees: boolean;
  adminDisplayName: string;
  adminEmail: string;
}

export interface AcademyPersistedState {
  contentCleanupVersion?: number;
  siteSettings: AcademySiteSettings;
  coaches: AdminCoach[];
  programs: AdminProgram[];
  batches: AdminBatch[];
  schedules: AdminScheduleItem[];
  matches: AdminMatch[];
  achievements: AdminAchievement[];
  gallery: AdminMediaItem[];
  facilities: AdminFacilityItem[];
  faqs: AdminFaqItem[];
  legalDocuments: AdminLegalDocument[];
  testimonials: AdminTestimonial[];
  blogPosts: AdminBlogPost[];
  students: AdminStudent[];
  applications: AdminApplication[];
  feePackages: AdminFeePackage[];
  feeRecords: AdminFeeRecord[];
  paymentHistory: AdminPaymentHistoryItem[];
  websiteSections: AdminWebsiteContentSection[];
}

const STORAGE_KEY = 'sk_academy_site_state_v1';
const CURRENT_CONTENT_CLEANUP_VERSION = 3;

export const CONFIRMED_PROGRAM_IDS = new Set([
  'prog-fitness',
  'prog-batting',
  'prog-bowling',
  'prog-fielding',
]);

const UNCONFIRMED_DEFAULT_PROGRAM_IDS = new Set([
  'prog-keeping',
  'prog-spin',
  'prog-beginner',
  'prog-advanced',
  'prog-personal',
]);

const SEEDED_DEFAULT_GALLERY_IDS = new Set([
  'med-stadium',
  'med-hero',
  'med-lanes',
  'med-batting',
  'med-bowling',
  'med-fielding',
]);

const DEFAULT_SITE_SETTINGS: AcademySiteSettings = {
  academyName: ACADEMY_BRAND.name,
  shortName: ACADEMY_BRAND.shortName,
  tagline: ACADEMY_BRAND.tagline,
  footerBio:
    'Dedicated tape ball cricket coaching focused on athletic fitness, structured batting methods, bowling precision, and disciplined fielding in Sabzazar, Lahore.',
  founderName: ACADEMY_BRAND.founderName,
  founderRole: 'Founder / Owner',
  launchedNote: ACADEMY_BRAND.launchedNote,
  aboutStory:
    'SK Tape Ball Academy grew from Sami Khan’s personal cricket journey. He experienced limited resources, fewer opportunities, and a lack of proper cricket awareness and guidance.\n\nThese challenges inspired him to create a platform where young cricketers can access quality training, professional coaching, and meaningful opportunities.',
  aboutMission:
    'Provide organized, quality tape-ball cricket training; improve fitness and cricket skills; build discipline, confidence, and sportsmanship; and help committed players develop their potential and access cricket opportunities.',
  aboutVision:
    'Develop SK Tape Ball Academy into a recognized, modern, professionally managed cricket training platform; introduce structured coaching and player-development systems; nurture emerging talent; and help players compete, improve, and progress.',
  aboutValues: [
    'Discipline',
    'Hard Work',
    'Consistency',
    'Fitness',
    'Teamwork',
    'Respect',
    'Sportsmanship',
    'Commitment',
    'Equal Opportunity',
  ],
  admissionsDetails: {
    whoCanJoin: 'To be confirmed',
    ageRange: 'To be confirmed',
    ageGroups: 'To be confirmed',
    previousExperience: 'To be confirmed',
    eligibilitySafety: 'To be confirmed',
    admissionProcess: 'To be confirmed',
    trialSessions: 'To be confirmed',
    requiredDocuments: 'To be confirmed',
    whoReceivesApplications: 'To be confirmed',
    whoConfirmsAdmission: 'To be confirmed',
  },
  scheduleDetails: {
    trainingDays: 'To be confirmed',
    morningEveningTimings: 'To be confirmed',
    otherBatchTimings: 'To be confirmed',
    maxStudentsPerBatch: 'To be confirmed',
    sessionDuration: 'To be confirmed',
    exactVenueAddress: 'To be confirmed',
    groundOwnership: 'To be confirmed',
    seasonalChanges: 'To be confirmed',
  },
  achievementsDetails: {
    leaguesOverview:
      'The academy has organized and promoted multiple tape-ball leagues and tournaments, including SK Academy leagues and single-wicket events.',
    recordsStatus: 'To be confirmed',
    playerStoriesStatus: 'To be confirmed',
    partnershipsStatus: 'To be confirmed',
  },
  facilitiesDetails: {
    availabilityStatus: 'To be confirmed',
  },
  feesDetails: {
    publicFeeDisplayNote: 'To be confirmed',
    admissionFee: 'To be confirmed',
    monthlyAndPackages: 'To be confirmed',
    trialClassFee: 'To be confirmed',
    paymentMethods: 'To be confirmed',
    dueDatesDiscountsRefund: 'To be confirmed',
  },
  programsDetails: {
    approachSummary:
      'A structured, skill-based and repetition-focused approach: assess the player, identify strengths and weaknesses, work on specific areas through drills and practice methods, and develop performance progressively.',
    progressionPlans: 'To be confirmed',
    additionalFormats: 'To be confirmed',
    hardBallTraining: 'To be confirmed',
  },
  phone: '',
  whatsappUrlOrNumber: '',
  email: '',
  locationText: ACADEMY_BRAND.operatingLocation,
  mapUrl: '',
  trainingHours: '',
  socials: {
    facebook: '',
    instagram: '',
    youtube: '',
    tiktok: '',
  },
  logo: createManagedMedia(OFFICIAL_LOGO_CONFIG.src, { fit: 'contain', posX: 50, posY: 50, scale: 1 }),
  heroMedia: createManagedMedia(HERO_STADIUM_VISUAL, { fit: 'cover', posX: 70, posY: 35, scale: 1 }),
  aboutMedia: createManagedMedia(lanesImg, { fit: 'cover', posX: 50, posY: 50, scale: 1 }),
  ownerMedia: createManagedMedia(null, { fit: 'cover', posX: 50, posY: 25, scale: 1 }),
  pageHeroBackgrounds: {
    about: createManagedMedia(ABOUT_HERO_GROUND_VISUAL, {
      fit: 'cover',
      posX: 55,
      posY: 65,
      scale: 1,
    }),
    programs: createManagedMedia(
      'https://images.unsplash.com/photo-1776229705223-d81a45527aa1?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 70, posY: 64, scale: 1 },
    ),
    coaches: createManagedMedia(
      'https://images.unsplash.com/photo-1776229705335-aaeb8f6a6f15?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 68, posY: 32, scale: 1 },
    ),
    facilities: createManagedMedia(
      'https://images.unsplash.com/photo-1771909712577-6101900100fa?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 60, posY: 72, scale: 1 },
    ),
    matches: createManagedMedia(
      'https://images.unsplash.com/photo-1750716413381-1c9a0d94db84?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 62, posY: 45, scale: 1 },
    ),
    achievements: createManagedMedia(
      'https://images.unsplash.com/photo-1674986778924-7a33c1531443?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 55, posY: 55, scale: 1 },
    ),
    gallery: createManagedMedia(
      'https://images.unsplash.com/photo-1779623283546-2f337cf24c85?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 62, posY: 42, scale: 1 },
    ),
    admissions: createManagedMedia(
      'https://images.unsplash.com/photo-1761757107088-9089fe9ad094?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 64, posY: 42, scale: 1 },
    ),
    register: createManagedMedia(
      'https://images.unsplash.com/photo-1779488389208-fd2dd9550919?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 68, posY: 56, scale: 1 },
    ),
    'application-status': createManagedMedia(
      'https://images.unsplash.com/photo-1761757106344-441482b56693?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 62, posY: 45, scale: 1 },
    ),
    schedule: createManagedMedia(
      'https://images.unsplash.com/photo-1771909713995-d793a0c93660?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 60, posY: 46, scale: 1 },
    ),
    fees: createManagedMedia(
      'https://images.unsplash.com/photo-1690111354184-cceee42df518?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 62, posY: 45, scale: 1 },
    ),
    updates: createManagedMedia(
      'https://images.unsplash.com/photo-1776229705257-dd6d016057e8?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 68, posY: 49, scale: 1 },
    ),
    faqs: createManagedMedia(
      'https://images.unsplash.com/photo-1771909713927-1035f4cabb7e?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 62, posY: 58, scale: 1 },
    ),
    contact: createManagedMedia(
      'https://images.unsplash.com/photo-1771909712748-5fca3eb92cd4?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 60, posY: 48, scale: 1 },
    ),
    legal: createManagedMedia(
      'https://images.unsplash.com/photo-1728536909253-a84ce4750d33?auto=format&fit=crop&w=2200&q=85',
      { fit: 'cover', posX: 55, posY: 50, scale: 1 },
    ),
  },
  maintenance: {
    enabled: false,
    heading: "We're Under Maintenance",
    message:
      'We are upgrading our academy website and training portal to deliver an improved experience. Thank you for your patience—we will be back online shortly.',
    reopeningDateTime: '',
    contactPhone: '',
    contactEmail: '',
    whatsapp: '',
    backgroundMedia: createManagedMedia(HERO_STADIUM_VISUAL, {
      fit: 'cover',
      posX: 60,
      posY: 40,
      scale: 1,
    }),
  },
  showPublicFees: false,
  seoTitle: 'SK Tape Ball Academy — Where Dreams Meet Opportunities.',
  seoDescription:
    'SK Tape Ball Academy in Sabzazar, Lahore. Structured tape ball cricket coaching covering fitness, batting, bowling, and fielding.',
  notifyApplications: true,
  notifyFees: false,
  adminDisplayName: 'Academy Administrator',
  adminEmail: '',
};

const DEFAULT_PROGRAMS: AdminProgram[] = [
  {
    id: 'prog-fitness',
    slug: 'fitness-agility',
    code: '01',
    title: 'Fitness',
    category: 'Skill Track',
    description:
      'Targets stamina, power, speed, mobility, flexibility, and elasticity using approximately 200 exercises.',
    focusLabel: 'Stamina · Power · Speed · Mobility · Flexibility · Elasticity',
    introduction:
      'Fitness training is designed to improve overall athletic conditioning, targeting stamina, power, speed, mobility, flexibility, and elasticity using approximately 200 exercises to develop movement and conditioning.',
    skillsCovered: [
      'Targets stamina, power, speed, mobility, flexibility, and elasticity',
      'Uses a wide range of exercises (approximately 200 exercises) to develop physical qualities',
      'Improves players’ overall movement and athletic conditioning',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on specific conditioning areas through structured drills and practice methods',
      'Develop physical performance progressively',
    ],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: lanesImg,
    published: true,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-batting',
    slug: 'batting',
    code: '02',
    title: 'Tape Ball Batting',
    category: 'Skill Track',
    description:
      'Begins with assessing each player’s strengths and weaknesses, followed by approximately 20–25 practice methods per shot.',
    focusLabel: 'Player Assessment · ~20–25 Methods Per Shot · Repetition',
    introduction:
      'Batting development begins with an assessment of each player’s strengths and weaknesses, followed by approximately 20–25 practice methods per shot with repetition to build technique, timing, control, and consistency.',
    skillsCovered: [
      'Assessment of each player’s strengths and weaknesses',
      'Shot development using approximately 20–25 practice methods per shot',
      'Repetition to build technique, timing, control, and consistency',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Practise specific batting areas and shots through structured methods',
      'Develop technique, timing, control, and consistency progressively',
    ],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: battingImg,
    published: true,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-bowling',
    slug: 'fast-bowling',
    code: '03',
    title: 'Tape Ball Bowling',
    category: 'Skill Track',
    description:
      'Focuses on improving bowling speed, accuracy, line, and length through specific drills and repeated practice.',
    focusLabel: 'Speed · Accuracy · Line · Length',
    introduction:
      'Bowling training focuses on improving bowling speed, accuracy, line, and length through specific drills and repeated practice.',
    skillsCovered: [
      'Improving bowling speed and accuracy',
      'Developing line and length control',
      'Specific drills and repeated practice',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on specific bowling areas through targeted drills and practice methods',
      'Develop speed, accuracy, line, and length progressively',
    ],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: paceImg,
    published: true,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-fielding',
    slug: 'fielding',
    code: '04',
    title: 'Fielding',
    category: 'Skill Track',
    description:
      'Includes short catches, fast catches, long/high catches, and ground-fielding drills for catching, movement, reaction, and control.',
    focusLabel: 'Short Catches · Fast Catches · Long/High Catches · Ground Fielding',
    introduction:
      'Fielding practice includes short catches, fast catches, long/high catches, and ground-fielding drills to improve catching, movement, reaction, and control.',
    skillsCovered: [
      'Short catches and fast catches',
      'Long and high catches',
      'Ground-fielding drills to improve catching, movement, reaction, and control',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on catching and ground-fielding areas through specific drills',
      'Develop catching, movement, reaction, and control progressively',
    ],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: fieldingImg,
    published: true,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-keeping',
    slug: 'wicket-keeping',
    code: '05',
    title: 'Wicket Keeping',
    category: 'Skill Track',
    description: 'To be confirmed',
    focusLabel: 'To be confirmed',
    introduction: 'To be confirmed',
    skillsCovered: [],
    trainingApproach: [],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: fieldingImg,
    published: false,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-spin',
    slug: 'spin-bowling',
    code: '06',
    title: 'Spin Bowling',
    category: 'Skill Track',
    description: 'To be confirmed',
    focusLabel: 'To be confirmed',
    introduction: 'To be confirmed',
    skillsCovered: [],
    trainingApproach: [],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: lanesImg,
    published: false,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-beginner',
    slug: 'beginner',
    code: '07',
    title: 'Beginner Foundation Program',
    category: 'Level Track',
    description: 'To be confirmed',
    focusLabel: 'To be confirmed',
    introduction: 'To be confirmed',
    skillsCovered: [],
    trainingApproach: [],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: lanesImg,
    published: false,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-advanced',
    slug: 'advanced',
    code: '08',
    title: 'Advanced Performance Program',
    category: 'Level Track',
    description: 'To be confirmed',
    focusLabel: 'To be confirmed',
    introduction: 'To be confirmed',
    skillsCovered: [],
    trainingApproach: [],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: HERO_STADIUM_VISUAL,
    published: false,
    enrolledDemoCount: 0,
  },
  {
    id: 'prog-personal',
    slug: 'personal-coaching',
    code: '09',
    title: 'Personal Coaching (1-on-1)',
    category: 'Individual Coaching',
    description: 'To be confirmed',
    focusLabel: 'To be confirmed',
    introduction: 'To be confirmed',
    skillsCovered: [],
    trainingApproach: [],
    scheduleAndFeeNote: 'To be confirmed',
    imagePath: battingImg,
    published: false,
    enrolledDemoCount: 0,
  },
];

const DEFAULT_GALLERY: AdminMediaItem[] = [
  {
    id: 'med-stadium',
    mediaType: 'image',
    title: 'Floodlit Tape Ball Action Session',
    category: 'Match Highlights',
    caption: 'Evening floodlit tape ball batting execution under stadium lights.',
    assetPath: HERO_STADIUM_VISUAL,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
  {
    id: 'med-hero',
    mediaType: 'image',
    title: 'Twilight Practice Pitch',
    category: 'Campus & Ground',
    caption: 'Evening floodlit tape ball practice environment.',
    assetPath: heroImg,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
  {
    id: 'med-lanes',
    mediaType: 'image',
    title: 'Practice Lanes & Agility Setup',
    category: 'Training Drills',
    caption: 'Structured training lanes with agility ladder and boundary cones.',
    assetPath: lanesImg,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
  {
    id: 'med-batting',
    mediaType: 'image',
    title: 'Power Batting Timing Drill',
    category: 'Training Drills',
    caption: 'Focused shot execution and balance drills under floodlights.',
    assetPath: battingImg,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
  {
    id: 'med-bowling',
    mediaType: 'image',
    title: 'Pace & Line Accuracy Session',
    category: 'Bowling Clinic',
    caption: 'Release discipline and target-zone bowling practice.',
    assetPath: paceImg,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
  {
    id: 'med-fielding',
    mediaType: 'image',
    title: 'Catching & Reflex Circuit',
    category: 'Training Drills',
    caption: 'Short, fast, long/high catching, and ground-fielding drills.',
    assetPath: fieldingImg,
    published: false,
    uploadedLabel: 'Sample Visual',
  },
];

const DEFAULT_FACILITIES: AdminFacilityItem[] = [
  {
    id: 'fac-ground',
    title: 'Cricket Ground',
    category: 'Ground & Nets',
    description: '',
    published: false,
  },
  {
    id: 'fac-nets',
    title: 'Practice Nets',
    category: 'Ground & Nets',
    description: '',
    published: false,
  },
  {
    id: 'fac-equipment',
    title: 'Batting & Bowling Equipment',
    category: 'Training Equipment',
    description: '',
    published: false,
  },
  {
    id: 'fac-fitness',
    title: 'Fitness Area',
    category: 'Fitness & Conditioning',
    description: '',
    published: false,
  },
  {
    id: 'fac-changing',
    title: 'Changing Area',
    category: 'Player Amenities',
    description: '',
    published: false,
  },
  {
    id: 'fac-water',
    title: 'Drinking Water',
    category: 'Player Amenities',
    description: '',
    published: false,
  },
  {
    id: 'fac-first-aid',
    title: 'First Aid',
    category: 'Player Amenities',
    description: '',
    published: false,
  },
];

const DEFAULT_WEBSITE_SECTIONS: AdminWebsiteContentSection[] = [
  {
    id: 'hero',
    label: 'Hero Section',
    headline: 'Where Dreams Meet Opportunities.',
    subheadline: ACADEMY_BRAND.name,
    ctaLabel: 'Register Now',
    bodyNotes:
      'SK Tape Ball Academy in Sabzazar, Lahore focuses on structured fitness, batting, bowling, and fielding development.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'about',
    label: 'About Section',
    headline: 'Structured, Skill-Based & Repetition-Focused',
    subheadline: 'Founded by Sami Khan · Launched 18 August 2024 in Faisalabad · Sabzazar, Lahore',
    ctaLabel: 'About Academy',
    bodyNotes:
      'Founded by Sami Khan and launched on 18 August 2024 in Faisalabad (operating in Sabzazar, Lahore), the academy builds complete players through progressive practice.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'programs',
    label: 'Training Programs',
    headline: 'Core Training Areas',
    subheadline: 'Fitness, Tape Ball Batting, Tape Ball Bowling & Fielding',
    ctaLabel: 'View All Programs',
    bodyNotes: 'Displays the four confirmed training areas on the homepage and /programs.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'coaches',
    label: 'Coaches Directory',
    headline: 'Coaching Staff Directory',
    subheadline: 'Official coaching profiles managed directly in the Coach Management portal',
    ctaLabel: 'Meet Coaches',
    bodyNotes: 'Public /coaches page shows only verified, published coach records.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'matches',
    label: 'Matches & Results',
    headline: 'Matches & Results',
    subheadline: 'Leagues, tournaments, single-wicket competitions, and team matches',
    ctaLabel: 'Matches & Results',
    bodyNotes: 'Controls verified published fixtures and match results on the homepage and /matches.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'achievements',
    label: 'Achievements',
    headline: 'Achievements',
    subheadline: 'Honors & Milestones',
    ctaLabel: '',
    bodyNotes:
      'Leagues, tournaments, single-wicket events, and verified academy honors managed by SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'gallery',
    label: 'Gallery',
    headline: 'Gallery',
    subheadline: 'Approved Academy Media',
    ctaLabel: 'Open Gallery',
    bodyNotes: 'Approved photographs and video highlights published by SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'facilities',
    label: 'Facilities',
    headline: 'Facilities',
    subheadline: 'Training Ground & Infrastructure',
    ctaLabel: 'View Facilities',
    bodyNotes: 'Confirmed ground infrastructure and player facilities in Sabzazar, Lahore, Pakistan.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'admissions',
    label: 'Admissions Page',
    headline: 'Admissions',
    subheadline: 'Admissions & Registration Guide',
    ctaLabel: 'Register Now',
    bodyNotes:
      'Admission requirements, application details, and registration access for SK Tape Ball Academy in Sabzazar, Lahore.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'schedule',
    label: 'Schedule Page',
    headline: 'Schedule',
    subheadline: 'Batches & Training Timings',
    ctaLabel: 'Register Now',
    bodyNotes:
      'Training days, batch timings, session duration, and venue information for SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'fees',
    label: 'Fees & Plans Page',
    headline: 'Fees & Plans',
    subheadline: 'Membership & Fee Structure',
    ctaLabel: 'Register Now',
    bodyNotes:
      'Academy fee details, packages, and payment policies published by SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'faqs',
    label: 'FAQs Page',
    headline: 'Frequently Asked Questions',
    subheadline: 'Help & Academy Information',
    ctaLabel: '',
    bodyNotes:
      'Confirmed academy details and answers covering admissions, training programs, matches, and policies.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'register',
    label: 'Registration Page',
    headline: 'Student Registration',
    subheadline: 'Academy Admissions',
    ctaLabel: 'Submit Application',
    bodyNotes:
      'Submit student, guardian, and training details below for admission review by SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'testimonials',
    label: 'Testimonials',
    headline: 'Parent & Player Feedback',
    subheadline: 'Approved testimonials appear cleanly when published',
    ctaLabel: 'Submit Inquiry',
    bodyNotes: 'Shown on homepage automatically once verified reviews are published.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'blog',
    label: 'News & Updates',
    headline: 'Updates & News',
    subheadline: 'Official Announcements',
    ctaLabel: 'All Updates',
    bodyNotes:
      'Official announcements, training updates, and notices published by SK Tape Ball Academy.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'contact',
    label: 'Contact Section',
    headline: 'Questions or Admissions Inquiry?',
    subheadline: 'Sabzazar, Lahore · Full contact details and inquiry form on the Contact page',
    ctaLabel: 'Contact Us',
    bodyNotes: 'Links cleanly from the homepage to the dedicated /contact page.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
  {
    id: 'footer',
    label: 'Footer & Legal',
    headline: 'SK Tape Ball Academy',
    subheadline: 'Where Dreams Meet Opportunities.',
    ctaLabel: 'Register Now',
    bodyNotes: 'Controls academy footer identity alongside verified social and contact channels.',
    lastUpdatedLabel: 'Published',
    visible: true,
    published: true,
  },
];

const DEFAULT_FAQS: AdminFaqItem[] = [
  {
    id: 'faq-location',
    category: 'Academy Info',
    question: 'When was SK Tape Ball Academy launched and where does it operate?',
    answer:
      'The academy was launched in Faisalabad on 18 August 2024 and currently operates in Sabzazar, Lahore, Pakistan. Exact ground/street address: To be confirmed.',
    published: true,
  },
  {
    id: 'faq-programs',
    category: 'Training Programs',
    question: 'What are the confirmed training areas at SK Tape Ball Academy?',
    answer:
      'Confirmed core training areas are Fitness (around 200 exercises covering stamina, power, speed, mobility, flexibility, and elasticity), Tape Ball Batting (individual strengths/weaknesses assessment and approximately 20–25 practice methods per shot), Tape Ball Bowling (speed, accuracy, line, and length), and Fielding (short catches, fast catches, long/high catches, and ground fielding).',
    published: true,
  },
  {
    id: 'faq-matches',
    category: 'Matches & Events',
    question: 'What match activities and events does the academy organize?',
    answer:
      'Academy activities include tape-ball leagues, tournaments, single-wicket competitions, and team matches.',
    published: true,
  },
  {
    id: 'faq-admissions',
    category: 'Admissions',
    question: 'Who can join, what are the age limits, and what is the beginner policy?',
    answer: 'To be confirmed',
    published: true,
  },
  {
    id: 'faq-schedule',
    category: 'Schedule & Timings',
    question: 'What are the training days, batch timings, and session duration?',
    answer: 'To be confirmed',
    published: true,
  },
  {
    id: 'faq-fees',
    category: 'Fees & Payments',
    question: 'What are the admission fee, monthly packages, trial fee, and payment methods?',
    answer: 'To be confirmed',
    published: true,
  },
];

const DEFAULT_STATE: AcademyPersistedState = {
  contentCleanupVersion: CURRENT_CONTENT_CLEANUP_VERSION,
  siteSettings: DEFAULT_SITE_SETTINGS,
  coaches: [],
  programs: DEFAULT_PROGRAMS,
  batches: [],
  schedules: [],
  matches: [],
  achievements: [],
  gallery: DEFAULT_GALLERY,
  facilities: DEFAULT_FACILITIES,
  faqs: DEFAULT_FAQS,
  legalDocuments: DEFAULT_LEGAL_DOCUMENTS,
  testimonials: [],
  blogPosts: [],
  students: [],
  applications: [],
  feePackages: [],
  feeRecords: [],
  paymentHistory: [],
  websiteSections: DEFAULT_WEBSITE_SECTIONS,
};

function mergeLoadedState(raw: Partial<AcademyPersistedState> | null): AcademyPersistedState {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_STATE;
  }

  const prevCleanupVersion = raw.contentCleanupVersion ?? 0;
  const needsContentCleanup = prevCleanupVersion !== CURRENT_CONTENT_CLEANUP_VERSION;
  const needsLegacySectionUpgrade = prevCleanupVersion < 2;
  const needsDetailAndLegalUpgrade = prevCleanupVersion < 3;

  const rawPrograms =
    Array.isArray(raw.programs) && raw.programs.length > 0 ? raw.programs : DEFAULT_STATE.programs;
  const normalizedPrograms = rawPrograms.map((prog) => {
    const def = DEFAULT_PROGRAMS.find((d) => d.id === prog.id);
    if (needsContentCleanup && UNCONFIRMED_DEFAULT_PROGRAM_IDS.has(prog.id)) {
      return {
        ...prog,
        slug: prog.slug ?? def?.slug,
        description: needsDetailAndLegalUpgrade ? 'To be confirmed' : prog.description,
        focusLabel: needsDetailAndLegalUpgrade ? 'To be confirmed' : prog.focusLabel,
        introduction: needsDetailAndLegalUpgrade ? 'To be confirmed' : prog.introduction,
        skillsCovered: needsDetailAndLegalUpgrade ? [] : prog.skillsCovered,
        trainingApproach: needsDetailAndLegalUpgrade ? [] : prog.trainingApproach,
        scheduleAndFeeNote: needsDetailAndLegalUpgrade ? 'To be confirmed' : prog.scheduleAndFeeNote,
        published: false,
      };
    }
    if (def) {
      return {
        ...prog,
        slug: prog.slug ?? def.slug,
        focusLabel: prog.focusLabel ?? def.focusLabel,
        introduction: prog.introduction ?? def.introduction,
        skillsCovered:
          Array.isArray(prog.skillsCovered) && prog.skillsCovered.length > 0
            ? prog.skillsCovered
            : def.skillsCovered,
        trainingApproach:
          Array.isArray(prog.trainingApproach) && prog.trainingApproach.length > 0
            ? prog.trainingApproach
            : def.trainingApproach,
        scheduleAndFeeNote: prog.scheduleAndFeeNote ?? def.scheduleAndFeeNote,
      };
    }
    return prog;
  });

  const rawGallery = Array.isArray(raw.gallery) ? raw.gallery : DEFAULT_STATE.gallery;
  const normalizedGallery = needsContentCleanup
    ? rawGallery.map((item) =>
        SEEDED_DEFAULT_GALLERY_IDS.has(item.id) ? { ...item, published: false } : item,
      )
    : rawGallery;

  const LEGACY_SECTION_DEFAULTS: Record<string, { headline: string; bodyNotes: string }> = {
    achievements: {
      headline: 'Player Milestones & Academy Honors',
      bodyNotes: 'Controls public milestones on /achievements.',
    },
    facilities: {
      headline: 'Training Ground & Facilities',
      bodyNotes: 'Controls confirmed facility items displayed publicly on /facilities.',
    },
    blog: {
      headline: 'Academy Announcements & Updates',
      bodyNotes: 'Synced with published posts on /updates.',
    },
  };

  const mergedSections =
    Array.isArray(raw.websiteSections) && raw.websiteSections.length > 0
      ? [
          ...raw.websiteSections.map((sec) => {
            const def = DEFAULT_WEBSITE_SECTIONS.find((d) => d.id === sec.id);
            const legacy = LEGACY_SECTION_DEFAULTS[sec.id];
            if (needsLegacySectionUpgrade && def && legacy) {
              return {
                visible: true,
                published: true,
                ...sec,
                headline: sec.headline === legacy.headline ? def.headline : sec.headline,
                bodyNotes: sec.bodyNotes === legacy.bodyNotes ? def.bodyNotes : sec.bodyNotes,
                subheadline: def.subheadline,
              };
            }
            return {
              visible: true,
              published: true,
              ...sec,
            };
          }),
          ...DEFAULT_WEBSITE_SECTIONS.filter(
            (def) => !raw.websiteSections!.some((sec) => sec.id === def.id),
          ),
        ]
      : DEFAULT_STATE.websiteSections;

  const rawPageHeroBgObj =
    raw.siteSettings?.pageHeroBackgrounds && typeof raw.siteSettings.pageHeroBackgrounds === 'object'
      ? { ...raw.siteSettings.pageHeroBackgrounds }
      : {};
  const legacyHomeHero = rawPageHeroBgObj.home;
  delete rawPageHeroBgObj.home;

  const mergedPageHeroBg: Record<string, ManagedMediaValue> = {
    ...DEFAULT_SITE_SETTINGS.pageHeroBackgrounds,
    ...rawPageHeroBgObj,
  };

  if (needsDetailAndLegalUpgrade) {
    if (mergedPageHeroBg.achievements?.src === heroImg) {
      mergedPageHeroBg.achievements = DEFAULT_SITE_SETTINGS.pageHeroBackgrounds.achievements;
    }
    if (mergedPageHeroBg.legal?.src === lanesImg) {
      mergedPageHeroBg.legal = DEFAULT_SITE_SETTINGS.pageHeroBackgrounds.legal;
    }
  }

  const rawLegalDocs = Array.isArray(raw.legalDocuments) ? raw.legalDocuments : [];
  const mergedLegalDocuments: AdminLegalDocument[] = DEFAULT_LEGAL_DOCUMENTS.map((def) => {
    const saved = rawLegalDocs.find((item) => item.slug === def.slug);
    return saved ? { ...def, ...saved } : def;
  });

  return {
    contentCleanupVersion: CURRENT_CONTENT_CLEANUP_VERSION,
    siteSettings: {
      ...DEFAULT_SITE_SETTINGS,
      ...(raw.siteSettings ?? {}),
      socials: {
        ...DEFAULT_SITE_SETTINGS.socials,
        ...(raw.siteSettings?.socials ?? {}),
      },
      admissionsDetails: {
        ...DEFAULT_SITE_SETTINGS.admissionsDetails,
        ...(raw.siteSettings?.admissionsDetails ?? {}),
      },
      scheduleDetails: {
        ...DEFAULT_SITE_SETTINGS.scheduleDetails,
        ...(raw.siteSettings?.scheduleDetails ?? {}),
      },
      achievementsDetails: {
        ...DEFAULT_SITE_SETTINGS.achievementsDetails,
        ...(raw.siteSettings?.achievementsDetails ?? {}),
      },
      facilitiesDetails: {
        ...DEFAULT_SITE_SETTINGS.facilitiesDetails,
        ...(raw.siteSettings?.facilitiesDetails ?? {}),
      },
      feesDetails: {
        ...DEFAULT_SITE_SETTINGS.feesDetails,
        ...(raw.siteSettings?.feesDetails ?? {}),
      },
      programsDetails: {
        ...DEFAULT_SITE_SETTINGS.programsDetails,
        ...(raw.siteSettings?.programsDetails ?? {}),
      },
      logo: raw.siteSettings?.logo ?? DEFAULT_SITE_SETTINGS.logo,
      heroMedia:
        raw.siteSettings?.heroMedia !== undefined
          ? raw.siteSettings.heroMedia
          : legacyHomeHero !== undefined
            ? legacyHomeHero
            : DEFAULT_SITE_SETTINGS.heroMedia,
      aboutMedia: raw.siteSettings?.aboutMedia ?? DEFAULT_SITE_SETTINGS.aboutMedia,
      ownerMedia: raw.siteSettings?.ownerMedia ?? DEFAULT_SITE_SETTINGS.ownerMedia,
      pageHeroBackgrounds: mergedPageHeroBg,
      aboutValues: Array.isArray(raw.siteSettings?.aboutValues)
        ? raw.siteSettings.aboutValues
        : DEFAULT_SITE_SETTINGS.aboutValues,
      maintenance: {
        ...DEFAULT_SITE_SETTINGS.maintenance,
        ...(raw.siteSettings?.maintenance ?? {}),
        backgroundMedia: raw.siteSettings?.maintenance?.backgroundMedia?.src
          ? raw.siteSettings.maintenance.backgroundMedia
          : DEFAULT_SITE_SETTINGS.maintenance.backgroundMedia,
      },
    },
    coaches: Array.isArray(raw.coaches) ? raw.coaches : DEFAULT_STATE.coaches,
    programs: normalizedPrograms,
    batches: Array.isArray(raw.batches)
      ? raw.batches.map((b) => ({
          ...b,
          isDatabaseBacked: isSupabaseConfigured ? b.isDatabaseBacked === true : false,
        }))
      : DEFAULT_STATE.batches,
    schedules: Array.isArray(raw.schedules) ? raw.schedules : DEFAULT_STATE.schedules,
    matches: Array.isArray(raw.matches) ? raw.matches : DEFAULT_STATE.matches,
    achievements: Array.isArray(raw.achievements) ? raw.achievements : DEFAULT_STATE.achievements,
    gallery: normalizedGallery,
    facilities:
      Array.isArray(raw.facilities) && raw.facilities.length > 0
        ? raw.facilities
        : DEFAULT_STATE.facilities,
    faqs: Array.isArray(raw.faqs) ? raw.faqs : DEFAULT_STATE.faqs,
    legalDocuments: mergedLegalDocuments,
    testimonials: Array.isArray(raw.testimonials) ? raw.testimonials : DEFAULT_STATE.testimonials,
    blogPosts: Array.isArray(raw.blogPosts) ? raw.blogPosts : DEFAULT_STATE.blogPosts,
    students: Array.isArray(raw.students) ? raw.students : DEFAULT_STATE.students,
    applications: Array.isArray(raw.applications) ? raw.applications : DEFAULT_STATE.applications,
    feePackages: Array.isArray(raw.feePackages) ? raw.feePackages : DEFAULT_STATE.feePackages,
    feeRecords: Array.isArray(raw.feeRecords) ? raw.feeRecords : DEFAULT_STATE.feeRecords,
    paymentHistory: Array.isArray(raw.paymentHistory) ? raw.paymentHistory : DEFAULT_STATE.paymentHistory,
    websiteSections: mergedSections,
  };
}

function loadInitialState(): AcademyPersistedState {
  if (typeof window === 'undefined') {
    return DEFAULT_STATE;
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULT_STATE;
    return mergeLoadedState(JSON.parse(saved) as Partial<AcademyPersistedState>);
  } catch {
    return DEFAULT_STATE;
  }
}

export interface AcademyStateContextValue {
  state: AcademyPersistedState;
  isBackendConnected: boolean;
  isSyncing: boolean;
  dbError: string | null;
  storageError: string | null;
  lastSyncedAt: string | null;
  clearDbError: () => void;
  syncCoreRecords: () => Promise<RepositoryActionResult>;
  submitAdmission: (
    input: RegistrationSubmitInput,
  ) => Promise<RepositoryActionResult<{ application: AdminApplication }>>;
  lookupApplication: (
    referenceCode: string,
    contactDigits: string,
  ) => Promise<RepositoryActionResult<AdminApplication | null>>;
  saveStudent: (
    input: Omit<AdminStudent, 'id' | 'joinedLabel'>,
    existingId?: string,
  ) => Promise<RepositoryActionResult<AdminStudent>>;
  removeStudent: (id: string) => Promise<RepositoryActionResult>;
  saveBatch: (
    input: Omit<AdminBatch, 'id' | 'isDatabaseBacked'>,
    existingId?: string,
  ) => Promise<RepositoryActionResult<AdminBatch>>;
  removeBatch: (id: string) => Promise<RepositoryActionResult>;
  saveMatch: (
    input: Omit<AdminMatch, 'id'>,
    existingId?: string,
  ) => Promise<RepositoryActionResult<AdminMatch>>;
  removeMatch: (id: string) => Promise<RepositoryActionResult>;
  reviewAdmission: (
    id: string,
    status: AdmissionDecisionStatus,
    reviewerNotes: string,
  ) => Promise<RepositoryActionResult<AdminApplication>>;
  convertAdmissionToStudent: (
    app: AdminApplication,
    batch?: AdminBatch | null,
  ) => Promise<RepositoryActionResult<AdminStudent>>;
  updateSiteSettings: (updater: (prev: AcademySiteSettings) => AcademySiteSettings) => void;
  setCoaches: (updater: AdminCoach[] | ((prev: AdminCoach[]) => AdminCoach[])) => void;
  setPrograms: (updater: AdminProgram[] | ((prev: AdminProgram[]) => AdminProgram[])) => void;
  setBatches: (updater: AdminBatch[] | ((prev: AdminBatch[]) => AdminBatch[])) => void;
  setSchedules: (
    updater: AdminScheduleItem[] | ((prev: AdminScheduleItem[]) => AdminScheduleItem[]),
  ) => void;
  setMatches: (updater: AdminMatch[] | ((prev: AdminMatch[]) => AdminMatch[])) => void;
  setAchievements: (
    updater: AdminAchievement[] | ((prev: AdminAchievement[]) => AdminAchievement[]),
  ) => void;
  setGallery: (updater: AdminMediaItem[] | ((prev: AdminMediaItem[]) => AdminMediaItem[])) => void;
  setFacilities: (
    updater: AdminFacilityItem[] | ((prev: AdminFacilityItem[]) => AdminFacilityItem[]),
  ) => void;
  setFaqs: (updater: AdminFaqItem[] | ((prev: AdminFaqItem[]) => AdminFaqItem[])) => void;
  setLegalDocuments: (
    updater: AdminLegalDocument[] | ((prev: AdminLegalDocument[]) => AdminLegalDocument[]),
  ) => void;
  setTestimonials: (
    updater: AdminTestimonial[] | ((prev: AdminTestimonial[]) => AdminTestimonial[]),
  ) => void;
  setBlogPosts: (updater: AdminBlogPost[] | ((prev: AdminBlogPost[]) => AdminBlogPost[])) => void;
  setStudents: (updater: AdminStudent[] | ((prev: AdminStudent[]) => AdminStudent[])) => void;
  setApplications: (
    updater: AdminApplication[] | ((prev: AdminApplication[]) => AdminApplication[]),
  ) => void;
  setFeePackages: (
    updater: AdminFeePackage[] | ((prev: AdminFeePackage[]) => AdminFeePackage[]),
  ) => void;
  setFeeRecords: (
    updater: AdminFeeRecord[] | ((prev: AdminFeeRecord[]) => AdminFeeRecord[]),
  ) => void;
  setPaymentHistory: (
    updater:
      | AdminPaymentHistoryItem[]
      | ((prev: AdminPaymentHistoryItem[]) => AdminPaymentHistoryItem[]),
  ) => void;
  setWebsiteSections: (
    updater:
      | AdminWebsiteContentSection[]
      | ((prev: AdminWebsiteContentSection[]) => AdminWebsiteContentSection[]),
  ) => void;
  getSafeWhatsAppHref: () => string | null;
}

const AcademyStateContext = createContext<AcademyStateContextValue | null>(null);

function extractCmsSnapshot(full: AcademyPersistedState): Record<string, unknown> {
  return {
    contentCleanupVersion: full.contentCleanupVersion,
    siteSettings: full.siteSettings,
    coaches: full.coaches,
    programs: full.programs,
    batches: full.batches,
    schedules: full.schedules,
    matches: full.matches,
    achievements: full.achievements,
    gallery: full.gallery,
    facilities: full.facilities,
    faqs: full.faqs,
    legalDocuments: full.legalDocuments,
    testimonials: full.testimonials,
    blogPosts: full.blogPosts,
    feePackages: full.feePackages,
    feeRecords: full.feeRecords,
    paymentHistory: full.paymentHistory,
    websiteSections: full.websiteSections,
  };
}

export function AcademyStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AcademyPersistedState>(loadInitialState);
  const [isSyncing, setIsSyncing] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const cmsSaveTimerRef = useRef<number | null>(null);
  const matchesTableAvailableRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (storageError) setStorageError(null);
    } catch {
      setStorageError(
        'Browser local storage quota exceeded. Remove or downsize large uploaded preview images, or configure Supabase Storage.',
      );
    }
  }, [state, storageError]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void fetchSupabaseCmsSnapshot().then((res) => {
      if (!active || !res.ok || !res.data) return;
      setState((prev) =>
        mergeLoadedState({
          ...(res.data as Partial<AcademyPersistedState>),
          students: prev.students,
          applications: prev.applications,
        }),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cmsSaveTimerRef.current !== null) {
        window.clearTimeout(cmsSaveTimerRef.current);
      }
    };
  }, []);

  const scheduleCmsPersist = useCallback((nextState: AcademyPersistedState) => {
    if (!isSupabaseConfigured || !rawSupabase) return;
    if (cmsSaveTimerRef.current !== null) {
      window.clearTimeout(cmsSaveTimerRef.current);
    }
    cmsSaveTimerRef.current = window.setTimeout(async () => {
      if (!rawSupabase) return;
      const {
        data: { session },
      } = await rawSupabase.auth.getSession();
      if (!session?.user) return;
      const res = await saveSupabaseCmsSnapshot(extractCmsSnapshot(nextState));
      if (!res.ok) {
        const msg = res.schemaMissingHint
          ? `${res.error} — Create the public.site_settings table (see PROPOSED_SCHEMA_EXTENSIONS.sql) to persist settings & website changes in Supabase.`
          : (res.error ?? 'Failed to persist site settings to Supabase.');
        setDbError(msg);
      }
    }, 350);
  }, []);

  function updateSlice<K extends keyof AcademyPersistedState>(
    key: K,
    updater:
      | AcademyPersistedState[K]
      | ((prev: AcademyPersistedState[K]) => AcademyPersistedState[K]),
  ) {
    setState((prev) => {
      const next: AcademyPersistedState = {
        ...prev,
        [key]: typeof updater === 'function' ? updater(prev[key]) : updater,
      };
      if (key !== 'students' && key !== 'applications') {
        scheduleCmsPersist(next);
      }
      return next;
    });
  }

  const syncCoreRecords = useCallback(async (): Promise<RepositoryActionResult> => {
    if (!isSupabaseConfigured) {
      return { ok: true };
    }
    setIsSyncing(true);
    setDbError(null);
    try {
      const [res, cmsRes] = await Promise.all([
        fetchCoreSupabaseData(),
        fetchSupabaseCmsSnapshot(),
      ]);

      const errorMessages: string[] = [];
      let schemaHint = false;

      if (!res.ok || !res.data) {
        errorMessages.push(res.error ?? 'Failed to load students/admissions from Supabase.');
        if (res.schemaMissingHint) schemaHint = true;
      }

      if (!cmsRes.ok) {
        if (cmsRes.schemaMissingHint) {
          schemaHint = true;
          errorMessages.push(
            `${cmsRes.error} (Run Section 4 of PROPOSED_SCHEMA_EXTENSIONS.sql to persist site settings & CMS content in Supabase.)`,
          );
        } else if (cmsRes.error) {
          errorMessages.push(cmsRes.error);
        }
      }

      if (res.ok && res.data) {
        const coreData = res.data;
        matchesTableAvailableRef.current = coreData.matchesTableAvailable;

        setState((prev) => {
          const mergedCms =
            cmsRes.ok && cmsRes.data
              ? mergeLoadedState({
                  ...(cmsRes.data as Partial<AcademyPersistedState>),
                  students: coreData.students,
                  applications: coreData.applications,
                })
              : {
                  ...prev,
                  students: coreData.students,
                  applications: coreData.applications,
                };

          let resolvedBatches = mergedCms.batches;
          if (coreData.batchesTableAvailable && coreData.batches) {
            const dbIds = new Set(coreData.batches.map((b) => b.id));
            const unsavedLegacyBatches = mergedCms.batches
              .filter((b) => !dbIds.has(b.id) && !isValidUuid(b.id))
              .map((b) => ({ ...b, isDatabaseBacked: false }));
            resolvedBatches = [...coreData.batches, ...unsavedLegacyBatches];
          } else if (isSupabaseConfigured) {
            resolvedBatches = mergedCms.batches.map((b) => ({
              ...b,
              isDatabaseBacked: false,
            }));
          }

          let resolvedMatches = mergedCms.matches;
          if (coreData.matchesTableAvailable && coreData.matches) {
            const cmsById = new Map(mergedCms.matches.map((m) => [m.id, m]));
            const dbMatches = coreData.matches.map((dbMatch) => {
              const cmsMatch = cmsById.get(dbMatch.id);
              return {
                ...dbMatch,
                imagePath: dbMatch.imagePath || cmsMatch?.imagePath,
                imageTransform: dbMatch.imagePath
                  ? dbMatch.imageTransform
                  : cmsMatch?.imageTransform,
                published:
                  typeof cmsMatch?.published === 'boolean' ? cmsMatch.published : dbMatch.published,
              };
            });
            const dbMatchIds = new Set(dbMatches.map((m) => m.id));
            const cmsOnlyMatches = mergedCms.matches.filter(
              (m) => !dbMatchIds.has(m.id) && !isValidUuid(m.id),
            );
            resolvedMatches = [...dbMatches, ...cmsOnlyMatches];
          }

          return {
            ...mergedCms,
            batches: resolvedBatches,
            matches: resolvedMatches,
          };
        });
      } else if (cmsRes.ok && cmsRes.data) {
        setState((prev) =>
          mergeLoadedState({
            ...(cmsRes.data as Partial<AcademyPersistedState>),
            students: prev.students,
            applications: prev.applications,
          }),
        );
      }

      if (errorMessages.length > 0) {
        const joined = errorMessages.join(' | ');
        setDbError(joined);
        return { ok: false, error: joined, schemaMissingHint: schemaHint };
      }

      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      return { ok: true };
    } finally {
      setIsSyncing(false);
    }
  }, []);

  async function submitAdmission(
    input: RegistrationSubmitInput,
  ): Promise<RepositoryActionResult<{ application: AdminApplication }>> {
    if (isSupabaseConfigured) {
      const res = await insertSupabaseAdmission(input);
      if (!res.ok || !res.data) {
        setDbError(res.error ?? 'Admission submission failed.');
        return res;
      }
      setState((prev) => ({
        ...prev,
        applications: [res.data!.application, ...prev.applications],
      }));
      return res;
    }

    const localRef = `LOCAL-APP-${Math.floor(100000 + Math.random() * 900000)}`;
    const localApp: AdminApplication = {
      id: `app-${Date.now()}`,
      referencePlaceholder: localRef,
      applicantName: input.studentName,
      age: input.age,
      isMinor: input.isMinor,
      guardianName: input.guardianName,
      contactPlaceholder: input.whatsappNumber || input.guardianPhone,
      requestedProgram: input.requestedProgram,
      experienceLevel: input.previousExperience,
      submittedLabel: new Date().toLocaleDateString('en-PK', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      status: 'Pending',
      reviewerNotes: input.additionalMessage
        ? `Applicant note: ${input.additionalMessage} (Window: ${input.preferredBatch})`
        : `Preferred window: ${input.preferredBatch} · City/Area: ${input.cityArea}`,
      convertedToStudent: false,
    };
    setState((prev) => ({ ...prev, applications: [localApp, ...prev.applications] }));
    return { ok: true, data: { application: localApp } };
  }

  async function lookupApplication(
    referenceCode: string,
    contactDigits: string,
  ): Promise<RepositoryActionResult<AdminApplication | null>> {
    if (isSupabaseConfigured) {
      return lookupSupabaseApplicationStatus(referenceCode, contactDigits);
    }

    const targetRef = referenceCode.trim().toLowerCase();
    const found = state.applications.find((app) => {
      const refMatch = app.referencePlaceholder.trim().toLowerCase() === targetRef;
      if (!refMatch) return false;
      if (!contactDigits) return true;
      const storedDigits = app.contactPlaceholder.replace(/\D/g, '');
      return !storedDigits || storedDigits.endsWith(contactDigits.slice(-7));
    });
    return { ok: true, data: found ?? null };
  }

  async function saveStudent(
    input: Omit<AdminStudent, 'id' | 'joinedLabel'>,
    existingId?: string,
  ): Promise<RepositoryActionResult<AdminStudent>> {
    if (isSupabaseConfigured) {
      setDbError(null);
      const selectedBatch = input.batchId
        ? state.batches.find((b) => b.id === input.batchId)
        : undefined;
      const res = await upsertSupabaseStudent(input, existingId, {
        batchIsDatabaseBacked: selectedBatch ? selectedBatch.isDatabaseBacked : undefined,
      });
      if (!res.ok || !res.data) {
        setDbError(res.error ?? 'Failed to save student.');
        return res;
      }
      const saved = res.data;
      setState((prev) => ({
        ...prev,
        students: existingId
          ? prev.students.map((s) => (s.id === existingId ? saved : s))
          : [saved, ...prev.students],
      }));
      return res;
    }

    if (existingId) {
      let updatedRecord: AdminStudent | undefined;
      setState((prev) => ({
        ...prev,
        students: prev.students.map((item) => {
          if (item.id === existingId) {
            updatedRecord = { ...item, ...input };
            return updatedRecord;
          }
          return item;
        }),
      }));
      return { ok: true, data: updatedRecord };
    }

    const localStudent: AdminStudent = {
      id: `stu-${Date.now()}`,
      joinedLabel: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      ...input,
    };
    setState((prev) => ({ ...prev, students: [localStudent, ...prev.students] }));
    return { ok: true, data: localStudent };
  }

  async function removeStudent(id: string): Promise<RepositoryActionResult> {
    if (isSupabaseConfigured) {
      const res = await deleteSupabaseStudent(id);
      if (!res.ok) {
        setDbError(res.error ?? 'Failed to remove student.');
        return res;
      }
    }
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== id),
    }));
    return { ok: true };
  }

  async function saveBatch(
    input: Omit<AdminBatch, 'id' | 'isDatabaseBacked'>,
    existingId?: string,
  ): Promise<RepositoryActionResult<AdminBatch>> {
    if (isSupabaseConfigured) {
      setDbError(null);
      const existingBatch = existingId
        ? state.batches.find((b) => b.id === existingId)
        : undefined;
      const res = await upsertSupabaseBatch(input, existingId, {
        isDatabaseBacked: existingBatch?.isDatabaseBacked,
      });
      if (!res.ok || !res.data) {
        setDbError(res.error ?? 'Failed to save batch.');
        return res;
      }
      const saved = res.data;
      setState((prev) => {
        const nextBatches = existingId
          ? prev.batches.map((b) => (b.id === existingId ? saved : b))
          : [saved, ...prev.batches];
        const nextStudents =
          existingId && existingBatch
            ? prev.students.map((s) =>
                s.batchId === existingId ||
                (existingBatch.name !== saved.name && s.batchId === saved.id)
                  ? { ...s, batchId: saved.id, batchName: saved.name }
                  : s,
              )
            : prev.students;
        const nextState: AcademyPersistedState = {
          ...prev,
          batches: nextBatches,
          students: nextStudents,
        };
        scheduleCmsPersist(nextState);
        return nextState;
      });
      return res;
    }

    const localId = existingId || `batch-${Date.now()}`;
    const localBatch: AdminBatch = {
      id: localId,
      ...input,
      isDatabaseBacked: false,
    };
    setState((prev) => {
      const nextBatches = existingId
        ? prev.batches.map((b) => (b.id === existingId ? localBatch : b))
        : [localBatch, ...prev.batches];
      const nextStudents = existingId
        ? prev.students.map((s) =>
            s.batchId === existingId ? { ...s, batchName: localBatch.name } : s,
          )
        : prev.students;
      return {
        ...prev,
        batches: nextBatches,
        students: nextStudents,
      };
    });
    return { ok: true, data: localBatch };
  }

  async function removeBatch(id: string): Promise<RepositoryActionResult> {
    if (isSupabaseConfigured) {
      setDbError(null);
      const res = await deleteSupabaseBatch(id);
      if (!res.ok) {
        setDbError(res.error ?? 'Failed to remove batch.');
        return res;
      }
    }
    setState((prev) => {
      const nextState: AcademyPersistedState = {
        ...prev,
        batches: prev.batches.filter((b) => b.id !== id),
        students: prev.students.map((s) =>
          s.batchId === id ? { ...s, batchId: '', batchName: 'Unassigned' } : s,
        ),
      };
      scheduleCmsPersist(nextState);
      return nextState;
    });
    return { ok: true };
  }

  async function saveMatch(
    input: Omit<AdminMatch, 'id'>,
    existingId?: string,
  ): Promise<RepositoryActionResult<AdminMatch>> {
    if (isSupabaseConfigured && matchesTableAvailableRef.current) {
      setDbError(null);
      const res = await upsertSupabaseMatch(input, existingId);
      if (res.ok && res.data) {
        const saved = res.data;
        setState((prev) => {
          const nextState: AcademyPersistedState = {
            ...prev,
            matches: existingId
              ? prev.matches.map((m) => (m.id === existingId ? saved : m))
              : [saved, ...prev.matches],
          };
          scheduleCmsPersist(nextState);
          return nextState;
        });
        return res;
      }
      if (!res.schemaMissingHint) {
        setDbError(res.error ?? 'Failed to save match.');
        return res;
      }
    }

    const matchRecord: AdminMatch = {
      id: existingId || `match-${Date.now()}`,
      ...input,
    };
    setState((prev) => {
      const nextState: AcademyPersistedState = {
        ...prev,
        matches: existingId
          ? prev.matches.map((m) => (m.id === existingId ? matchRecord : m))
          : [matchRecord, ...prev.matches],
      };
      scheduleCmsPersist(nextState);
      return nextState;
    });
    return { ok: true, data: matchRecord };
  }

  async function removeMatch(id: string): Promise<RepositoryActionResult> {
    if (isSupabaseConfigured && matchesTableAvailableRef.current) {
      setDbError(null);
      const res = await deleteSupabaseMatch(id);
      if (!res.ok && !res.schemaMissingHint) {
        setDbError(res.error ?? 'Failed to remove match.');
        return res;
      }
    }
    setState((prev) => {
      const nextState: AcademyPersistedState = {
        ...prev,
        matches: prev.matches.filter((m) => m.id !== id),
      };
      scheduleCmsPersist(nextState);
      return nextState;
    });
    return { ok: true };
  }

  async function reviewAdmission(
    id: string,
    status: AdmissionDecisionStatus,
    reviewerNotes: string,
  ): Promise<RepositoryActionResult<AdminApplication>> {
    if (isSupabaseConfigured) {
      const res = await updateSupabaseAdmission(id, { status, reviewerNotes });
      if (!res.ok || !res.data) {
        setDbError(res.error ?? 'Failed to update admission status.');
        return res;
      }
      setState((prev) => ({
        ...prev,
        applications: prev.applications.map((a) => (a.id === id ? res.data! : a)),
      }));
      return res;
    }

    let updated: AdminApplication | undefined;
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((a) => {
        if (a.id === id) {
          updated = { ...a, status, reviewerNotes };
          return updated;
        }
        return a;
      }),
    }));
    return { ok: true, data: updated };
  }

  async function convertAdmissionToStudent(
    app: AdminApplication,
    batch?: AdminBatch | null,
  ): Promise<RepositoryActionResult<AdminStudent>> {
    const nextCode = `SK-${String(state.students.length + 1).padStart(4, '0')}`;
    const studentPayload: Omit<AdminStudent, 'id' | 'joinedLabel'> = {
      studentCode: nextCode,
      fullName: app.applicantName,
      ageGroup: app.isMinor ? `Age ${app.age} (Minor)` : `Age ${app.age}`,
      contactPlaceholder: app.contactPlaceholder,
      guardianName: app.guardianName,
      program: app.requestedProgram,
      batchId: batch?.id ?? '',
      batchName: batch?.name ?? 'Unassigned',
      status: 'Active',
      attendanceRate: 100,
      notes:
        app.reviewerNotes ||
        (app.referencePlaceholder
          ? `Converted from application ${app.referencePlaceholder}.`
          : 'Converted from admission application.'),
    };

    const studentRes = await saveStudent(studentPayload);
    if (!studentRes.ok || !studentRes.data) {
      return studentRes;
    }

    if (isSupabaseConfigured) {
      const admRes = await updateSupabaseAdmission(app.id, { convertedToStudent: true });
      if (admRes.ok && admRes.data) {
        setState((prev) => ({
          ...prev,
          applications: prev.applications.map((a) => (a.id === app.id ? admRes.data! : a)),
        }));
      }
    } else {
      setState((prev) => ({
        ...prev,
        applications: prev.applications.map((a) =>
          a.id === app.id ? { ...a, convertedToStudent: true } : a,
        ),
      }));
    }

    return studentRes;
  }

  function getSafeWhatsAppHref(): string | null {
    const raw = state.siteSettings.whatsappUrlOrNumber.trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) {
      return sanitizeExternalUrl(raw);
    }
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      return `https://wa.me/${digits}`;
    }
    return null;
  }

  return (
    <AcademyStateContext.Provider
      value={{
        state,
        isBackendConnected: isSupabaseConfigured,
        isSyncing,
        dbError,
        storageError,
        lastSyncedAt,
        clearDbError: () => setDbError(null),
        syncCoreRecords,
        submitAdmission,
        lookupApplication,
        saveStudent,
        removeStudent,
        saveBatch,
        removeBatch,
        saveMatch,
        removeMatch,
        reviewAdmission,
        convertAdmissionToStudent,
        updateSiteSettings: (updater) =>
          setState((prev) => {
            const nextSettings = updater(prev.siteSettings);
            const cleanedSettings =
              nextSettings.pageHeroBackgrounds && 'home' in nextSettings.pageHeroBackgrounds
                ? (() => {
                    const { home: _discarded, ...restHeroes } = nextSettings.pageHeroBackgrounds;
                    return {
                      ...nextSettings,
                      pageHeroBackgrounds: restHeroes,
                    };
                  })()
                : nextSettings;

            const nextState: AcademyPersistedState = {
              ...prev,
              siteSettings: cleanedSettings,
            };
            scheduleCmsPersist(nextState);
            return nextState;
          }),
        setCoaches: (u) => updateSlice('coaches', u),
        setPrograms: (u) => updateSlice('programs', u),
        setBatches: (u) => updateSlice('batches', u),
        setSchedules: (u) => updateSlice('schedules', u),
        setMatches: (u) => updateSlice('matches', u),
        setAchievements: (u) => updateSlice('achievements', u),
        setGallery: (u) => updateSlice('gallery', u),
        setFacilities: (u) => updateSlice('facilities', u),
        setFaqs: (u) => updateSlice('faqs', u),
        setLegalDocuments: (u) => updateSlice('legalDocuments', u),
        setTestimonials: (u) => updateSlice('testimonials', u),
        setBlogPosts: (u) => updateSlice('blogPosts', u),
        setStudents: (u) => updateSlice('students', u),
        setApplications: (u) => updateSlice('applications', u),
        setFeePackages: (u) => updateSlice('feePackages', u),
        setFeeRecords: (u) => updateSlice('feeRecords', u),
        setPaymentHistory: (u) => updateSlice('paymentHistory', u),
        setWebsiteSections: (u) => updateSlice('websiteSections', u),
        getSafeWhatsAppHref,
      }}
    >
      {children}
    </AcademyStateContext.Provider>
  );
}

export function useAcademyState(): AcademyStateContextValue {
  const ctx = useContext(AcademyStateContext);
  if (!ctx) {
    throw new Error('useAcademyState must be used inside AcademyStateProvider');
  }
  return ctx;
}
