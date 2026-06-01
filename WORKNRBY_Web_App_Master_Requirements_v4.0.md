# WORKNRBY — Web Application Master Requirements & Full Functionality Checklist v4.0

**Project:** Worknrby — Hyperlocal Back-Office Job Marketplace for Jaipur  
**Application Type:** Web Application Only  
**Primary URL:** `http://localhost:5173/` for current Vite frontend, `http://localhost:8080/` may be used as standard local landing URL if configured  
**Launch City:** Jaipur, Rajasthan, India  
**Language:** English only for V1  
**Developer/Owner:** Deepak Maheshwari  
**Current Project Status:** Approximately 70% implemented based on project status report  
**Generated:** May 28, 2026  

---

## 0. Critical Scope Decision

Worknrby is now a **web application only** project.

### In scope

- Responsive web application for Jobseekers and Employers.
- Dedicated Admin Panel under `/admin`.
- Backend API using NestJS.
- PostgreSQL/PostGIS database.
- Redis-backed queues, OTP storage, rate limits, and cache.
- Jaipur-only launch.
- Jobseeker and Employer accounts with fixed account type.
- GST verification, KYC, job matching, credits, Razorpay payments, reports, moderation, notifications, and admin operations.

### Out of scope for V1

- React Native mobile application completion.
- Android/iOS app store builds.
- Expo/EAS production builds.
- Native mobile push notifications.
- Role switching between Jobseeker and Employer.
- In-app chat.
- Advanced ATS pipeline.
- Multi-city rollout.
- Subscription plans.
- Ads.

### Mobile app handling

The current `apps/mobile` implementation is minimal and should be treated as **archived / non-launch scope**. It should not block V1 web launch. If kept in the monorepo, clearly mark it as experimental or remove it from CI/build/deployment.

---

# 1. Product Overview

## 1.1 What is Worknrby?

Worknrby is a hyperlocal back-office job marketplace for Jaipur. It connects Jobseekers with Employers within approximately a **4 km aerial radius**, marketed as roughly a **10-minute commute**.

## 1.2 Core value proposition

### For Jobseekers

> Find verified jobs within 10 minutes of your home. Apply quickly. Get calls or WhatsApp messages from real employers.

### For Employers

> Post a job. See matched nearby verified candidates. Unlock and contact suitable candidates using credits.

## 1.3 V1 scope

### Included in V1

- Full-time back-office jobs only.
- Single responsive web platform.
- Fixed account type: Jobseeker OR Employer.
- 14 back-office job categories.
- Jobseeker onboarding.
- Employer onboarding with GST verification.
- Location-based matching.
- Skill-based matching.
- Direct call link and WhatsApp click-to-chat after unlock.
- Credit-based revenue model.
- Employer dashboard.
- Admin panel.
- Reports and safety system.
- KYC flow for Jobseekers before applying.
- GST verification for Employers.
- Razorpay payments for credit packs.
- In-app notifications.
- WhatsApp Business API for automated notifications and safety alerts.
- Jaipur dummy data for testing.

### Not included in V1

- Separate mobile app.
- Part-time/gig/freelance roles.
- Blue-collar field jobs.
- In-app messaging.
- Subscriptions.
- Ads.
- Advanced analytics for users.
- Multi-city launch.
- Resume builder.
- Video interviews.

---

# 2. Target Users

## 2.1 Jobseekers

- Age group: primarily 18–35.
- Jaipur residents.
- Looking for back-office roles such as telecaller, accountant, data entry operator, receptionist, HR assistant, admin executive, etc.
- Freshers and experienced candidates.
- Comfortable with English UI.
- Use web app through mobile browser and desktop browser.

## 2.2 Employers

- Small and medium businesses in Jaipur.
- Company size approximately 5–200 employees.
- HR manager, business owner, or hiring manager.
- GST-registered businesses.
- Need simple hiring UX.
- Use web app from desktop and mobile browser.

## 2.3 Admin users

- Internal Worknrby operations team.
- Super Admin.
- Moderator.
- Support Agent.
- Finance Admin.

---

# 3. Launch Targets and Demo Data

## 3.1 V1 launch targets

- 1,000 employers registered.
- 25,000 jobseekers registered.
- Jaipur-only launch.
- Lite marketing within Month 1.

## 3.2 Dummy data requirements for real testing

Seed/demo data should support realistic testing at launch target scale:

- 1,000 dummy employers.
- 25,000 dummy jobseekers.
- 3,000 dummy jobs.
- 50,000 dummy applications.
- 150,000 matched-candidate rows.

## 3.3 Jaipur coordinate bounds

Use Jaipur area coordinates for seeded testing:

- Jaipur center: `26.9157, 75.8203`
- South: `26.7667`
- North: `27.0167`
- West: `75.6167`
- East: `77.0167`

## 3.4 Dummy data rules

- Dummy seekers and employers must be distributed across Jaipur area clusters.
- Some seeded records must fall within 4 km matching radius.
- Some seeded records must fall outside 4 km radius.
- Dummy phone numbers must be unique.
- Dummy emails must be unique.
- Dummy account type rules must be respected.
- Dummy GST numbers must be fake/safe.
- Dummy records must have `is_dummy_data = true`.
- Dummy records must have `dummy_batch_id`.
- Seed clear must remove only dummy data.
- Production seed script must be protected.

## 3.5 Required seed scripts

- `pnpm seed:dev`
- `pnpm seed:staging`
- `pnpm seed:clear`

---

# 4. Final Technology Stack

## 4.1 Monorepo

- Turborepo.
- pnpm workspace.
- TypeScript throughout.

## 4.2 Frontend web app

- React + TypeScript.
- Vite or Next.js depending current implementation. Current project summary says React + Vite + Tailwind CSS is implemented.
- Tailwind CSS.
- Responsive layout.
- Mobile browser support.
- Desktop/tablet support.
- Top navigation bar.
- No required mobile-native app for V1.

## 4.3 Backend API

- NestJS + TypeScript.
- Prisma ORM.
- REST API.
- Swagger/OpenAPI documentation.
- Class-validator/class-transformer or Zod-compatible validation.

## 4.4 Database

- PostgreSQL 16+.
- PostGIS extension.
- Geospatial queries using `ST_DWithin`.
- Prisma schema with raw SQL support for PostGIS where required.

## 4.5 Infrastructure

