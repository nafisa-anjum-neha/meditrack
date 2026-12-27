# MediTrack API Contract (v1)

Base URL: `/api` — All authenticated requests use `Authorization: Bearer <accessToken>`.
Content type: `application/json` unless noted (file upload = `multipart/form-data`).

## Conventions

### Pagination
List endpoints accept `page` (0-based, default 0), `size` (default 20, max 100), plus endpoint-specific filters.
Response wrapper:

```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0, "last": true }
```

### Errors
Non-2xx responses use:

```json
{
  "timestamp": "2026-12-26T12:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/auth/register",
  "details": [{ "field": "email", "message": "must be a well-formed email address" }]
}
```

`details` omitted when not applicable. Common statuses: 400 validation, 401 unauthenticated,
403 forbidden, 404 not found, 409 conflict (e.g. slot already booked), 422 business rule,
429 rate limited.

### Enums
- `Role`: `PATIENT` | `DOCTOR` | `CENTER` | `ADMIN`
- `AccountStatus`: `ACTIVE` | `SUSPENDED`
- `VerificationStatus`: `PENDING` | `APPROVED` | `REJECTED`
- `AppointmentStatus`: `SCHEDULED` | `COMPLETED` | `CANCELLED` | `NO_SHOW`
- `TestBookingStatus`: `BOOKED` | `SAMPLE_COLLECTED` | `REPORT_READY` | `COMPLETED` | `CANCELLED` | `REJECTED`
- `RecordCategory`: `LAB_REPORT` | `PRESCRIPTION` | `IMAGING` | `DISCHARGE_SUMMARY` | `VACCINATION` | `OTHER`
- `AccessRequestStatus`: `PENDING` | `APPROVED` | `REJECTED` | `EXPIRED` | `REVOKED`
- `NotificationType`: `APPOINTMENT_BOOKED` | `APPOINTMENT_CANCELLED` | `APPOINTMENT_REMINDER` | `APPOINTMENT_CONFIRMED` | `TEST_BOOKED` | `REPORT_READY` | `ACCESS_REQUESTED` | `ACCESS_GRANTED` | `ACCESS_DENIED` | `PRESCRIPTION_CREATED` | `FOLLOW_UP_DUE` | `ACCOUNT_VERIFIED` | `SYSTEM`

---

## 1. Auth (`/api/auth`)

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/register` | public | see below | `201 {message, userId}` |
| POST | `/login` | public | `{email, password}` | `200 TokenResponse` |
| POST | `/refresh` | public | `{refreshToken}` | `200 TokenResponse` (rotation) |
| POST | `/logout` | public | `{refreshToken}` | `204` |
| POST | `/verify-email` | public | `{token}` | `200 {message}` |
| POST | `/resend-verification` | public | `{email}` | `202 {message}` |
| POST | `/forgot-password` | public | `{email}` | `202 {message}` |
| POST | `/reset-password` | public | `{token, newPassword}` | `200 {message}` |
| GET | `/me` | authenticated | – | `200 MeResponse` |

`TokenResponse`:
```json
{
  "accessToken": "jwt...",
  "refreshToken": "opaque-token...",
  "expiresIn": 900,
  "user": { "id": "uuid", "email": "a@b.c", "role": "PATIENT", "firstName": "Jane", "lastName": "Doe", "emailVerified": true, "status": "ACTIVE" }
}
```

`MeResponse` = `user` + `profile` object (shape depends on role: patient profile, doctor profile, center profile; may be `null` if not yet completed).

`register` body (role determines profile shape):
```json
{
  "email": "string", "password": "string (min 8)", "role": "PATIENT|DOCTOR|CENTER",
  "firstName": "string", "lastName": "string", "phone": "string",
  "patient": { "dateOfBirth": "YYYY-MM-DD", "gender": "MALE|FEMALE|OTHER", "bloodGroup": "string?",
                "address": "string?", "emergencyContactName": "string?", "emergencyContactPhone": "string?",
                "allergies": "string?", "medicalHistory": "string?" },
  "doctor":  { "specialization": "string", "qualifications": "string", "experienceYears": 0,
                "licenseNumber": "string", "clinicName": "string?", "address": "string?", "city": "string?",
                "consultationFee": 0.00, "bio": "string?" },
  "center":  { "centerName": "string", "licenseNumber": "string", "address": "string?",
                "city": "string?", "description": "string?" }
}
```
Top-level `firstName`/`lastName`/`phone` are always required. `patient`/`doctor`/`center` required iff role matches. Doctors and centers start `verificationStatus=PENDING` and are hidden from public listings until `APPROVED`.

Rate limited: login/register/forgot-password (5 req/min/IP → 429).

## 2. Patients (`/api/patients`)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/me` | PATIENT | patient profile |
| PUT | `/me` | PATIENT | updated profile |
| GET | `/me/dashboard` | PATIENT | `PatientDashboard` |
| GET | `/{id}` | self / doctor-with-access / ADMIN | patient profile (restricted fields hidden for doctors without access) |
| GET | `/{id}/notes` | self / doctor / ADMIN | page of doctor notes (`{id, doctorName, note, followUpDate, createdAt}`) |
| POST | `/{id}/notes` | DOCTOR | create note `{note, followUpDate?}` → notifies patient |
| GET | `/{id}/timeline` | self / doctor-with-access / ADMIN | page of merged activity events |

