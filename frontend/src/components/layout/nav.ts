import {
  BadgeCheck,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ClipboardList,
  Clock,
  FlaskConical,
  FolderOpen,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Pill,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "../../types/api";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra path prefixes that should keep this item highlighted. */
  match?: string[];
}

/** Role-aware primary navigation, shared by the sidebar and command palette. */
export const NAV: Record<Role, NavItem[]> = {
  PATIENT: [
    { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/find-doctors", label: "Find doctors", icon: Stethoscope, match: ["/app/doctors"] },
    { to: "/app/appointments", label: "Appointments", icon: CalendarDays },
    { to: "/app/records", label: "Medical records", icon: FolderOpen },
    { to: "/app/prescriptions", label: "Prescriptions", icon: Pill },
    { to: "/app/test-bookings", label: "Test bookings", icon: FlaskConical },
    { to: "/app/centers", label: "Diagnostic centers", icon: Building2 },
    { to: "/app/access-requests", label: "Access requests", icon: ShieldCheck },
    { to: "/app/notifications", label: "Notifications", icon: Bell },
  ],
  DOCTOR: [
    { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/patients", label: "Patients", icon: Users, match: ["/app/patients"] },
    { to: "/app/appointments", label: "Appointments", icon: CalendarDays },
    { to: "/app/availability", label: "Availability", icon: Clock },
    { to: "/app/prescriptions", label: "Prescriptions", icon: Pill },
    { to: "/app/access-requests", label: "Access requests", icon: ShieldCheck },
    { to: "/app/notifications", label: "Notifications", icon: Bell },
  ],
  CENTER: [
    { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/catalog", label: "Test catalog", icon: ListChecks },
    { to: "/app/slots", label: "Collection slots", icon: Clock },
    { to: "/app/bookings", label: "Bookings", icon: ClipboardList },
    { to: "/app/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/app/notifications", label: "Notifications", icon: Bell },
  ],
  ADMIN: [
    { to: "/app/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/users", label: "Users", icon: Users },
    { to: "/app/verifications", label: "Verifications", icon: BadgeCheck },
    { to: "/app/analytics", label: "Analytics", icon: LineChart },
    { to: "/app/audit-logs", label: "Audit logs", icon: ScrollText },
    { to: "/app/settings", label: "Settings", icon: Settings },
    { to: "/app/notifications", label: "Notifications", icon: Bell },
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  CENTER: "Diagnostic Center",
  ADMIN: "Administrator",
};