- Docker Compose local stack.
- PostgreSQL with PostGIS.
- Redis.
- MinIO for object storage if uploads/exports are enabled.
- API Dockerfile.
- Web Dockerfile with Nginx or equivalent deployment.

## 4.6 Queue/cache/session

- Redis.
- BullMQ.
- Redis-backed OTP storage.
- Redis-backed rate limits.
- Redis-backed queue workers.

## 4.7 External APIs

- MSG91 or Firebase Auth for OTP.
- Razorpay for payments.
- WhatsApp Business API for automated messages.
- KYC provider: HyperVerge or IDfy.
- Mapbox for maps, geocoding, search, and reverse geocoding.
- Tally Solutions GSTIN endpoint for GST verification, subject to production-use confirmation.
- OpenAI API for AI screening, report triage, skill mapping, and skill graph generation.
- S3/MinIO for file storage and exports if needed.
- Sentry or equivalent for monitoring.

---

# 5. Recommended Project Structure

```text
worknrby/
├── apps/
│   ├── api/                    # NestJS backend
│   ├── web/                    # Public Jobseeker + Employer web app
│   ├── admin/                  # Optional separate admin frontend; can be merged under web /admin
│   └── mobile/                 # Out of V1 launch scope; optional archive only
│
├── packages/
│   ├── shared/                 # Shared enums, constants, helper functions
│   └── contracts/              # API DTOs and request/response types
│
├── infra/
│   ├── docker-compose.yml
│   ├── Dockerfile.api
│   ├── Dockerfile.web
│   └── nginx/
│
├── docs/
│   ├── PRODUCT_SPEC.md
│   ├── API_CONTRACTS.md
│   ├── TESTING_CHECKLIST.md
│   ├── THIRD_PARTY_INTEGRATIONS.md
│   └── ADMIN_PANEL.md
│
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── .env.example
└── README.md
```

---

# 6. Account Type and Authentication Requirements

## 6.1 Fixed account type rule

- User must choose account type before signup/login.
- Account types:
  - Jobseeker
  - Employer
- One phone number can be linked to only one account type.
- One email can be linked to only one account type when provided.
- Same phone/email cannot create both Jobseeker and Employer accounts.
- Account type is fixed after signup.
- No role switching in V1.
- No `has_seeker` / `has_employer` dual-profile behavior.

## 6.2 Landing page

Route:

```text
/
```

or local:

```text
http://localhost:5173/
```

Landing page must show exactly two choices:

- Continue as Jobseeker.
- Continue as Employer.

## 6.3 Signup/account conflict logic

- If phone/email does not exist: continue signup with selected account type.
- If phone/email exists with same account type: route to login/OTP.
- If phone/email exists with different account type: block signup.

Example error:

```text
This phone number is already registered as a Jobseeker. Please login as Jobseeker or use a different number for Employer account.
```

## 6.4 OTP authentication

- Phone number must be 10-digit Indian mobile number.
- Must start with 6, 7, 8, or 9.
- OTP send works through real provider for production.
- OTP verify works.
- Resend timer is 30 seconds.
- Maximum 5 OTP attempts per phone per hour.
- OTP must not remain in memory for production.
- OTP must be stored in Redis with TTL.
- OTP attempts and rate limits must be Redis-backed.

## 6.5 JWT sessions

- Access token expiry: 15 minutes.
- Refresh token expiry: 30 days.
- Refresh token flow works.
- Logout clears tokens and local session state.
- Suspended/banned users cannot login normally.

---

# 7. Design System

## 7.1 Design language

- Minimalist.
- Clean and spacious.
- Notion-like visual style.
- No visual noise.
- High readability.

## 7.2 Colors

- Primary black: `#191919`
- Body text: `#37352F`
- Secondary text: `#787774`
- Border: `#E3E2DE`
- Hover/card background: `#F1F1EF`
- Background: `#FFFFFF`
- Blue CTA/link: `#2383E2`
- Green success/verified: `#0F7B6C`
- Orange warning: `#D9730D`
- Red error: `#E03E3E`
- Yellow caution: `#DFAB01`

## 7.3 Components

- Cards.
- Buttons.
- Inputs.
- Chips/pills.
- Status badges.
- Toasts.
- Modals/bottom sheets or responsive dialogs.
- Skeleton loading states.
- Empty states.
- Responsive navigation.

---

# 8. Core Data Models

## 8.1 User

```text
users
- id
- phone unique
- email unique nullable
- phone_verified
- email_verified
- account_type: jobseeker | employer
- created_at
- updated_at
- last_active_at
- status: active | suspended | banned
- health_score
- is_dummy_data
- dummy_batch_id
```

## 8.2 Seeker Profile

```text
seeker_profiles
- id
- user_id
- full_name
- kyc_verified
- kyc_ref_hash unique nullable
- kyc_provider
- kyc_verified_at
- location geography(point, 4326)
- area_name
- location_set_at
- expected_salary_min
- expected_salary_max
- total_experience_months
- actively_looking
- profile_complete
- availability_status
- availability_updated_at
- profile_strength_score
- profile_strength_label
- profile_strength_calculated_at
- created_at
- updated_at
```

## 8.3 Seeker Skills

```text
seeker_skills
- id
- seeker_id
- skill_id
- self_rated
- created_at
```

## 8.4 Seeker Experience

```text
seeker_experiences
- id
- seeker_id
- designation
- company_name
- duration_months
- is_current
- created_at
```

## 8.5 Seeker Education

```text
seeker_education
- id
- seeker_id
- degree
- institution
- year
- created_at
```

## 8.6 Employer Profile

```text
employer_profiles
- id
- user_id
- company_name
- company_alias
- display_name
- contact_name
- contact_email
- free_quota_remaining
- free_quota_reset_date
- response_time_minutes
- response_time_label
- response_time_calculated_at
- checklist_collapsed
- checklist_completed_at
- created_at
- updated_at
```

## 8.7 Employer GST

```text
employer_gst
- id
- employer_id
- gst_number unique
- legal_name
- trade_name
- company_type
- gst_status
- verified
- verified_at
- is_primary
- blacklisted
- blacklist_reason
- created_at
```

## 8.8 Employer Locations

```text
employer_locations
- id
- employer_id
- gst_id
- label
- location geography(point, 4326)
- area_name
- address
- created_at
```

## 8.9 Jobs