`PatientDashboard`:
```json
{ "upcomingAppointments": [Appointment], "recentRecords": [MedicalRecordMeta],
  "activePrescriptions": 0, "unreadNotifications": 0, "pendingAccessRequests": 0,
  "nextFollowUp": {"date": "YYYY-MM-DD", "doctorName": "string"} | null }
```

## 3. Doctors (`/api/doctors`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/` | any authenticated | filters: `search`, `specialization`, `city`, `page`, `size` → verified doctors only |
| GET | `/{id}` | any authenticated | detail + `nextAvailableSlots: ["ISO datetime"]` |
| GET | `/{id}/slots` | any authenticated | filter `from`/`to` (ISO date, default today..+30d) → available slots |
| GET | `/me` | DOCTOR | own profile |
| PUT | `/me` | DOCTOR | update profile |
| GET | `/me/dashboard` | DOCTOR | `{todayAppointments, pendingAccessRequests, totalPatients, monthAppointments, upcoming: [Appointment], recentNotes}` |
| GET | `/me/slots` | DOCTOR | own slots, filter `date`, `status` |
| POST | `/me/slots` | DOCTOR | `{date: "YYYY-MM-DD", startTime: "HH:mm", endTime: "HH:mm", slotMinutes: 30}` → creates available slots (409 if overlapping existing non-cancelled slot) |
| DELETE | `/me/slots/{id}` | DOCTOR | only `AVAILABLE` slots → 204; 409 if booked |
| GET | `/specializations` | any authenticated | distinct list of strings |

Doctor summary: `{id, firstName, lastName, specialization, qualifications, experienceYears, clinicName, city, consultationFee, averageRating?, reviewCount?}` (rating optional/future — omit if not implemented).

## 4. Appointments (`/api/appointments`)

| Method | Path | Auth | Body/Notes |
|---|---|---|---|
| POST | `/` | PATIENT | `{slotId, reason?}` → `201 Appointment`; `409` if slot taken (double-booking prevention) |
| GET | `/` | any authenticated | role-scoped (patient→own, doctor→own, admin→all); filters `status`, `from`, `to`, `page` |
| GET | `/{id}` | participant or ADMIN | |
| PATCH | `/{id}/status` | participant/ADMIN | `{status: COMPLETED\|CANCELLED\|NO_SHOW, note?}`; CANCELLED frees the slot |
| PATCH | `/{id}/reschedule` | patient or doctor | `{slotId}` → 409 if target taken; old slot freed |

`Appointment`:
```json
{ "id": "uuid", "patientId": "uuid", "patientName": "Jane Doe", "doctorId": "uuid",
  "doctorName": "Dr. Smith", "specialization": "Cardiology", "slotId": "uuid",
  "startTime": "2026-12-27T09:30:00Z", "endTime": "2026-12-27T10:00:00Z",
  "status": "SCHEDULED", "reason": "string", "notes": "string?", "cancelNote": "string?",
  "createdAt": "ISO" }
```

## 5. Diagnostic Centers (`/api/centers`)

