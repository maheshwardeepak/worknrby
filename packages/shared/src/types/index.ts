// ============================================
// Worknrby Shared Types
// ============================================

import type {
  AccountType,
  UserStatus,
  JobStatus,
  PausedReason,
  ClosedReason,
  ExperienceRequired,
  GenderPreference,
  ApplicationStatus,
  ContactMethod,
  EmployerAction,
  SalaryMatch,
  CreditTransactionType,
  PaymentStatus,
  ReportType,
  ReporterType,
  ReportSeverity,
  ReportStatus,
  NotificationType,
  AvailabilityStatus,
  KycProvider,
  GstStatus,
  JobFreshnessBadge,
  ProfileStrengthLabel,
  ResponseTimeBadge,
  AiScreeningResult as AiScreeningResultEnum,
} from '../enums';

// --------------------------------------------
// User Types
// --------------------------------------------
export interface User {
  id: string;
  phone: string;
  email?: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  accountType: AccountType;
  createdAt: Date;
  updatedAt: Date;
  lastActiveAt?: Date | null;
  status: UserStatus;
  healthScore: number;
}

// --------------------------------------------
// Seeker Profile Types
// --------------------------------------------
export interface SeekerProfile {
  id: string;
  userId: string;
  fullName: string;
  kycVerified: boolean;
  kycRefHash?: string | null;
  kycProvider?: KycProvider | null;
  kycVerifiedAt?: Date | null;
  location: GeoPoint;
  areaName?: string | null;
  locationSetAt?: Date | null;
  expectedSalaryMin?: number | null;
  expectedSalaryMax?: number | null;
  totalExperienceMonths: number;
  activelyLooking: boolean;
  profileComplete: boolean;
  availabilityStatus: AvailabilityStatus;
  availabilityUpdatedAt?: Date | null;
  profileStrengthScore: number;
  profileStrengthLabel: ProfileStrengthLabel;
  profileStrengthCalculatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeekerSkill {
  id: string;
  seekerId: string;
  skillId: string;
  selfRated: boolean;
  createdAt: Date;
}

export interface SeekerExperience {
  id: string;
  seekerId: string;
  designation: string;
  companyName: string;
  durationMonths: number;
  isCurrent: boolean;
  createdAt: Date;
}

export interface SeekerEducation {
  id: string;
  seekerId: string;
  degree: string;
  institution?: string | null;
  year?: number | null;
  createdAt: Date;
}

// --------------------------------------------
// Employer Profile Types
// --------------------------------------------
export interface EmployerProfile {
  id: string;
  userId: string;
  companyName: string;
  companyAlias?: string | null;
  displayName: string;
  contactName: string;
  contactEmail?: string | null;
  freeQuotaRemaining: number;
  freeQuotaResetDate: Date;
  responseTimeMinutes?: number | null;
  responseTimeLabel?: ResponseTimeBadge | null;
  responseTimeCalculatedAt?: Date | null;
  checklistCollapsed: boolean;
  checklistCompletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EmployerGst {
  id: string;
  employerId: string;
  gstNumber: string;
  legalName: string;
  tradeName?: string | null;
  companyType?: string | null;
  gstStatus: GstStatus;
  verified: boolean;
  verifiedAt?: Date | null;
  isPrimary: boolean;
  createdAt: Date;
}

export interface EmployerLocation {
  id: string;
  employerId: string;
  gstId: string;
  label: string;
  location: GeoPoint;
  areaName?: string | null;
  address?: string | null;
  createdAt: Date;
}

// --------------------------------------------
// Skill Taxonomy Types
// --------------------------------------------
export interface SkillCategory {
  id: string;
  name: string;
  slug: string;
  displayOrder: number;
  isActive: boolean;
}

export interface SkillSubcategory {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  displayOrder: number;
}

export interface Skill {
  id: string;
  subcategoryId: string;
  categoryId: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface SkillEquivalence {
  id: string;
  skillId: string;
  equivalentSkillId: string;
  similarityScore: number; // 0-1
}

// --------------------------------------------
// Job Types
// --------------------------------------------
export interface Job {
  id: string;
  employerId: string;
  locationId: string;
  title: string;
  categoryId: string;
  salaryMin: number;
  salaryMax: number;
  experienceRequired: ExperienceRequired;
  workingHoursStart: string;
  workingHoursEnd: string;
  workingDays: number[];
  genderPreference: GenderPreference;
  notes?: string | null;
  location: GeoPoint;
  areaName?: string | null;
  status: JobStatus;
  pausedReason?: PausedReason | null;
  publishedAt?: Date | null;
  autoPauseAt?: Date | null;
  autoCloseAt?: Date | null;
  closedAt?: Date | null;
  closedReason?: ClosedReason | null;
  lastActivatedAt?: Date | null;
  isPublished: boolean;
  repostCount: number;
  repostWindowStart?: Date | null;
  freshnessBadge?: JobFreshnessBadge;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobSkill {
  id: string;
  jobId: string;
  skillId: string;
  isRequired: boolean;
}

// --------------------------------------------
// Application Types
// --------------------------------------------
export interface Application {
  id: string;
  jobId: string;
  seekerId: string;
  matchScore: number;
  distanceMeters: number;
  status: ApplicationStatus;
  unlockedAt?: Date | null;
  contactedAt?: Date | null;
  contactMethod?: ContactMethod | null;
  employerAction?: EmployerAction | null;
  employerActionAt?: Date | null;
  salaryMatch: SalaryMatch;
  appliedAt: Date;
}

// --------------------------------------------
// Saved Job Types
// --------------------------------------------
export interface SavedJob {
  id: string;
  seekerId: string;
  jobId: string;
  savedAt: Date;
}

// --------------------------------------------
// Matched Candidate Types
// --------------------------------------------
export interface MatchedCandidate {
  id: string;
  jobId: string;
  seekerId: string;
  matchScore: number;
  distanceMeters: number;
  salaryMatch: SalaryMatch;
  matchedSkills: string[];
  missingSkills: string[];
  isUnlocked: boolean;
  unlockedAt?: Date | null;
  contactedAt?: Date | null;
  contactMethod?: ContactMethod | null;
  employerAction?: EmployerAction | null;
  employerActionAt?: Date | null;
  matchedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// --------------------------------------------
// Credit Types
// --------------------------------------------
export interface CreditPack {
  id: string;
  employerId: string;
  creditsPurchased: number;
  creditsRemaining: number;
  amountPaid: number; // INR in paise
  purchasedAt: Date;
  expiresAt: Date;
}

export interface CreditTransaction {
  id: string;
  employerId: string;
  packId?: string | null;
  type: CreditTransactionType;
  credits: number;
  jobId?: string | null;
  seekerId?: string | null;
  applicationId?: string | null;
  createdAt: Date;
}

// --------------------------------------------
// Payment Types
// --------------------------------------------
export interface Payment {
  id: string;
  employerId: string;
  creditPackId: string;
  amount: number; // INR in paise
  currency: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  razorpaySignature?: string | null;
  status: PaymentStatus;
  createdAt: Date;
  capturedAt?: Date | null;
}

// --------------------------------------------
// Report Types
// --------------------------------------------
export interface Report {
  id: string;
  reporterType: ReporterType;
  reporterUserId: string;
  reportedType: ReportType;
  reportedJobId?: string | null;
  reportedUserId?: string | null;
  reason: string;
  details?: string | null;
  severity: ReportSeverity;
  aiClassification?: string | null;
  aiActionTaken?: string | null;
  status: ReportStatus;
  resolvedBy?: 'ai' | 'admin' | null;
  resolutionNote?: string | null;
  createdAt: Date;
  resolvedAt?: Date | null;
}

// --------------------------------------------
// Notification Types
// --------------------------------------------
export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceType?: string | null;
  referenceId?: string | null;
  pushSent: boolean;
  pushSentAt?: Date | null;
  whatsappSent: boolean;
  whatsappSentAt?: Date | null;
  read: boolean;
  readAt?: Date | null;
  createdAt: Date;
}

// --------------------------------------------
// Geo Types
// --------------------------------------------
export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [longitude, latitude]
}

// --------------------------------------------
// API Response Types
// --------------------------------------------
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ApiMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

// --------------------------------------------
// Auth Types
// --------------------------------------------
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JwtPayload {
  sub: string; // user id
  phone: string;
  accountType: AccountType;
  iat: number;
  exp: number;
}

// --------------------------------------------
// KYC Types
// --------------------------------------------
export interface KycResult {
  verified: boolean;
  refHash: string;
  provider: KycProvider;
  verifiedAt: Date;
}

// --------------------------------------------
// GST Verification Types
// --------------------------------------------
export interface GstVerificationRequest {
  gstin: string;
}

export interface GstVerificationResponse {
  gstin: string;
  valid: boolean;
  active: boolean;
  legalName: string;
  tradeName: string | null;
  companyType: string | null;
  registeredAddress: string | null;
  provider: string;
  verifiedAt: string;
}

export type GstVerificationError =
  | 'INVALID_FORMAT'
  | 'GST_NOT_FOUND'
  | 'GST_INACTIVE'
  | 'GST_ALREADY_REGISTERED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR';

// --------------------------------------------
// Matching Types
// --------------------------------------------
export interface MatchResult {
  seekerId: string;
  jobId: string;
  matchScore: number;
  distanceMeters: number;
  salaryMatch: SalaryMatch;
}

export interface JobFeedFilters {
  categoryIds?: string[];
  salaryMin?: number;
  salaryMax?: number;
  experience?: ExperienceRequired[];
  sortBy?: 'best_match' | 'nearest' | 'newest' | 'salary_high_low';
}

// --------------------------------------------
// Hiring Checklist Types
// --------------------------------------------
export interface HiringChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  cta?: string;
  ctaAction?: string;
}

export interface HiringChecklist {
  items: HiringChecklistItem[];
  nextAction?: HiringChecklistItem;
  progress: number; // 0-7
  collapsed: boolean;
}

// --------------------------------------------
// Dashboard Stats Types
// --------------------------------------------
export interface EmployerDashboardStats {
  activeJobs: number;
  totalCandidates: number;
  newToday: number;
  hiredThisMonth: number;
}

export interface SeekerDashboardStats {
  matchingJobs: number;
  applicationsPending: number;
  applicationsInterested: number;
  savedJobs: number;
}

// --------------------------------------------
// AI Screening Types
// --------------------------------------------
export interface AiScreeningResultData {
  result: AiScreeningResultEnum;
  flags?: string[];
  confidence?: number;
}

// --------------------------------------------
// Health Score Types
// --------------------------------------------
export interface HealthScoreUpdate {
  entityId: string;
  entityType: 'seeker' | 'employer';
  change: number;
  reason: string;
  previousScore: number;
  newScore: number;
}