```text
jobs
- id
- employer_id
- location_id
- title
- category_id
- salary_min
- salary_max
- experience_required
- working_hours_start
- working_hours_end
- working_days
- notes
- location geography(point, 4326)
- area_name
- status: active | paused | closed
- paused_reason
- published_at
- auto_pause_at
- auto_close_at
- closed_at
- closed_reason
- last_activated_at
- is_published
- repost_count
- repost_window_start
- is_dummy_data
- dummy_batch_id
- created_at
- updated_at
```

**Recommendation:** Remove `gender_preference` from V1 unless legally reviewed.

## 8.10 Applications

```text
applications
- id
- job_id
- seeker_id
- match_score
- distance_meters
- status: applied | viewed | unlocked | hired | rejected | withdrawn
- unlocked_at
- contacted_at
- contact_method: call | whatsapp
- employer_action: hired | rejected
- employer_action_at
- salary_match: match | seeker_high | seeker_low
- applied_at
```

## 8.11 Saved Jobs

```text
saved_jobs
- id
- seeker_id
- job_id
- saved_at
```

## 8.12 Matched Candidates

```text
matched_candidates
- id
- job_id
- seeker_id
- match_score
- distance_meters
- salary_match
- is_unlocked
- unlocked_at
- contacted_at
- contact_method
- matched_at
```

## 8.13 Credits and Payments

```text
credit_packs
- id
- employer_id
- credits_purchased
- credits_remaining
- amount_paid
- purchased_at
- expires_at
```

```text
credit_transactions
- id
- employer_id
- pack_id nullable
- type
- credits
- job_id
- seeker_id
- application_id
- created_at
```

```text
payments
- id
- employer_id
- credit_pack_id
- amount
- currency
- razorpay_order_id
- razorpay_payment_id
- razorpay_signature
- status
- created_at
- captured_at
```

## 8.14 Reports

```text
reports
- id
- reporter_type
- reporter_user_id
- reported_type
- reported_job_id
- reported_user_id
- reason
- details
- severity
- ai_classification
- ai_action_taken
- status
- resolved_by
- resolution_note
- assigned_admin_id
- created_at
- resolved_at
```

## 8.15 Notifications

```text
notifications
- id
- user_id
- type
- title
- body
- reference_type
- reference_id
- channel
- push_sent
- whatsapp_sent
- read
- read_at
- created_at
```

---

# 9. Job Categories

V1 has 14 categories:

1. Telecalling / BPO
2. Accounting / Finance
3. Data Entry / Back Office
4. Reception / Front Desk
5. Admin / Office Management
6. HR / Recruitment
7. Sales (Inside Sales / Retail)
8. Marketing / Digital Marketing
9. IT Support / Helpdesk
10. Content / Writing
11. Legal / Compliance
12. Medical Office / Clinic Admin
13. Education / Tutoring Admin
14. Logistics / Inventory / Warehouse Office

---

# 10. Jobseeker Functional Requirements

## 10.1 Jobseeker onboarding

Steps:

1. Select Jobseeker.
2. Phone entry.
3. OTP verification.
4. Name.
5. Location using browser geolocation + Mapbox fallback.
6. Experience.
7. Education.
8. Skill categories and skills.
9. Expected salary.
10. Availability status.
11. Designation preference.
12. Profile completion.
13. Route to job feed.

Rules:

- Existing Jobseeker routes to job feed after OTP.
- Existing Employer with same phone/email is blocked.
- Name: min 2 chars, no numbers/special characters.
- Location stores exact coordinates and area name.
- If not fresher, at least one experience is required.
- Skill categories: max 3.
- Skills: min 3, max 15.
- Custom skills must be mapped/validated.
- Profile completion only when all mandatory fields are filled.

## 10.2 KYC verification

KYC gate appears when unverified Jobseeker applies.

Supported paths:

- DigiLocker path.
- Photo ID + selfie path.

Rules:

- Maybe later closes KYC but blocks application.
- Max 3 attempts per session.
- Duplicate KYC hash blocks duplicate identity.
- Raw KYC documents are not stored in Worknrby.
- Successful KYC auto-continues application.
- KYC verified badge appears.

## 10.3 Jobseeker profile

Must support:

- Name.
- KYC status.
- Actively Looking toggle.
- Expected salary edit.
- Skills grouped by category.
- Experience add/edit/delete.
- Education edit.
- Location update.
- Availability edit.
- Profile strength score.
- Missing actions.
- Masked phone number.
- Account type display.
- Logout.
- Delete account.

## 10.4 Availability status

Allowed values:

- Immediate.
- Within 7 days.
- Within 15 days.
- Within 30 days.
- Not sure.

Visible to Employer before unlock.

## 10.5 Profile strength score

Score range: 0–100.

Scoring:

- Mandatory fields complete: 20.
- Location confirmed: 10.
- Minimum 3 skills: 15.
- Skills focused/coherent: 10.
- Expected salary: 10.
- Availability: 10.
- Experience/fresher clearly filled: 10.
- Education: 5.
- KYC verified: 10.

Labels:

- 0–39: Incomplete.
- 40–69: Good start.
- 70–89: Strong profile.
- 90–100: Excellent profile.

Profile strength must not block browsing or applying.

---

# 11. Job Discovery Requirements

## 11.1 Job feed

Feed must show:

- Active jobs only.
- Jobs within 4 km.
- Match score >= 50%.
- Exclude jobs already applied to.

Sort order:

1. Match score descending.
2. Verified / quality signal where applicable.
3. Distance ascending.
4. Published date descending.

Filters:

- Category.
- Salary.
- Experience.
- Sort.
- Radius if allowed.

Pagination:

- 20 jobs per page.
- Infinite scroll.

## 11.2 Job card

Must show:

- Match badge.
- Title.
- Company.
- Verified badge.
- Employer response time badge.
- Distance.
- Area.
- Salary.
- Skills.
- Experience.
- Salary remark.
- Job freshness badge.
- Apply CTA.
- Bookmark.

## 11.3 Job detail

Must show:

- Match percentage.
- Salary remark.
- Title.
- Company.
- Verified badge.
- Distance and area.
- Posted/freshness.
- Skill breakdown.
- Salary.
- Experience.
- Hours.
- Days.
- Notes if present.
- Company info.
- Save.
- Apply.
- Disabled applied state.
- KYC-required message if needed.
- Read-only state if job closed.

## 11.4 Saved jobs

Rules:

- Bookmark saves job.
- Filled bookmark unsaves job.
- Active saved jobs are tappable.
- Closed/deleted saved jobs remain as greyed footprint.
- Greyed saved jobs are not tappable.
- Remove option clears footprint.
- Saving does not count toward application cooling.

