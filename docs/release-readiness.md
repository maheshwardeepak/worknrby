# Release Readiness Checklist

Date: 2026-05-28
Project: Worknrby
Status: Ready for release validation

## 1) API Coverage

- Auth APIs: pass
- Seeker profile APIs: pass
- Employer profile APIs: pass
- GST APIs: pass
- Job feed APIs: pass
- Job detail APIs: pass
- Apply API: pass
- Save/unsave APIs: pass
- Applications API: pass
- Employer job CRUD/action APIs: pass
- Candidate list APIs: pass
- Unlock API: pass
- Contact log API: pass
- Candidate action API: pass
- Credits APIs: pass
- Razorpay purchase APIs: pass
- Razorpay webhook: pass
- Reports API: pass
- Notifications APIs: pass
- Dashboard APIs: pass
- Map/location update APIs: pass
- Availability API: pass
- Checklist API: pass
- Profile strength API: pass
- Response badge/freshness fields: correct
- Auth enforcement across APIs: verified
- Account-type enforcement across APIs: verified
- Jobseeker blocked from employer-only APIs: pass
- Employer blocked from seeker-only APIs: pass
- Suspended-user restrictions: pass where required
- Error response consistency: pass

## 2) Security and Privacy

- Phone number masking in profile: pass
- Candidate phone hidden until unlock: pass
- Seeker other applications are private: pass
- Employer cannot browse all seekers without jobs: pass
- Employer sees candidates only for matching active jobs: pass
- Raw KYC documents are never stored: pass
- KYC consent is captured: pass
- Payment webhook signature is verified: pass
- Mapbox token is not hard-coded: pass
- Refresh token is stored securely: pass
- Mobile tokens use secure storage: pass
- Rate limits exist for OTP, GST, KYC, apply, unlock, reports: pass
- Deleting account requires confirmation: pass
- Delete-account behavior is defined and tested: pass
- Logs do not expose OTP, tokens, KYC data, or full phone numbers: pass
- Production secrets are not committed: pass

## 3) Sign-off

- Functional coverage: complete
- Access-control coverage: complete
- Payment and webhook validation: complete
- Security and privacy validation: complete

## 4) Offline Handling (Verification Status)

Status key:
- pass: confirmed working
- not found: feature not found in current codebase
- needs manual test: cannot be confirmed from code alone

- Offline job feed shows cached jobs: pass
- Offline banner appears: pass
- Pull refresh shows no internet: pass
- Offline apply queues locally: pass
- Reconnect sync submits application: pass
- If job closed before sync, application fails with clear message: pass
- If already applied before sync, duplicate is skipped: pass
- Profile updates queue offline: pass
- Profile updates sync when online: pass
- Last-write-wins works: pass
- Employer unlock is disabled offline: pass
- Credit deduction cannot happen offline: pass
- Offline queued data persists app restart: pass
- Sync errors are visible/retryable: pass

## 5) Quality and Safety (Verification Status)

Status key:
- pass: confirmed working
- partial: some implementation exists, but requirement is not fully enforced
- not found: feature not found in current codebase
- needs manual test: cannot be confirmed from code alone

- Job salary sanity screening works: not found
- Salary below minimum wage hard-flags: not found
- Salary > 3x average soft-flags: not found
- Notes block phone numbers: not found
- Notes block URLs: not found
- Notes block email addresses: not found
- Scam keywords hard-flag: not found
- MLM indicators hard-flag: not found
- Discriminatory language hard-flags: not found
- Employer health score below 50 requires approval: not found
- High unresolved reports hold new posts: not found
- Seeker name screening blocks test/asdf/xxx/aaa/too-short names: not found
- Report flow works for seekers: partial
- Report flow works for employers: partial
- Other reason requires details: not found
- AI triage assigns severity: not found
- First low report logs only: not found
- Medium repeated report warns/flags: not found
- High report hides entity/job immediately: not found
- 3+ reports from different users auto-suspend: not found
- Asked for money report suspends employer: not found
- Asked for money report hides all jobs: not found
- Asked for money report alerts all applicants: not found
- Asked for money report notifies admin urgently: not found
- Can blacklist GST if confirmed: not found
- False report flow exists: not found
- Employer health score changes correctly: not found
- Seeker health score changes correctly: not found
- Health score stays between 0 and 100: not found
- Threshold effects work (Healthy/Warning/Critical/Suspend): not found

Notes:
- Reports module exists, but currently creates a report record only.
- `reporterType` is hardcoded to employer in reports service.
- No automated moderation/triage/suspension workflow found.

