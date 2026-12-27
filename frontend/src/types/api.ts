/* TypeScript interfaces for every payload described in docs/API.md */

export type Role = "PATIENT" | "DOCTOR" | "CENTER" | "ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED";
export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type Gender = "MALE" | "FEMALE" | "OTHER";
export type AppointmentStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type TestBookingStatus =
  | "BOOKED"
  | "SAMPLE_COLLECTED"
  | "REPORT_READY"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED";
export type RecordCategory =
  | "LAB_REPORT"
  | "PRESCRIPTION"
  | "IMAGING"
  | "DISCHARGE_SUMMARY"
  | "VACCINATION"
  | "OTHER";
export type AccessRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "REVOKED";
export type AccessRequestDecision = "APPROVED" | "REJECTED";
export type PermissionScope = "ALL" | "SPECIFIC";
export type SlotStatus = "AVAILABLE" | "BOOKED" | "CANCELLED";
export type NotificationType =
  | "APPOINTMENT_BOOKED"
  | "APPOINTMENT_CANCELLED"
  | "APPOINTMENT_REMINDER"
  | "APPOINTMENT_CONFIRMED"
  | "TEST_BOOKED"
  | "REPORT_READY"
  | "ACCESS_REQUESTED"
  | "ACCESS_GRANTED"
  | "ACCESS_DENIED"
  | "PRESCRIPTION_CREATED"
  | "FOLLOW_UP_DUE"
  | "ACCOUNT_VERIFIED"
  | "SYSTEM";

/* ---------- generic wrappers ---------- */

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorBody {
  timestamp?: string;
  status: number;
  error?: string;
  message: string;
  path?: string;
  details?: ApiErrorDetail[];
}

/* ---------- auth ---------- */

export interface User {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  emailVerified: boolean;
  status: AccountStatus;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface PatientProfile {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  bloodGroup?: string | null;
  address?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  allergies?: string | null;
  medicalHistory?: string | null;
}

export interface DoctorProfile {
  id?: string;
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  specialization?: string;
  qualifications?: string;
  experienceYears?: number;
  licenseNumber?: string;
  clinicName?: string | null;
  address?: string | null;
  city?: string | null;
  consultationFee?: number;
  bio?: string | null;
  verificationStatus?: VerificationStatus;
}

export interface CenterProfile {
  id?: string;
  userId?: string;
  centerName?: string;
  licenseNumber?: string;
  address?: string | null;
  city?: string | null;
  description?: string | null;
  phone?: string;
  email?: string;
  verificationStatus?: VerificationStatus;
}

export type AnyProfile = PatientProfile | DoctorProfile | CenterProfile;

export interface MeResponse {
  user: User;
  profile: AnyProfile | null;
}

export interface RegisterPayload {
  email: string;
  password: string;
  role: Extract<Role, "PATIENT" | "DOCTOR" | "CENTER">;
  firstName: string;
  lastName: string;
  phone: string;
  patient?: PatientProfile;
  doctor?: Partial<DoctorProfile>;
  center?: Partial<CenterProfile>;
}

export interface RegisterResponse {
  message: string;
  userId: string;
}

/* ---------- doctors ---------- */

export interface DoctorSummary {
  id: string;
  firstName: string;
  lastName: string;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  clinicName?: string | null;
  city?: string | null;
  consultationFee?: number;
  averageRating?: number;
  reviewCount?: number;
}

export interface DoctorDetail extends DoctorSummary {
  email?: string;
  phone?: string;
  address?: string | null;
  bio?: string | null;
  verificationStatus?: VerificationStatus;
  nextAvailableSlots?: string[];
}

export interface Slot {
  id: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  start?: string;
  end?: string;
  status?: SlotStatus;
}

export interface DoctorDashboard {
  todayAppointments: Appointment[];
  pendingAccessRequests: number;
  totalPatients: number;
  monthAppointments: number;
  upcoming: Appointment[];
  recentNotes: DoctorNote[];
}

/* ---------- appointments ---------- */

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  specialization: string;
  slotId: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason?: string | null;
  notes?: string | null;
  cancelNote?: string | null;
  createdAt: string;
}

export interface CreateAppointmentPayload {
  slotId: string;
  reason?: string;
}

export interface StatusPatchPayload {
  status: Exclude<AppointmentStatus, "SCHEDULED">;
  note?: string;
}

/* ---------- diagnostic centers ---------- */

export interface CenterSummary {
  id: string;
  centerName: string;
  city?: string | null;
  address?: string | null;
  description?: string | null;
  licenseNumber?: string;
}

export interface TestCategory {
  id: string;
  name: string;
  description?: string | null;
  testCount?: number;
}