## 11.5 Applications

Rules:

- Application creates `applied` status.
- Snapshot match score and distance.
- Calculate salary match.
- Confirmation shown after apply.
- Applied job removed from feed.
- Applications newest first.

Seeker-visible statuses:

- Applied.
- Employer interested.
- Hired.
- Job closed.

Hidden from seeker:

- Viewed.
- Rejected.

## 11.6 Application cooling

- Up to 8 applications per hour.
- 9th application blocked for 1 hour.
- Exact reopen time shown.
- 5 same-category applications in one hour shows soft nudge.
- Category nudge does not block.

---

# 12. Employer Functional Requirements

## 12.1 Employer onboarding

Steps:

1. Select Employer.
2. Phone entry.
3. OTP verification.
4. GST verification.
5. Company alias.
6. Contact name.
7. Office location.
8. Dashboard.

Rules:

- Existing Employer routes to dashboard.
- Existing Jobseeker with same phone/email is blocked.
- GST format validated before API call.
- GST verification happens through backend only.
- Valid active GST allows continue.
- Cancelled/suspended GST blocked.
- Invalid GST blocked.
- Already-registered GST blocked.
- Company alias optional.
- First location label defaults to Main Office.
- Multiple locations allowed.
- Each location linked to verified GST.
- Free quota set to 10.

## 12.2 Employer profile

Must show:

- Company info.
- Verified badge.
- Alias edit.
- GST list.
- Primary GST.
- Add GST.
- Office locations.
- Add location.
- Contact info.
- Masked phone.
- Hiring history.
- Account type.
- Logout.
- Delete account.

## 12.3 Employer dashboard

Must show:

- Time-based greeting.
- Company verified info.
- Credit bar.
- Free quota remaining.
- Zero-credit warning.
- Stats grid.
- Active jobs.
- Paused jobs.
- Empty state.
- Post New Job CTA.
- Hiring checklist.

Dashboard stats:

- Active jobs.
- Total candidates.
- New today.
- Hired this month.

## 12.4 Hiring checklist

Items:

- Verify GST.
- Add office location.
- Post first job.
- View candidates.
- Unlock first candidate.
- Contact first candidate.
- Mark first candidate hired.

Rules:

- Computed server-side.
- Next action highlighted.
- Can collapse.
- State persists.

---

# 13. Job Posting and Management

## 13.1 Post job fields

Required:

- Title.
- Category.
- Skills.
- Salary.
- Experience.
- Location.
- Working hours.
- Working days.

Optional:

- Notes.
- Gender preference should be removed from V1 unless legally reviewed.

## 13.2 Job posting rules

- Title autocomplete.
- Category auto-detects from title.
- Employer can override category.
- Skills suggested from category.
- Minimum 2 skills.
- Maximum 10 skills.
- Salary min > 0.
- Salary max >= min.
- Reject unreasonable salary.
- Market reference appears.
- Location defaults to main office.
- Job location must link to verified GST.
- Working hours default 9:30 AM–6:30 PM.
- Working days default Mon–Sat.
- Notes max 500 characters.
- Notes screened for phone, URL, email, scam keywords, MLM indicators, discriminatory text.
- AI screening runs on submit.
- Job cannot be edited after publish.

## 13.3 Job moderation outcomes

- Pass: live immediately.
- Soft flag: live + queued for review.
- Hard flag: held for review.

## 13.4 Employer job management

Tabs:

- Active.
- Paused.
- Closed.

Actions:

- View candidates.
- Pause.
- Reactivate.
- Close.
- Repost with changes.

## 13.5 Job lifecycle

States:

- Active.
- Paused.
- Closed.

Rules:

- On publish, active.
- Auto-pause after 15 days.
- Warning on day 13.
- Auto-close 15 days after auto-pause if not reactivated.
- Manual pause does not auto-close.
- Reactivation starts new 15-day cycle.
- Closed job is permanent/read-only.

## 13.6 Repost rules

Duplicate detection checks:

- Same employer.
- Same category.
- Location within 500m.
- Title similarity >= 80%.

Cooldown:

- 1st repost: 72 hours.
- 2nd within 30 days: 7 days.
- 3rd within 30 days: blocked/admin review.
- 30-day quiet period resets counter.

---

# 14. Matching Engine

## 14.1 Trigger conditions

Matching runs when:

- New job is posted.
- Seeker completes profile.
- Seeker updates skills.
- Seeker updates location.
- Job is reactivated.

## 14.2 Geo matching

Use PostGIS:

```sql
ST_DWithin(seeker.location, job.location, 4000)
```

Radius:

- 4,000 meters.

## 14.3 Skill matching

Formula:

```text
matching skills / required skills × 100
```

Rules:

- Match threshold: 50%.
- Below 50% hidden.
- Use precomputed skill equivalence graph.
- Do not call LLM per match.

## 14.4 Salary match

Values:

- `match`
- `seeker_high`
- `seeker_low`

Salary remark does not affect visibility.

## 14.5 Ranking

- Match score.
- Verification/quality signal.
- Distance.
- Last active or published date depending view.

---

# 15. Candidate Management

## 15.1 Applications tab

Shows candidates who applied.

Free partial profile:

- First name + last initial.
- Verified badge.
- Match percentage.
- Distance.
- Area.
- Skills.
- Experience.
- Expected salary remark.
- Availability.
- Applied time.
- Profile strength label if applicable.

## 15.2 Matched candidates tab

Shows proactive matches who have not applied.

Same partial profile, locked before unlock.

## 15.3 Unlock contact

Rules:

- Costs 1 free quota or 1 paid credit.
- Free quota consumed first.
- Paid FIFO consumed second.
- No credits blocks unlock.
- Unlock reveals full name and phone.
- Unlock creates credit transaction.
- Application status becomes unlocked.

## 15.4 Contact actions

### Call

No third-party API required.

Use:

```text
tel:+91XXXXXXXXXX
```

Must log:

- `contacted_at`
- `contact_method = call`

### WhatsApp manual contact

No WhatsApp Business API required for employer-to-candidate click.

Use:

```text
https://wa.me/<phone>?text=<encoded_message>
```

Must log:

- `contacted_at`
- `contact_method = whatsapp`

## 15.5 Candidate decisions

Employer actions:

- Mark as Hired.
- Not Interested.
- Report.

Rules:

- Rejection not shown to seeker.
- Hired shown to seeker.
- Not Interested removes candidate from that job only.
- Candidate can appear for other jobs.

---

# 16. Credits and Payments

## 16.1 Credit model

Free quota:

- 10 contacts/month per employer.
- Resets on 1st of month.
- Does not carry forward.
- Used before paid credits.

Paid credits:

- Valid 12 months.
- FIFO usage.
- Independent expiry per pack.

Credit packs:

- 10 credits: ₹500.
- 25 credits: ₹1,000.
- 50 credits: ₹1,750.
- 100 credits: ₹3,000.

## 16.2 Credit deduction

Order:

1. Free quota.
2. Oldest non-expired paid pack.
3. If no credits, block unlock.

## 16.3 Credit expiry

- Daily cron checks expired packs.
- Expired credits create transaction.
- 30-day warning before expiry.

## 16.4 Zero-credit behavior

When free quota = 0 and paid credits = 0:

- Active jobs auto-pause with reason `no_credits`.
- Jobs become invisible.
- No new applications.
- Buying credits auto-resumes no-credit paused jobs.

## 16.5 Payments module requirements

Must implement:

- Razorpay order creation.
- Razorpay checkout frontend flow.
- Payment verification.
- Webhook handler.
- Signature verification.
- Duplicate webhook protection.
- Credit pack creation after successful capture.
- Payment failure tracking.
- Admin reconciliation.

Required endpoints:

```text
POST /employer/credits/purchase
POST /employer/credits/purchase/verify
POST /payments/razorpay/webhook
GET  /employer/payments
GET  /admin/payments
GET  /admin/payments/:id
POST /admin/payments/:id/reconcile
```

---

# 17. Notifications

## 17.1 Notification channels

- In-app notifications.
- WhatsApp Business API automated notifications.
- Optional browser push later.
- Email optional later.

## 17.2 Notification events

Jobseeker:

- New matched job.
- Employer interested.
- Hired.
- Saved job closed.
- Daily digest.
- Weekly summary.
- Profile incomplete nudge.
- Inactivity nudge.

Employer:

- New application.
- Daily digest.
- Job expiring soon.
- Job auto-paused.
- No credits.
- Credit expiry warning.
- Credits expired.
- Free quota reset.
- Weekly summary.

Safety:

- Asked-for-money alert to all applicants.

## 17.3 Notification rules

- Max 5 push/browser notifications per user per day if browser push exists.
- Overflow goes to digest.
- Quiet hours: 9 PM to 8 AM IST.
- Quiet-hour messages queue until 8 AM.
- 3+ job matches in 5 minutes are batched.

---

# 18. Quality and Safety

## 18.1 Job post screening

Check:

- Salary sanity.
- Phone numbers in notes.
- URLs in notes.
- Email addresses in notes.
- Scam keywords.
- MLM indicators.
- Discriminatory language.
- Low employer health score.
- Pending high reports.

Outcomes:

- Pass.
- Soft flag.
- Hard flag.

## 18.2 Reports

Jobseeker report reasons:

- Job does not seem real.
- Employer asked for money.
- Job details misleading.
- Inappropriate/offensive content.
- Employer abusive.
- Other.

Employer report reasons:

- Candidate unreachable.
- Profile seems fake.
- Skills/experience misrepresented.
- Candidate abusive.
- Other.

## 18.3 AI triage

Severity:

- Low.
- Medium.
- High.

Actions:

- Log.
- Warn.
- Hide.
- Suspend.
- Escalate.

## 18.4 Asked-for-money workflow

Automatically:

- Mark high severity.
- Suspend employer temporarily.
- Hide all employer jobs.
- Notify admin urgently.
- Prepare applicant alert list.
- Prevent new unlocks for employer.

Admin can:

- Confirm violation.
- Permanently ban employer.
- Blacklist GST.
- Send WhatsApp alert to all applicants.
- Reinstate employer if false report.

## 18.5 Health scores

Scores range 0–100.

Employer thresholds:

- 80–100 healthy.
- 50–79 warning.
- 20–49 critical.
- 0–19 suspend.

Seeker thresholds:

- 80–100 normal.
- 50–79 monitoring.
- 20–49 reduced visibility.
- 0–19 cannot apply, support needed.

---

# 19. Admin Panel Requirements

## 19.1 Admin panel route

```text
/admin
```

Admin login:

```text
/admin/login
```

Admin panel is mandatory for V1.

## 19.2 Admin roles

- Super Admin.
- Moderator.
- Support Agent.
- Finance Admin.

## 19.3 Role permissions

Super Admin:

- Full access.
- Manage admin users.
- Manage system settings.
- Manage users, employers, seekers, jobs, reports, payments, credits, GST, KYC, dummy data, audit logs.

Moderator:

- Jobs.
- Reports.
- Safety cases.
- User moderation.
- Cannot adjust credits or manage admins.

Support Agent:

- User lookup.
- Support notes.
- Limited profile/payment visibility.
- Escalation.
- Cannot ban or adjust credits.

Finance Admin:

- Payments.
- Credit adjustments.
- Reconciliation.
- Exports.
- Cannot ban users or moderate jobs.

## 19.4 Admin dashboard

Metrics:

- Total jobseekers.
- Total employers.
- New users today.
- Active jobs.
- Paused jobs.
- Closed jobs.
- Jobs pending review.
- Reports pending review.
- High-severity reports.
- Suspended users.
- Applications.
- Contact unlocks.
- Revenue today/month.
- Free quota usage.
- Paid credit usage.
- KYC success rate.
- GST success rate.
- Payment success rate.
- Notification status.
- Dummy data count.

Alerts:

- Asked-for-money reports.
- Payment webhook failures.
- GST API failures.
- KYC callback failures.
- AI hard-flagged jobs.
- Low-health employers.
- High report volume.
- Dummy data in protected environment.

## 19.5 Admin modules

Admin must include:

- User management.
- Jobseeker management.
- Employer management.
- GST management.
- Job management.
- Job moderation queue.
- Reports and safety queue.
- Payments administration.
- Credit administration.
- KYC administration.
- Notifications administration.
- Dummy data management.
- Audit logs.
- Admin notes and timeline.
- Global search.
- Exports.
- System configuration.
- Admin user management.

## 19.6 Admin audit logs

Every sensitive action creates immutable audit log:

- Admin login.
- Failed login.
- User suspension/ban/reinstate.
- Employer suspension.
- Job hidden/approved/rejected.
- Report resolved/dismissed.
- GST blacklisted/unblacklisted.
- Credit adjusted.
- Payment reconciled.
- KYC action.
- Dummy data deleted.
- Admin role changed.
- Sensitive data reveal.
- Export generated.

Audit log fields:

- Audit ID.
- Admin ID.
- Admin role.
- Action.
- Entity type.
- Entity ID.
- Old value.
- New value.
- Reason.
- IP.
- User agent.
- Timestamp.

## 19.7 Admin pages

```text
/admin/login
/admin/dashboard
/admin/users
/admin/users/:id
/admin/jobseekers
/admin/jobseekers/:id
/admin/employers
/admin/employers/:id
/admin/jobs
/admin/jobs/:id
/admin/jobs/moderation
/admin/reports
/admin/reports/:id
/admin/gst
/admin/gst/:id
/admin/payments
/admin/payments/:id
/admin/credits
/admin/kyc
/admin/notifications
/admin/dummy-data
/admin/audit-logs
/admin/settings
/admin/exports
/admin/admin-users
```

---

# 20. Third-Party Integrations

## 20.1 OTP provider

Choose one:

- MSG91.
- Firebase Auth Phone OTP.

Needed:

- API key.
- Sender ID.
- Template ID.
- DLT details.
- Rate limits.
- Sandbox/test credentials.

Official docs:

- MSG91 API: https://msg91.com/help/api
- MSG91 OTP docs: https://docs.msg91.com/otp
- Firebase Phone Auth Web: https://firebase.google.com/docs/auth/web/phone-auth

## 20.2 Razorpay

Needed:

- Key ID.
- Key Secret.
- Webhook secret.
- Enabled webhook events.
- Test credentials.
- Production activation.

Official docs:

- Razorpay Webhooks: https://razorpay.com/docs/webhooks/

## 20.3 WhatsApp Business API

Use for automated system messages only.

Needed:

- Meta Business account.
- Phone number ID.
- Access token.
- Webhook config.
- Template IDs.
- Template variables.

Official docs:

- WhatsApp Cloud API Messages: https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/message-api/

## 20.4 KYC provider

Choose one:

- HyperVerge.
- IDfy.

Needed:

- Sandbox credentials.
- Production credentials.
- API key/account ID.
- Callback docs.
- DigiLocker docs.
- Document + selfie docs.
- Duplicate identity/hash behavior.

Official docs:

- HyperVerge docs: https://documentation.hyperverge.co/api-reference/
- HyperVerge India KYC REST examples: https://github.com/hyperverge/kyc-india-rest-api
- IDfy API suite: https://eve-api-docs.idfy.com/
- IDfy KYC docs: https://api-docs.kyc.idfy.com/

## 20.5 Mapbox

Needed:

- Dev token.
- Staging token.
- Production token.
- Domain restrictions.
- Billing/rate-limit details.

Official docs:

- Mapbox Search API: https://docs.mapbox.com/api/search/
- Mapbox GL JS API: https://docs.mapbox.com/mapbox-gl-js/api/

## 20.6 GST verification

Current endpoint:

```text
https://tallysolutions.com/wp-content/themes/tally/api/gstin-serach-api.php
```

Request:

```bash
curl --location 'https://tallysolutions.com/wp-content/themes/tally/api/gstin-serach-api.php' \
--header 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8' \
--data 'gstin=08AAKCC1470F1ZS'
```

Need confirmation:

- Commercial use allowed.
- Rate limits.
- SLA/reliability.
- Response examples.

Tally public GSTIN search page:

- https://tallysolutions.com/business-tools-templates/gstin-verification-search/

## 20.7 OpenAI API

Use for:

- Job screening.
- Skill graph generation.
- Custom skill mapping.
- Report triage.

Official docs:

- OpenAI API Docs: https://developers.openai.com/api/docs

## 20.8 Redis

Use for:

- OTP storage.
- Rate limiting.
- Session/refresh tracking.
- BullMQ queues.
- Credit cache.

Official docs:

- Redis Node.js client docs: https://redis.io/docs/latest/develop/clients/nodejs/

## 20.9 BullMQ

Use for:

- Matching queue.
- Notifications queue.
- Job lifecycle queue.
- Credit expiry queue.
- Report triage queue.
- Skill graph queue.

Official docs:

- BullMQ repeatable jobs: https://docs.bullmq.io/guide/jobs/repeatable

## 20.10 S3 / MinIO

Use for:

- Admin exports.
- Company logos if enabled.
- Uploaded files if enabled.

Official docs:

- MinIO JavaScript SDK: https://docs.min.io/aistor/developers/sdk/javascript/
- Amazon S3 API Reference: https://docs.aws.amazon.com/AmazonS3/latest/API/Type_API_Reference.html

## 20.11 Call and direct WhatsApp contact

Normal call button:

- No third-party API needed.
- Use `tel:+91XXXXXXXXXX`.

Employer-to-candidate WhatsApp click:

- No third-party API needed.
- Use `https://wa.me/<phone>?text=<encoded_message>`.

WhatsApp Business API is only needed for automated system-sent messages.

---

# 21. Background Jobs and Queues

Required queues:

- `matching.queue`
- `notifications.queue`
- `job-lifecycle.queue`
- `credits.queue`
- `reports.queue`
- `skill-graph.queue`

Required scheduled jobs:

- Run matching after job post.
- Run matching after seeker profile update.
- Auto-pause jobs after 15 days.
- Auto-close jobs after another 15 days.
- Reset free quota monthly.
- Expire credits daily.
- Send 30-day credit expiry warnings.
- Send notification digests.
- Process high-severity reports.
- Refresh skill equivalence graph.
- Recalculate employer response time badges.

Rules:

- Failed jobs retry.
- Jobs are idempotent.
- Queue workers run separately from API if needed.
- Cron schedules use IST where business time matters.

---

# 22. Database Indexes and Performance

Required indexes:

```sql
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_account_type ON users(account_type);
CREATE INDEX idx_seeker_profiles_location ON seeker_profiles USING GIST(location);
CREATE INDEX idx_jobs_location ON jobs USING GIST(location);
CREATE INDEX idx_jobs_status_published ON jobs(status, published_at);
CREATE UNIQUE INDEX idx_applications_job_seeker ON applications(job_id, seeker_id);
CREATE INDEX idx_applications_seeker_applied ON applications(seeker_id, applied_at);
CREATE INDEX idx_matched_candidates_job_score_distance ON matched_candidates(job_id, match_score, distance_meters);
CREATE INDEX idx_credit_packs_employer_fifo ON credit_packs(employer_id, purchased_at, expires_at);
CREATE INDEX idx_notifications_user_read_created ON notifications(user_id, read, created_at);
CREATE UNIQUE INDEX idx_employer_gst_number ON employer_gst(gst_number);
```

