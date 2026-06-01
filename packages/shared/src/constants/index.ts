// ============================================
// Worknrby Shared Constants
// ============================================

// --------------------------------------------
// Business Rules - Limits
// --------------------------------------------
export const COOLING_PERIOD_HOURS = 1;
export const MAX_APPS_PER_HOUR = 8;
export const CATEGORY_NUDGE_THRESHOLD = 5;
export const MAX_SKILL_CATEGORIES = 3;
export const MIN_SKILLS_TOTAL = 3;
export const MAX_SKILLS_TOTAL = 15;
export const MIN_SKILLS_PER_JOB = 2;
export const MAX_SKILLS_PER_JOB = 10;
export const MAX_ADDITIONAL_NOTES_LENGTH = 500;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 100;
export const MAX_PHONE_LENGTH = 15;
export const OTP_RESEND_TIMER_SECONDS = 30;
export const MAX_OTP_ATTEMPTS_PER_HOUR = 5;
export const MAX_KYC_ATTEMPTS_PER_SESSION = 3;

// --------------------------------------------
// Business Rules - Matching
// --------------------------------------------
export const RADIUS_METERS = 4000; // 4km aerial radius (~10 minutes)
export const MIN_MATCH_SCORE = 50; // Minimum match percentage to show job
export const DUPLICATE_LOCATION_RADIUS_METERS = 500; // For duplicate job detection
export const TITLE_FUZZY_MATCH_THRESHOLD = 80; // Percentage for fuzzy title match

// --------------------------------------------
// Business Rules - Credits
// --------------------------------------------
export const FREE_QUOTA_PER_MONTH = 10;
export const CREDIT_VALIDITY_MONTHS = 12;
export const CREDIT_EXPIRY_WARNING_DAYS = 30;
export const BASE_PRICE_PER_CREDIT = 50; // INR

export const CREDIT_PACKS = [
  { id: 'basic', credits: 10, price: 500, perCredit: 50, discount: 0, popular: false },
  { id: 'popular', credits: 25, price: 1000, perCredit: 40, discount: 20, popular: true },
  { id: 'growth', credits: 50, price: 1750, perCredit: 35, discount: 30, popular: false },
  { id: 'pro', credits: 100, price: 3000, perCredit: 30, discount: 40, popular: false },
] as const;

// --------------------------------------------
// Business Rules - Job Lifecycle
// --------------------------------------------
export const JOB_ACTIVE_DURATION_DAYS = 15;
export const JOB_AUTO_CLOSE_AFTER_PAUSE_DAYS = 15;
export const JOB_EXPIRY_WARNING_DAYS = 2;
export const REPOST_COOLDOWN_FIRST_HOURS = 72;
export const REPOST_COOLDOWN_SECOND_DAYS = 7;
export const REPOST_WINDOW_DAYS = 30;

// --------------------------------------------
// Business Rules - Quality & Safety
// --------------------------------------------
export const HEALTH_SCORE_MAX = 100;
export const HEALTH_SCORE_MIN = 0;
export const HEALTH_SCORE_START = 100;
export const HEALTH_SCORE_WARNING_THRESHOLD = 50;
export const HEALTH_SCORE_CRITICAL_THRESHOLD = 20;
export const AUTO_SUSPEND_REPORT_COUNT = 3;
export const PROFILE_STRENGTH_MAX = 100;

// --------------------------------------------
// Business Rules - Notifications
// --------------------------------------------
export const MAX_PUSH_PER_DAY = 5;
export const QUIET_HOURS_START = 21; // 9 PM
export const QUIET_HOURS_END = 8; // 8 AM
export const NOTIFICATION_BATCH_WINDOW_MINUTES = 5;
export const DAILY_DIGEST_TIME = '09:00'; // 9 AM IST
export const WEEKLY_DIGEST_DAY = 'monday';

// --------------------------------------------
// Business Rules - Profile Strength Scoring
// --------------------------------------------
export const PROFILE_STRENGTH_WEIGHTS = {
  NAME_COMPLETED: 10,
  LOCATION_COMPLETED: 15,
  SKILLS_ADDED_MIN_3: 20,
  EXPECTED_SALARY_ADDED: 10,
  EDUCATION_ADDED: 10,
  EXPERIENCE_ADDED_OR_FRESHER: 10,
  AVAILABILITY_STATUS_ADDED: 10,
  KYC_VERIFIED: 15,
} as const;

// --------------------------------------------
// Business Rules - Employer Response Time
// --------------------------------------------
export const RESPONSE_TIME_BADGE_THRESHOLDS = {
  WITHIN_2_HOURS: 120, // minutes
  SAME_DAY: 1440, // 24 hours in minutes
  WITHIN_2_DAYS: 2880, // 48 hours in minutes
} as const;

export const RESPONSE_TIME_MIN_SAMPLES = 5;

// --------------------------------------------
// Jaipur Geo Bounds (for dummy data and validation)
// --------------------------------------------
export const JAIPUR_CENTER = {
  latitude: 26.9157,
  longitude: 75.8203,
} as const;