Public/browse (any authenticated):
| GET | `/` | filters `search`, `city`, `page` → approved centers |
| GET | `/{id}` | center detail |
| GET | `/{id}/tests` | filters `category`, `search` → active tests |

Center management (CENTER role, own center):
| GET | `/me`, PUT | `/me` | profile |
| GET/POST | `/me/categories` | list/create `{name, description?}` |
| DELETE | `/me/categories/{id}` | 409 if tests exist |
| GET/POST | `/me/tests` | list/create `{categoryId, name, code, price, durationMinutes, preparationInstructions?, active}` |
| PUT/DELETE | `/me/tests/{id}` | update/remove |
| GET/POST | `/me/slots` | list/create `{date, startTime, endTime, slotMinutes: 60}` (same semantics as doctor slots) |
| DELETE | `/me/slots/{id}` | only if AVAILABLE |
| GET | `/me/bookings` | filters `status`, `page` |
| PATCH | `/me/bookings/{id}/status` | `{status: SAMPLE_COLLECTED\|REPORT_READY\|COMPLETED\|REJECTED, note?}` (REPORT_READY → upload report: multipart `reportFile` optional here, or use records upload for the center) |
| POST | `/me/bookings/{id}/report` | multipart `file` (PDF/image) → stores in MinIO, notifies patient, sets status REPORT_READY |
| GET | `/me/analytics` | `{totalBookings, byStatus: {status: count}, revenue, monthSeries: [{month, bookings, revenue}], topTests: [{name, count}]}` |

Test bookings (PATIENT):
| POST | `/api/test-bookings` | `{testId, slotId, notes?}` → 201; 409 if slot taken |
| GET | `/api/test-bookings` | role-scoped, filters `status`, `page` |
| GET | `/{id}` | detail |
| PATCH | `/{id}/cancel` | patient cancel → status CANCELLED, slot freed |

`TestBooking`:
```json
{ "id": "uuid", "patientId": "uuid", "patientName": "string", "centerId": "uuid",
  "centerName": "string", "testId": "uuid", "testName": "string", "price": 49.99,
  "slotId": "uuid", "scheduledStart": "ISO", "scheduledEnd": "ISO",
  "status": "BOOKED", "notes": "string?", "reportAvailable": false, "createdAt": "ISO" }
```

## 6. Medical Records (`/api/records`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/` | PATIENT | multipart: `file` (pdf/png/jpg/jpeg/dicom? → pdf,image), `title`, `category`, `description?`, `dateOccurred? (YYYY-MM-DD)` → `201 MedicalRecord` |
| GET | `/` | PATIENT (own) / ADMIN (all) | filters `search`, `category`, `page` |
| GET | `/{id}` | owner / doctor-with-permission / ADMIN | metadata |
| GET | `/{id}/download` | owner / doctor-with-permission / ADMIN | `{url, expiresAt}` presigned MinIO URL (10 min) |
| POST | `/{id}/versions` | owner | multipart `file` → new version |
| GET | `/{id}/versions` | owner / permitted doctor / ADMIN | `[{version, size, contentType, createdAt, uploadedBy}]` |
| DELETE | `/{id}` | owner | soft delete |
| GET | `/shared-with-me` | DOCTOR | records of patients who granted access |

`MedicalRecord`:
```json
{ "id": "uuid", "patientId": "uuid", "patientName": "string", "title": "string",
  "category": "LAB_REPORT", "description": "string?", "fileName": "string",
  "contentType": "application/pdf", "size": 12345, "version": 1,
  "dateOccurred": "YYYY-MM-DD", "uploadedByName": "string", "createdAt": "ISO" }
```

File rules: max 25 MB; content types `application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `image/dicom`(+`application/dicom`); extension+MIME sniff validated; stored under `records/{patientId}/{uuid}` in bucket `meditrack-records` (private).

## 7. Access Control (`/api/access-requests`, `/api/permissions`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/access-requests` | DOCTOR | `{patientId, recordId?, reason}` → PENDING; notifies patient |
| GET | `/api/access-requests` | any authenticated | role-scoped: doctor→sent, patient→received, admin→all; filter `status` |
| PATCH | `/api/access-requests/{id}` | PATIENT (receiver) | `{decision: APPROVED\|REJECTED, recordIds?: [uuid], expiresAt?: ISO}` → APPROVED creates permission (scope: all patient records if `recordIds` omitted) |
| GET | `/api/permissions` | PATIENT | own granted permissions: `{id, doctorId, doctorName, scope: ALL\|SPECIFIC, recordIds, grantedAt, expiresAt, revokedAt, status}` |
| DELETE | `/api/permissions/{id}` | PATIENT | revoke → 204; notifies doctor |