Performance tests:

- Job feed with 25,000 seekers and 3,000 jobs.
- Matching with 150,000 matched candidates.
- Candidate list pagination.
- Admin search.
- Dashboard metrics.
- Credit FIFO lookup.
- Notification unread count.

---

# 23. Security, Privacy and Compliance

## 23.1 Sensitive data rules

- Phone masked in profile.
- Candidate phone hidden until unlock.
- Employer cannot browse all seekers without jobs.
- Seeker other applications are private.
- Raw KYC documents are not stored in Worknrby.
- OTP, tokens, KYC data, and full phone numbers must not appear in logs.
- Production secrets must not be committed.

## 23.2 Auth security

- JWT secrets must come from environment variables.
- Admin auth separate from user auth.
- Failed admin logins rate-limited.
- Admin sessions expire after inactivity.
- Refresh token storage should be secure and revocable.

## 23.3 Rate limits

Rate-limit:

- OTP send.
- OTP verify.
- GST verify.
- KYC attempt.
- Apply.
- Unlock.
- Reports.
- Admin login.

## 23.4 Payments security

- Razorpay webhook signature verification required.
- Duplicate webhook idempotency required.
- Payment reconciliation audit-logged.

## 23.5 Admin security

- Every admin API enforces role-based access.
- Sensitive reveal requires reason.
- Audit logs immutable.
- Exports masked by default.

## 23.6 Legal/docs required before launch

- Privacy policy.
- Terms of service.
- Refund/credit policy.
- KYC consent text.
- User deletion policy.
- Employer terms.
- Jobseeker safety warning: Worknrby never asks jobseekers to pay employers.

---

# 24. API Coverage Requirements

Required API groups:

- Auth.
- Users.
- Seeker profile.
- Employer profile.
- GST.
- KYC.
- Jobs.
- Job feed.
- Saved jobs.
- Applications.
- Matching.
- Candidates.
- Credits.
- Payments.
- Reports.
- Notifications.
- Dashboard.
- Admin.
- Dummy data.
- Exports.

All APIs must:

- Enforce auth where needed.
- Enforce account type.
- Enforce admin role where needed.
- Return consistent error response.
- Validate input.
- Paginate lists.
- Avoid leaking sensitive fields.

Common error codes:

```text
ACCOUNT_TYPE_CONFLICT
OTP_RATE_LIMITED
OTP_INVALID
OTP_EXPIRED
GST_INVALID
GST_ALREADY_REGISTERED
GST_PROVIDER_UNAVAILABLE
KYC_DUPLICATE_IDENTITY
KYC_FAILED
JOB_NOT_ACTIVE
ALREADY_APPLIED
APPLICATION_COOLDOWN_ACTIVE
JOB_OUTSIDE_RADIUS
MATCH_SCORE_TOO_LOW
INSUFFICIENT_CREDITS
PAYMENT_FAILED
PAYMENT_SIGNATURE_INVALID
WEBHOOK_DUPLICATE
UNLOCK_ALREADY_DONE
CANDIDATE_SUSPENDED
EMPLOYER_SUSPENDED
OFFLINE_UNLOCK_BLOCKED
REPORT_DUPLICATE
INVALID_LOCATION
INVALID_SALARY
INVALID_SKILLS_COUNT
INVALID_CATEGORY_COUNT
TOKEN_EXPIRED
REFRESH_TOKEN_INVALID
USER_BANNED
FORBIDDEN_ROLE
```

---

# 25. Current Implementation Status

Based on the working summary, current project completion is approximately 70%.

## 25.1 Mostly complete

- Authentication.
- Account type selection/locking.
- User management.
- Job management.
- Matching.
- Applications.
- GST verification.
- In-app notifications.
- Reports/moderation.
- Admin dashboard.
- Web frontend pages.
- Prisma schema.
- Docker Compose.
- Seed scripts.

## 25.2 Incomplete/blocking

- Payments module is empty.
- Credits module is empty.
- Quality module is empty.
- Real SMS/OTP not integrated.
- OTP stored in memory.
- Redis not used properly.
- BullMQ not configured.
- WhatsApp Business API not integrated.
- KYC is mock only.
- File upload/MinIO unused.
- E2E tests missing.
- CI/CD missing or incomplete.
- Mobile app minimal and out of scope.

## 25.3 Known issue

- `URL.canParse` TypeError under Node.js v24.16.0.

Recommendation:

- Pin Node.js to LTS 22.
- Add `.nvmrc` with `22`.
- Add package engines: `node >=22 <23`.
- Replace direct `URL.canParse` usage with safe helper if needed.

---

# 26. Remaining Development Priority Order

1. Fix `URL.canParse` / Node version issue.
2. Remove mobile from active V1 scope.
3. Implement Credits module.
4. Implement Payments module + Razorpay webhook.
5. Move OTP storage/rate limits to Redis.
6. Add real SMS provider.
7. Configure BullMQ queues and scheduled jobs.
8. Complete WhatsApp automated notifications.
9. Decide/finish real KYC provider integration.
10. Implement Quality module or merge cleanly into Reports/Admin.
11. Add critical tests.
12. Add CI/CD and production hardening.
13. Finalize security/privacy/legal docs.
14. Production deployment.

---

# 27. Full Functionality Testing Checklist

## 27.1 Project setup

- Brand-new project named `worknrby`.
- No old code/state/logs/docs reused.
- Monorepo exists.
- Web app exists.
- API app exists.
- Admin panel exists.
- Shared packages exist.
- Docker Compose works.
- `.env.example` complete.
- No real secrets hard-coded.

## 27.2 Landing/account type

- Landing page opens.
- Shows Jobseeker and Employer.
- Account type required before signup.
- Account type fixed.
- Phone/email unique globally.
- Same phone/email cannot be both account types.
- Same account type routes to login.
- Different account type blocks signup.
- No role switching visible.
- Logout returns to landing.

## 27.3 Auth/OTP