export const JAIPUR_TEST_BOUNDS = {
  south: 26.7667,
  north: 27.0167,
  west: 75.6167,
  east: 77.0167,
} as const;

// --------------------------------------------
// Jaipur Area Clusters (for realistic location distribution)
// --------------------------------------------
export const JAIPUR_AREAS = [
  { area: 'Mansarovar', lat: 26.8540, lng: 75.7640 },
  { area: 'Vaishali Nagar', lat: 26.9124, lng: 75.7436 },
  { area: 'Malviya Nagar', lat: 26.8505, lng: 75.8125 },
  { area: 'C-Scheme', lat: 26.9120, lng: 75.8010 },
  { area: 'Raja Park', lat: 26.8956, lng: 75.8272 },
  { area: 'Jagatpura', lat: 26.8235, lng: 75.8685 },
  { area: 'Tonk Road', lat: 26.8467, lng: 75.8055 },
  { area: 'Sodala', lat: 26.9020, lng: 75.7750 },
  { area: 'Jhotwara', lat: 26.9510, lng: 75.7410 },
  { area: 'Vidhyadhar Nagar', lat: 26.9602, lng: 75.7762 },
  { area: 'Bani Park', lat: 26.9275, lng: 75.7870 },
  { area: 'Sitapura', lat: 26.7790, lng: 75.8390 },
  { area: 'Ajmer Road', lat: 26.8930, lng: 75.7280 },
  { area: 'Sanganer', lat: 26.8195, lng: 75.7895 },
  { area: 'Gopalpura', lat: 26.8765, lng: 75.7825 },
  { area: 'Pratap Nagar', lat: 26.8072, lng: 75.8110 },
  { area: 'MI Road', lat: 26.9165, lng: 75.8060 },
  { area: 'Civil Lines', lat: 26.9058, lng: 75.7835 },
  { area: 'Amer Road', lat: 26.9650, lng: 75.8490 },
  { area: 'Shastri Nagar', lat: 26.9442, lng: 75.8000 },
] as const;

// --------------------------------------------
// Coordinate offset for randomization
// --------------------------------------------
export const JAIPUR_COORDINATE_OFFSET = 0.015;

// --------------------------------------------
// Report Reasons - Seeker
// --------------------------------------------
export const SEEKER_REPORT_REASONS = [
  'This job doesn\'t seem real',
  'Employer asked for money',
  'Job details were misleading',
  'Inappropriate or offensive content',
  'Employer was abusive',
  'Other',
] as const;

// --------------------------------------------
// Report Reasons - Employer
// --------------------------------------------
export const EMPLOYER_REPORT_REASONS = [
  'Candidate unreachable / number not working',
  'Profile seems fake',
  'Skills/experience misrepresented',
  'Candidate was abusive',
  'Other',
] as const;

// --------------------------------------------
// Scam Keywords (for AI screening)
// --------------------------------------------
export const SCAM_KEYWORDS = [
  'registration fee',
  'security deposit',
  'joining fee',
  'earn lakhs',
  'work from home guaranteed income',
  'pay to join',
  'refundable deposit',
  'commission only',
  'no salary',
  'unlimited earning',
] as const;

// --------------------------------------------
// Invalid Names (for profile screening)
// --------------------------------------------
export const INVALID_NAMES = ['test', 'asdf', 'xxx', 'aaa', 'qwerty'] as const;

// --------------------------------------------
// Default Working Hours
// --------------------------------------------
export const DEFAULT_WORKING_HOURS_START = '09:30';
export const DEFAULT_WORKING_HOURS_END = '18:30';

// --------------------------------------------
// Default Working Days (Mon-Sat)
// --------------------------------------------
export const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5, 6]; // Mon=1, Sun=7

// --------------------------------------------
// Salary Range Validation
// --------------------------------------------
export const MIN_SALARY = 5000;
export const MAX_SALARY = 100000;
export const JAIPUR_MINIMUM_WAGE = 7500;

// --------------------------------------------
// Job Category Distribution (for dummy data)
// --------------------------------------------
export const JOB_CATEGORY_DISTRIBUTION = {
  'telecalling-bpo': 18,
  'accounting-finance': 12,
  'data-entry-back-office': 14,
  'reception-front-desk': 8,
  'admin-office-management': 8,
  'hr-recruitment': 6,
  'sales-inside-retail': 12,
  'marketing-digital': 6,
  'it-support-helpdesk': 5,
  'content-writing': 3,
  'legal-compliance': 2,
  'medical-office-clinic': 3,
  'education-tutoring-admin': 2,
  'logistics-inventory-warehouse': 1,
} as const;

// --------------------------------------------
// Dummy Data Counts
// --------------------------------------------
export const DUMMY_EMPLOYER_COUNT = 1000;
export const DUMMY_JOBSEEKER_COUNT = 25000;
export const DUMMY_JOB_COUNT = 3000;
export const DUMMY_APPLICATION_COUNT = 50000;
export const DUMMY_MATCHED_CANDIDATE_COUNT = 150000;