Access is evaluated on every record/note/prescription read: permission must exist, not revoked, not expired.

## 8. Prescriptions (`/api/prescriptions`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/` | DOCTOR | `{appointmentId, diagnosis, notes?, items:[{medicineName, dosage, frequency, duration, instructions?}]}` → 201; patient notified |
| GET | `/` | role-scoped (patient own / doctor own authored / admin all); filter `patientId` (doctor w/ access) |
| GET | `/{id}` | participant or permitted |
| GET | `/{id}/pdf` | participant or permitted | `application/pdf` (OpenHTMLtoPDF, branded layout) |
| GET | `/patient/{patientId}` | DOCTOR with access / ADMIN | list for patient |

`Prescription`: `{id, appointmentId?, patientId, patientName, doctorId, doctorName, diagnosis, notes?, items: [{medicineName, dosage, frequency, duration, instructions?}], createdAt}`

## 9. Notifications (`/api/notifications`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/` | authenticated | filters `unreadOnly=true`, `page` → newest first |
| GET | `/unread-count` | authenticated | `{count}` |
| POST | `/{id}/read` | authenticated (owner) | 204 |
| POST | `/read-all` | authenticated | 204 |
| GET | `/stream` | authenticated | SSE (`text/event-stream`); event `notification` with `Notification` JSON; heartbeat every 25s |

`Notification`: `{id, type, title, message, link?, read: bool, createdAt}`

Emails: sent by background scheduler from the same outbox (dev → Mailpit at http://localhost:8025).

## 10. Admin (`/api/admin`)

All require `ADMIN`.

| Method | Path | Notes |
|---|---|---|
| GET | `/users` | filters `role`, `status`, `search`, `page` → user summaries `{id, email, role, status, emailVerified, verificationStatus?, fullName, createdAt}` |
| PATCH | `/users/{id}/status` | `{status: ACTIVE\|SUSPENDED}` (suspend revokes refresh tokens; cannot suspend self) |
| GET | `/verifications` | filters `role` (DOCTOR\|CENTER), `status` → pending queue |
| PATCH | `/verifications/{userId}` | `{status: APPROVED\|REJECTED, reason?}` → notifies user |
| GET | `/audit-logs` | filters `action`, `userId`, `page` |
| GET | `/analytics/overview` | `{totalUsers, usersByRole: {role: n}, totalAppointments, appointmentsThisMonth, totalTestBookings, totalRecords, totalPrescriptions, pendingVerifications, recentActivity: [{at, action, actor, detail}]}` |
| GET | `/analytics/bookings` | `?days=30` → `[{date, appointments, testBookings}]` |
| GET/PUT | `/settings` | platform key/value config: `{maintenanceMode: false, slotReminderHours: 24, registrationOpen: true}` (stored in `system_settings`) |

## 11. System

- `GET /actuator/health` — liveness/readiness (db, redis, minio indicators)
- `GET /v3/api-docs`, `/swagger-ui.html` — OpenAPI 3 (springdoc)
- `GET /api/dev/seeds` — no; seeding is automatic (see README)

---

## Auth / token semantics

- Access JWT: HS256, 15 min, claims: `sub` (userId), `email`, `role`, `status`. Secret from `APP_JWT_SECRET`.
- Refresh token: opaque 256-bit, 7 days, SHA-256 hashed at rest, single-use with **rotation**: refresh marks old token `REUSED` (reuse detection → revoke entire user token family + 401).
- Frontend stores access token in memory + refresh token in `localStorage` (documented tradeoff), axios interceptor auto-refreshes once on 401.
- Suspended accounts: JWT filter rejects `status != ACTIVE` → 401/403.

## Rate limits (Redis fixed-window)

- `/api/auth/login`, `/register`, `/forgot-password`: 5/min per IP
- `/api/auth/refresh`: 30/min per IP
- Other API: 300/min per user (light) — enforced only on auth endpoints for now.