- Phone validation works.
- OTP send works.
- OTP verify works.
- Resend timer works.
- Rate limit works.
- Redis stores OTP.
- OTP survives API restart while Redis runs.
- Tokens work.
- Logout works.
- Suspended/banned login blocked.

## 27.4 Jobseeker onboarding/profile

- Full onboarding works.
- Existing Jobseeker routes correctly.
- Existing Employer conflict blocked.
- Name validation.
- Location with browser geolocation.
- Mapbox fallback.
- Pin drag.
- Reverse geocode.
- Experience rules.
- Education.
- Skill category/skill limits.
- Custom skill mapping.
- Salary.
- Availability.
- Designation.
- Profile completion.
- Profile edits.
- Profile strength score.
- Actively Looking.
- Logout/delete.

## 27.5 KYC

- KYC gate appears before first apply.
- DigiLocker path.
- Photo ID + selfie path.
- Maybe later blocks apply.
- Retry limit.
- Duplicate hash blocked.
- Raw docs not stored.
- Success auto-applies.
- Admin review works.

## 27.6 Job feed/detail/saved/applications

- Feed filters.
- 4 km radius.
- Match score threshold.
- Already applied excluded.
- Sort order.
- Pagination.
- Job card fields.
- Freshness badge.
- Response badge.
- Salary remark.
- Detail skill breakdown.
- Save/unsave.
- Apply.
- Closed read-only.
- Applications statuses.
- Cooling limit.
- Category nudge.

## 27.7 Employer onboarding/profile/dashboard

- Employer onboarding works.
- GST verification works.
- GST conflicts blocked.
- Company alias.
- Contact name.
- Office location.
- Multiple locations.
- Free quota.
- Profile fields.
- Hiring history.
- Dashboard stats.
- Credit bar.
- Hiring checklist.
- Logout/delete.

## 27.8 Job posting/management

- Required fields.
- Autocomplete.
- Category auto-detect.
- Skill limits.
- Salary rules.
- Location linked to GST.
- Notes screening.
- AI screening outcomes.
- Immutable after publish.
- Job lifecycle.
- Pause/play/close.
- Repost.
- Duplicate detection.
- Cooldown.

## 27.9 Candidate management

- Applications tab.
- Matched tab.
- Partial profile free.
- Availability shown.
- Unlock works.
- Credit deducted.
- Full phone/name revealed.
- Call link works.
- WhatsApp link works.
- Contact logged.
- Hired/rejected/report works.

## 27.10 Credits/payments

- Free quota.
- Paid packs.
- FIFO deduction.
- Expiry.
- Warnings.
- Zero-credit auto-pause.
- Razorpay order.
- Checkout.
- Verify.
- Webhook.
- Duplicate webhook.
- Payment failure.
- Transaction history.
- Admin adjustment.

## 27.11 Matching

- Geo radius.
- Skill score.
- Skill graph.
- No per-match LLM.
- Salary comparison.
- Ranking.
- Matched candidates store.
- Re-run triggers.
- Actively Looking behavior.

## 27.12 Notifications

- In-app notifications.
- Unread count.
- Mark read/all read.
- WhatsApp automated sends.
- Digests.
- Quiet hours.
- Batching.
- Failure retry.
- Safety alert.

## 27.13 Quality/safety

- Job screening.
- Scam/MLM detection.
- Reports.
- AI triage.
- Health scores.
- Auto-suspend.
- Asked-for-money workflow.
- GST blacklist.
- False report restore.

## 27.14 Admin

- Admin login.
- Role-based access.
- Dashboard.
- User management.
- Jobseeker management.
- Employer management.
- GST management.
- Job moderation.
- Reports queue.
- Payments/credits.
- KYC review.
- Notifications.
- Dummy data.
- Audit logs.
- Exports.
- Settings.

## 27.15 Dummy data

- Seed counts.
- Jaipur bounds.
- Unique phone/email.
- Dummy markers.
- Batch ID.
- Clear script.
- Production protection.
- Performance acceptable.

## 27.16 Security/privacy

- Masking.
- No raw KYC storage.
- No sensitive logs.
- Rate limits.
- Secrets in env.
- Webhook signatures.
- Admin audit.
- Export masking.

## 27.17 Launch readiness

- Build works.
- API health check.
- Migrations.
- CI lint/typecheck/test/build.
- Swagger docs.
- Privacy policy.
- Terms.
- Support contact.
- Production credentials.
- Domain/SSL.
- Monitoring.
- Backup/restore.

---

# 28. Acceptance Criteria Summary

A final implementation is complete only when:

- All critical user flows pass.
- Payments and credits work end-to-end.
- OTP uses real provider + Redis.
- Queues run lifecycle/notification/credit jobs.
- Admin panel can handle safety, payments, credits, jobs, users, reports, GST, and audit logs.
- Dummy data supports Jaipur-scale tests.
- All critical edge cases are tested.
- No mobile app requirement blocks web launch.
- Security/privacy requirements are met.
- Production credentials and deployment are configured.

---

# 29. Final Definition of Done

Worknrby V1 Web App is done when:

1. Jobseeker can sign up, complete profile, verify KYC, browse nearby jobs, save jobs, apply, and track applications.
2. Employer can sign up, verify GST, add location, post jobs, view candidates, buy credits, unlock contacts, call/WhatsApp candidates, and mark outcomes.
3. Matching reliably returns nearby relevant jobs/candidates within 4 km and above 50% match.
4. Credits and payments are production-safe with Razorpay webhooks and FIFO deductions.
5. Admin can moderate jobs, users, reports, GST, payments, credits, KYC, notifications, dummy data, and audit logs.
6. Safety workflows work, especially “Employer asked for money”.
7. Notifications work through in-app and WhatsApp where required.
8. Background queues run scheduled jobs.
9. Test dataset runs at Jaipur launch scale.
10. Security, privacy, logging, and production secrets are handled correctly.
11. CI/CD, deployment, monitoring, backups, and documentation are ready.

---

# 30. Files and Documentation to Keep in Repository

Required docs:

```text
README.md
PROJECT_STATUS_REPORT.md
WORKNRBY_MASTER_REQUIREMENT.md
API_CONTRACTS.md
THIRD_PARTY_INTEGRATIONS.md
ADMIN_PANEL_REQUIREMENTS.md
TESTING_CHECKLIST.md
SECURITY_PRIVACY_COMPLIANCE.md
DEPLOYMENT_RUNBOOK.md
```

---

# End of Document
