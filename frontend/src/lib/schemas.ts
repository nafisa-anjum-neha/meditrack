import { z } from "zod";
import type { Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Role } from "../types/api";

/* ------------------------------------------------------------------ */
/* Shared field schemas                                                */
/* ------------------------------------------------------------------ */

export const emailField = z.email("Enter a valid email address");
export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Password is required"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailField });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ password: passwordField, confirm: z.string().min(1, "Confirm your password") })
  .refine((values) => values.password === values.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({ token: z.string().min(1, "Token is required") });
export type VerifyEmailValues = z.infer<typeof verifyEmailSchema>;

/* ------------------------------------------------------------------ */
/* Registration — schema is rebuilt for the active role tab            */
/* ------------------------------------------------------------------ */

const genderEnum = z.enum(["MALE", "FEMALE", "OTHER"]);

export const patientSectionSchema = z.object({
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: genderEnum,
  bloodGroup: z.string().optional(),
  address: z.string().max(300, "Too long").optional(),
  emergencyContactName: z.string().max(120, "Too long").optional(),
  emergencyContactPhone: z.string().max(40, "Too long").optional(),
  allergies: z.string().max(1000, "Too long").optional(),
  medicalHistory: z.string().max(2000, "Too long").optional(),
});

export const doctorSectionSchema = z.object({
  specialization: z.string().min(2, "Specialization is required"),
  qualifications: z.string().min(2, "Qualifications are required"),
  experienceYears: z.coerce
    .number({ error: "Experience is required" })
    .int("Whole years required")
    .min(0, "Cannot be negative")
    .max(80, "That seems too high"),
  licenseNumber: z.string().min(3, "License number is required"),
  clinicName: z.string().max(160, "Too long").optional(),
  address: z.string().max(300, "Too long").optional(),
  city: z.string().max(120, "Too long").optional(),
  consultationFee: z.coerce.number().min(0, "Cannot be negative").default(0),
  bio: z.string().max(1500, "Too long").optional(),
});

export const centerSectionSchema = z.object({
  centerName: z.string().min(2, "Center name is required"),
  licenseNumber: z.string().min(3, "License number is required"),
  address: z.string().max(300, "Too long").optional(),
  city: z.string().max(120, "Too long").optional(),
  description: z.string().max(1500, "Too long").optional(),
});

export const registerBaseSchema = z.object({
  email: emailField,
  password: passwordField,
  role: z.enum(["PATIENT", "DOCTOR", "CENTER"]),
  firstName: z.string().min(1, "First name is required").max(80, "Too long"),
  lastName: z.string().min(1, "Last name is required").max(80, "Too long"),
  phone: z.string().min(7, "Enter a valid phone number").max(30, "Too long"),
});

export type PatientSectionValues = z.infer<typeof patientSectionSchema>;
export type DoctorSectionValues = z.infer<typeof doctorSectionSchema>;
export type CenterSectionValues = z.infer<typeof centerSectionSchema>;
export type RegisterBaseValues = z.infer<typeof registerBaseSchema>;

export interface RegisterFormValues extends RegisterBaseValues {
  patient?: PatientSectionValues;
  doctor?: DoctorSectionValues;
  center?: CenterSectionValues;
}

/**
 * The active role's profile section becomes required; the others stay
 * optional so values survive tab switches.
 */
export function buildRegisterSchema(role: Role) {
  const base = registerBaseSchema;
  return role === "PATIENT"
    ? base.extend({ patient: patientSectionSchema })
    : role === "DOCTOR"
      ? base.extend({ doctor: doctorSectionSchema })
      : base.extend({ center: centerSectionSchema });
}

/**
 * Zod resolver bound to the dynamic register schema. The cast is required
 * because the schema's shape changes with the active role tab while the form
 * keeps a single `RegisterFormValues` shape.
 */
export function registerResolver(role: Role): Resolver<RegisterFormValues> {
  return zodResolver(buildRegisterSchema(role)) as unknown as Resolver<RegisterFormValues>;
}

/* ------------------------------------------------------------------ */
/* Profile editing                                                     */
/* ------------------------------------------------------------------ */

export const patientProfileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().min(7, "Enter a valid phone number"),
  dateOfBirth: z.string().optional(),
  gender: genderEnum.optional().or(z.literal("")),
  bloodGroup: z.string().optional(),
  address: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  allergies: z.string().optional(),
  medicalHistory: z.string().optional(),
});
export type PatientProfileValues = z.infer<typeof patientProfileSchema>;

export const doctorProfileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().min(7, "Enter a valid phone number"),
  specialization: z.string().min(2, "Specialization is required"),
  qualifications: z.string().min(2, "Qualifications are required"),
  experienceYears: z.coerce.number().int("Whole years required").min(0).max(80),
  licenseNumber: z.string().min(3, "License number is required"),
  clinicName: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  consultationFee: z.coerce.number().min(0),
  bio: z.string().optional(),
});
export type DoctorProfileValues = z.infer<typeof doctorProfileSchema>;

export const centerProfileSchema = z.object({
  centerName: z.string().min(2, "Center name is required"),
  licenseNumber: z.string().min(3, "License number is required"),
  phone: z.string().min(7, "Enter a valid phone number"),
  address: z.string().optional(),
  city: z.string().optional(),
  description: z.string().optional(),
});
export type CenterProfileValues = z.infer<typeof centerProfileSchema>;

/**
 * Resolvers bound to profile schemas. The cast aligns zod's input/output
 * types (coerce + optional fields) with react-hook-form's single value type.
 */
export const patientProfileResolver = zodResolver(
  patientProfileSchema,
) as unknown as Resolver<PatientProfileValues>;

export const doctorProfileResolver = zodResolver(
  doctorProfileSchema,
) as unknown as Resolver<DoctorProfileValues>;

export const centerProfileResolver = zodResolver(
  centerProfileSchema,
) as unknown as Resolver<CenterProfileValues>;
