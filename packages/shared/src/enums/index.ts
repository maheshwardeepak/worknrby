// ============================================
// Worknrby Shared Enums
// ============================================

export enum AccountType {
  JOBSEEKER = 'jobseeker',
  EMPLOYER = 'employer',
}

export enum UserStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  BANNED = 'banned',
}

export enum JobStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  CLOSED = 'closed',
}

export enum PausedReason {
  EMPLOYER = 'employer',
  AUTO_EXPIRE = 'auto_expire',
  NO_CREDITS = 'no_credits',
  ADMIN = 'admin',
}

export enum ClosedReason {
  EMPLOYER = 'employer',
  AUTO = 'auto',
  ADMIN = 'admin',
  REPOST = 'repost',
}

export enum ExperienceRequired {
  FRESHER = 'fresher',
  ONE_TO_TWO = '1-2',
  TWO_TO_FIVE = '2-5',
  ANY = 'any',
}

export enum GenderPreference {
  ANY = 'any',
  MALE = 'male',
  FEMALE = 'female',
}

export enum ApplicationStatus {
  APPLIED = 'applied',
  VIEWED = 'viewed',
  UNLOCKED = 'unlocked',
  HIRED = 'hired',
  REJECTED = 'rejected',
  WITHDRAWN = 'withdrawn',
}

export enum ContactMethod {
  CALL = 'call',
  WHATSAPP = 'whatsapp',
}

export enum EmployerAction {
  HIRED = 'hired',
  REJECTED = 'rejected',
}

export enum SalaryMatch {
  MATCH = 'match',
  SEEKER_HIGH = 'seeker_high',
  SEEKER_LOW = 'seeker_low',
}

export enum CreditTransactionType {
  UNLOCK_APPLICANT = 'unlock_applicant',
  UNLOCK_CANDIDATE = 'unlock_candidate',
  FREE_QUOTA = 'free_quota',
  EXPIRED = 'expired',
  REFUND = 'refund',
}

export enum PaymentStatus {
  CREATED = 'created',
  AUTHORIZED = 'authorized',
  CAPTURED = 'captured',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum ReportType {
  JOB = 'job',
  SEEKER = 'seeker',
  EMPLOYER = 'employer',
}

export enum ReporterType {
  SEEKER = 'seeker',
  EMPLOYER = 'employer',
}

export enum ReportSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export enum ReportStatus {
  PENDING = 'pending',
  REVIEWING = 'reviewing',
  RESOLVED = 'resolved',
  DISMISSED = 'dismissed',
}

export enum NotificationType {
  NEW_MATCH = 'new_match',
  NEW_APPLICATION = 'new_application',
  APPLICATION_VIEWED = 'application_viewed',
  APPLICATION_UNLOCKED = 'application_unlocked',
  APPLICATION_HIRED = 'application_hired',
  JOB_EXPIRING = 'job_expiring',
  JOB_PAUSED = 'job_paused',
  JOB_CLOSED = 'job_closed',
  CREDIT_EXPIRING = 'credit_expiring',
  CREDIT_EXPIRED = 'credit_expired',
  FREE_QUOTA_RESET = 'free_quota_reset',
  REPORT_RESOLVED = 'report_resolved',
  DAILY_DIGEST = 'daily_digest',
  WEEKLY_SUMMARY = 'weekly_summary',
}

export enum AvailabilityStatus {
  IMMEDIATE = 'immediate',
  WITHIN_7_DAYS = 'within_7_days',
  WITHIN_15_DAYS = 'within_15_days',
  WITHIN_30_DAYS = 'within_30_days',
  NOT_SURE = 'not_sure',
}

export enum KycProvider {
  HYPERVERGE = 'hyperverge',
  IDFY = 'idfy',
}

export enum GstStatus {
  ACTIVE = 'Active',
  CANCELLED = 'Cancelled',
  SUSPENDED = 'Suspended',
}

export enum JobFreshnessBadge {
  NEW = 'new',
  POSTED_TODAY = 'posted_today',
  POSTED_YESTERDAY = 'posted_yesterday',
  POSTED_RECENTLY = 'posted_recently',
  EXPIRING_SOON = 'expiring_soon',
  OLDER = 'older',
  PAUSED = 'paused',
  CLOSED = 'closed',
}

export enum ProfileStrengthLabel {
  INCOMPLETE = 'Incomplete',
  GOOD_START = 'Good start',
  STRONG_PROFILE = 'Strong profile',
  EXCELLENT_PROFILE = 'Excellent profile',
}

export enum ResponseTimeBadge {
  WITHIN_2_HOURS = 'usually_responds_within_2_hours',
  SAME_DAY = 'usually_responds_same_day',
  WITHIN_2_DAYS = 'usually_responds_within_2_days',
  LOW_RESPONSE_RATE = 'low_response_rate',
  NEW_EMPLOYER = 'new_employer',
}

export enum AiScreeningResult {
  PASS = 'pass',
  SOFT_FLAG = 'soft_flag',
  HARD_FLAG = 'hard_flag',
}