export interface DiagnosticTest {
  id: string;
  categoryId?: string;
  categoryName?: string;
  name: string;
  code: string;
  price: number;
  durationMinutes?: number;
  preparationInstructions?: string | null;
  active: boolean;
}

export interface TestBooking {
  id: string;
  patientId: string;
  patientName: string;
  centerId: string;
  centerName: string;
  testId: string;
  testName: string;
  price: number;
  slotId: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: TestBookingStatus;
  notes?: string | null;
  reportAvailable: boolean;
  createdAt: string;
}

export interface CenterAnalytics {
  totalBookings: number;
  byStatus: Record<string, number>;
  revenue: number;
  monthSeries: { month: string; bookings: number; revenue: number }[];
  topTests: { name: string; count: number }[];
}

/* ---------- medical records ---------- */

export interface MedicalRecord {
  id: string;
  patientId: string;
  patientName: string;
  title: string;
  category: RecordCategory;
  description?: string | null;
  fileName: string;
  contentType: string;
  size: number;
  version: number;
  dateOccurred?: string | null;
  uploadedByName: string;
  createdAt: string;
}

export interface RecordVersion {
  version: number;
  size: number;
  contentType: string;
  createdAt: string;
  uploadedBy: string;
}

export interface DownloadUrl {
  url: string;
  expiresAt: string;
}

/* ---------- access control ---------- */

export interface AccessRequest {
  id: string;
  doctorId: string;
  doctorName: string;
  patientId: string;
  patientName: string;
  recordId?: string | null;
  recordTitle?: string | null;
  reason: string;
  status: AccessRequestStatus;
  createdAt: string;
  decidedAt?: string | null;
}

export interface AccessDecisionPayload {
  decision: AccessRequestDecision;
  recordIds?: string[];
  expiresAt?: string;
}

export interface Permission {
  id: string;
  doctorId: string;
  doctorName: string;
  scope: PermissionScope;
  recordIds?: string[] | null;
  grantedAt: string;
  expiresAt?: string | null;
  revokedAt?: string | null;
  status: string;
}

/* ---------- prescriptions ---------- */

export interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string | null;
}

export interface Prescription {
  id: string;
  appointmentId?: string | null;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  diagnosis: string;
  notes?: string | null;
  items: PrescriptionItem[];
  createdAt: string;
}

export interface CreatePrescriptionPayload {
  appointmentId?: string;
  patientId?: string;
  diagnosis: string;
  notes?: string;
  items: PrescriptionItem[];
}

/* ---------- patients ---------- */

export interface DoctorNote {
  id: string;
  doctorName: string;
  note: string;
  followUpDate?: string | null;
  createdAt: string;
}

export interface TimelineEvent {
  id?: string;
  type?: string;
  title?: string;
  description?: string;
  detail?: string;
  createdAt: string;
}

export interface PatientDashboard {
  upcomingAppointments: Appointment[];
  recentRecords: MedicalRecord[];
  activePrescriptions: number;
  unreadNotifications: number;
  pendingAccessRequests: number;
  nextFollowUp: { date: string; doctorName: string } | null;
}

/* ---------- notifications ---------- */

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

/* ---------- admin ---------- */

export interface AdminUser {
  id: string;
  email: string;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
  verificationStatus?: VerificationStatus;
  fullName: string;
  createdAt: string;
}

export interface VerificationItem {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: AccountStatus;
  verificationStatus: VerificationStatus;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  userId?: string | null;
  actorEmail?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface RecentActivity {
  at: string;
  action: string;
  actor: string;
  detail: string;
}

export interface AdminOverview {
  totalUsers: number;
  usersByRole: Record<string, number>;
  totalAppointments: number;
  appointmentsThisMonth: number;
  totalTestBookings: number;
  totalRecords: number;
  totalPrescriptions: number;
  pendingVerifications: number;
  recentActivity: RecentActivity[];
  activeUsers?: number;
  verifiedDoctors?: number;
  totalPatients?: number;
  totalDoctors?: number;
  totalCenters?: number;
  appointmentsToday?: number;
  upcomingAppointments?: number;
  completedAppointments?: number;
  pendingTestBookings?: number;
  completedTestBookings?: number;
  activeGrants?: number;
  totalNotifications?: number;
  unreadNotifications?: number;
}

export interface BookingsSeriesPoint {
  date: string;
  appointments: number;
  testBookings: number;
}

export interface SystemSettings {
  maintenanceMode: boolean;
  slotReminderHours: number;
  registrationOpen: boolean;
}

/* ---------- misc ---------- */

export interface MessageResponse {
  message: string;
}

export interface CountResponse {
  count: number;
}
