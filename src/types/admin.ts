import type { ImageTransformConfig } from './media';

export type StudentStatus = 'Active' | 'Inactive' | 'On Hold';
export type CoachStatus = 'Active' | 'Part-Time' | 'On Leave';
export type BatchStatus = 'Open' | 'Full' | 'Upcoming' | 'Archived';
export type AdmissionDecisionStatus = 'Pending' | 'Approved' | 'Rejected';
export type FeePackageStatus = 'Active' | 'Draft';
export type FeePaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type AttendanceMark = 'Present' | 'Absent' | 'Late';
export type MatchRecordStatus = 'Upcoming' | 'Completed' | 'Postponed';
export type ApprovalStatus = 'Approved' | 'Pending Review' | 'Archived';
export type BlogPostStatus = 'Draft' | 'Published';

export interface AdminStudent {
  id: string;
  studentCode: string;
  fullName: string;
  ageGroup: string;
  contactPlaceholder: string;
  guardianName: string;
  program: string;
  batchId: string;
  batchName: string;
  status: StudentStatus;
  joinedLabel: string;
  attendanceRate: number;
  notes: string;
}

export interface AdminCoach {
  id: string;
  slug?: string;
  fullName: string;
  roleTitle: string;
  specialties: string[];
  assignedPrograms: string[];
  status: CoachStatus;
  experienceLabel: string;
  avatarLabel: string;
  bio: string;
  imageSrc?: string | null;
  imageTransform?: ImageTransformConfig;
  published?: boolean;
}

export interface AdminProgram {
  id: string;
  slug?: string;
  code: string;
  title: string;
  category: 'Skill Track' | 'Level Track' | 'Individual Coaching';
  description: string;
  focusLabel?: string;
  introduction?: string;
  skillsCovered?: string[];
  trainingApproach?: string[];
  scheduleAndFeeNote?: string;
  imagePath: string;
  imageTransform?: ImageTransformConfig;
  published: boolean;
  enrolledDemoCount: number;
}

export type LegalDocumentSlug =
  | 'privacy-policy'
  | 'terms'
  | 'admission-policy'
  | 'refund-policy'
  | 'child-safety'
  | 'photography-consent';

export interface AdminLegalDocument {
  slug: LegalDocumentSlug;
  routePath: string;
  title: string;
  shortLabel: string;
  summary: string;
  content: string;
  published: boolean;
}

export interface AdminBatch {
  id: string;
  name: string;
  programId?: string;
  programTitle: string;
  coachId: string;
  coachName: string;
  capacity: number;
  assignedStudentIds: string[];
  startTime?: string;
  endTime?: string;
  timingPlaceholder: string;
  status: BatchStatus;
  isActive?: boolean;
  isDatabaseBacked?: boolean;
}

export interface AdminScheduleItem {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  timePlaceholder: string;
  batchId: string;
  batchName: string;
  coachName: string;
  programTitle: string;
  groundZone: string;
}

export interface AdminApplication {
  id: string;
  referencePlaceholder: string;
  cnicMasked?: string;
  applicantName: string;
  age: number;
  isMinor: boolean;
  guardianName: string;
  contactPlaceholder: string;
  requestedProgram: string;
  experienceLevel: string;
  submittedLabel: string;
  status: AdmissionDecisionStatus;
  reviewerNotes: string;
}

export interface AdminFeePackage {
  id: string;
  name: string;
  programScope: string;
  billingCycle: string;
  amountPlaceholder: string;
  status: FeePackageStatus | null;
  createdLabel?: string;
}

export interface AdminFeeRecord {
  id: string;
  invoiceCode: string;
  studentName: string;
  program: string;
  packageName: string;
  amountPlaceholder: string;
  dueDateLabel: string;
  status: FeePaymentStatus | null;
  lastPaymentNote: string;
  createdLabel?: string;
}

export interface AdminPaymentHistoryItem {
  id: string;
  invoiceCode: string;
  studentName: string;
  amountPlaceholder: string;
  methodPlaceholder: string;
  recordedLabel: string;
  notes: string;
}

export interface AdminAttendanceEntry {
  studentId: string;
  studentName: string;
  studentCode: string;
  mark: AttendanceMark;
}

export interface AdminMatch {
  id: string;
  title: string;
  matchType: 'Practice Match' | 'Inter-Batch Challenge' | 'Night Tape Ball Event';
  academyTeam: string;
  opponentTeam: string;
  datePlaceholder: string;
  locationPlaceholder: string;
  status: MatchRecordStatus;
  academyScore: string;
  opponentScore: string;
  resultSummary: string;
  imagePath?: string;
  imageTransform?: ImageTransformConfig;
  published?: boolean;
}

export interface AdminAchievement {
  id: string;
  title: string;
  playerName: string;
  category: string;
  datePlaceholder: string;
  description: string;
  imagePath: string;
  imageTransform?: ImageTransformConfig;
  published: boolean;
}

export interface AdminMediaItem {
  id: string;
  mediaType: 'image' | 'video';
  title: string;
  category: 'Training Drills' | 'Match Highlights' | 'Bowling Clinic' | 'Campus & Ground';
  caption: string;
  assetPath: string;
  videoUrl?: string;
  assets?: GalleryMediaAsset[];
  imageTransform?: ImageTransformConfig;
  published: boolean;
  uploadedLabel: string;
}

export interface GalleryMediaAsset {
  id: string;
  mediaType: 'image' | 'video';
  url: string;
  fileName?: string;
}

export interface AdminFacilityItem {
  id: string;
  title: string;
  category: 'Ground & Nets' | 'Training Equipment' | 'Fitness & Conditioning' | 'Player Amenities';
  description: string;
  imagePath?: string;
  imageTransform?: ImageTransformConfig;
  published: boolean;
}

export interface AdminTestimonial {
  id: string;
  authorName: string;
  authorRole: string;
  content: string;
  approvalStatus: ApprovalStatus;
  published: boolean;
}

export type ReviewModerationStatus = 'pending' | 'approved' | 'rejected';

export interface PublicApprovedReview {
  id: string;
  reviewerName: string;
  rating: number;
  reviewText: string;
  createdAt: string;
}

export interface AdminModeratedReview {
  id: string;
  reviewerName: string;
  rating: number;
  reviewText: string;
  status: ReviewModerationStatus;
  createdAt: string;
  moderatedAt: string | null;
  moderatedBy: string | null;
}

export interface AdminBlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  tags: string[];
  featuredImage: string;
  imageTransform?: ImageTransformConfig;
  bodyText: string;
  status: BlogPostStatus;
  seoTitle: string;
  seoDescription: string;
  updatedLabel: string;
}

export interface AdminFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  published: boolean;
}

export interface AdminWebsiteContentSection {
  id: string;
  label: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  bodyNotes: string;
  lastUpdatedLabel: string;
  visible?: boolean;
  published?: boolean;
}

export interface AdminNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
  route: string;
}

export interface AdminAttendanceLog {
  id: string;
  date: string;
  batchId: string;
  batchName: string;
  summary: string;
}

