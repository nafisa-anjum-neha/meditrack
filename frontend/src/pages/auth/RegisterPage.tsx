import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { toast } from "sonner";
import { ArrowRight, MailCheck } from "lucide-react";
import { useRegister } from "../../hooks/useAuth";
import { applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { BD_CITIES, BD_PHONE_PLACEHOLDER } from "../../lib/bd";
import {
  registerResolver,
  type CenterSectionValues,
  type DoctorSectionValues,
  type PatientSectionValues,
  type RegisterFormValues,
} from "../../lib/schemas";
import type { RegisterPayload, Role } from "../../types/api";
import { AuthLayout } from "./AuthLayout";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Textarea } from "../../components/ui/input";

const ROLE_TABS: { value: Extract<Role, "PATIENT" | "DOCTOR" | "CENTER">; label: string }[] = [
  { value: "PATIENT", label: "Patient" },
  { value: "DOCTOR", label: "Doctor" },
  { value: "CENTER", label: "Diagnostic Center" },
];

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegister();
  const [role, setRole] = useState<Extract<Role, "PATIENT" | "DOCTOR" | "CENTER">>("PATIENT");
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: registerResolver(role),
    defaultValues: {
      email: "",
      password: "",
      role: "PATIENT",
      firstName: "",
      lastName: "",
      phone: "",
      patient: { dateOfBirth: "", gender: "MALE" },
      doctor: { experienceYears: 0, consultationFee: 0 },
      center: {},
    },
  });

  /* Resolver follows the active tab; clear stale errors from other sections. */
  useEffect(() => {
    setValue("role", role);
    clearErrors();
  }, [role, setValue, clearErrors]);

  function buildPayload(values: RegisterFormValues): RegisterPayload {
    const base = {
      email: values.email,
      password: values.password,
      role: values.role,
      firstName: values.firstName,
      lastName: values.lastName,
      phone: values.phone,
    };
    if (values.role === "PATIENT" && values.patient) {
      return { ...base, patient: values.patient as PatientSectionValues };
    }
    if (values.role === "DOCTOR" && values.doctor) {
      return { ...base, doctor: values.doctor as DoctorSectionValues };
    }
    return { ...base, center: (values.center ?? {}) as CenterSectionValues };
  }

  async function onSubmit(values: RegisterFormValues): Promise<void> {
    setFormError("");
    try {
      await registerMutation.mutateAsync(buildPayload(values));
      setCreated(true);
      toast.success("Account created — check your email to verify");
    } catch (error) {
      const message = applyApiErrors<RegisterFormValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  if (created) {
    return (
      <AuthLayout
        title="Almost there"
        subtitle="We've sent a verification email to your inbox."
      >
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <MailCheck className="size-6" />
            </div>
            <p className="text-sm text-muted-foreground">
              Open the link in that email (or paste the token on the verification page) to activate
              your account.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => navigate("/verify-email")}>
                Enter token
              </Button>
              <Button onClick={() => navigate("/login")}>
                Continue to sign in <ArrowRight />
              </Button>
            </div>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join MediTrack as a patient, doctor or diagnostic center."
      footer={
        <>
          Already registered?{" "}
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <datalist id="bd-cities">
          {BD_CITIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <Tabs value={role} onValueChange={(value) => setRole(value as typeof role)}>
          <TabsList className="grid w-full grid-cols-3">
            {ROLE_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <FormError message={formError} />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField htmlFor="firstName" label="First name" error={errors.firstName?.message} required>
            <Input id="firstName" autoComplete="given-name" placeholder="Jane" {...register("firstName")} />
          </FormField>
          <FormField htmlFor="lastName" label="Last name" error={errors.lastName?.message} required>
            <Input id="lastName" autoComplete="family-name" placeholder="Doe" {...register("lastName")} />
          </FormField>
        </div>

        <FormField htmlFor="email" label="Email" error={errors.email?.message} required>
          <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField htmlFor="phone" label="Phone" error={errors.phone?.message} required>
            <Input id="phone" type="tel" autoComplete="tel" placeholder={BD_PHONE_PLACEHOLDER} {...register("phone")} />
          </FormField>
          <FormField
            htmlFor="password"
            label="Password"
            error={errors.password?.message}
            required
            hint="Minimum 8 characters"
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              {...register("password")}
            />
          </FormField>
        </div>

        {/* ---------------- Patient ---------------- */}
        {role === "PATIENT" && (
          <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-medium">Patient details</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="patient.dateOfBirth"
                label="Date of birth"
                error={errors.patient?.dateOfBirth?.message}
                required
              >
                <Input
                  id="patient.dateOfBirth"
                  type="date"
                  {...register("patient.dateOfBirth")}
                />
              </FormField>
              <FormField label="Gender" error={errors.patient?.gender?.message} required>
                <Controller
                  control={control}
                  name="patient.gender"
                  render={({ field }) => (
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger id="patient.gender" aria-label="Gender">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        {GENDERS.map((g) => (
                          <SelectItem key={g.value} value={g.value}>
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField htmlFor="patient.bloodGroup" label="Blood group" error={errors.patient?.bloodGroup?.message}>
                <Input id="patient.bloodGroup" placeholder="O+" {...register("patient.bloodGroup")} />
              </FormField>
              <FormField
                htmlFor="patient.address"
                label="Address"
                error={errors.patient?.address?.message}
              >
                <Input id="patient.address" placeholder="Street, city" {...register("patient.address")} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="patient.emergencyContactName"
                label="Emergency contact"
                error={errors.patient?.emergencyContactName?.message}
              >
                <Input
                  id="patient.emergencyContactName"
                  placeholder="Full name"
                  {...register("patient.emergencyContactName")}
                />
              </FormField>
              <FormField
                htmlFor="patient.emergencyContactPhone"
                label="Emergency phone"
                error={errors.patient?.emergencyContactPhone?.message}
              >
                <Input
                  id="patient.emergencyContactPhone"
                  type="tel"
                  placeholder={BD_PHONE_PLACEHOLDER}
                  {...register("patient.emergencyContactPhone")}
                />
              </FormField>
            </div>
            <FormField
              htmlFor="patient.allergies"
              label="Allergies"
              error={errors.patient?.allergies?.message}
              hint="Optional — helps doctors treat you safely"
            >
              <Textarea id="patient.allergies" rows={2} placeholder="Penicillin, pollen…" {...register("patient.allergies")} />
            </FormField>
            <FormField
              htmlFor="patient.medicalHistory"
              label="Medical history"
              error={errors.patient?.medicalHistory?.message}
            >
              <Textarea
                id="patient.medicalHistory"
                rows={2}
                placeholder="Previous conditions, surgeries…"
                {...register("patient.medicalHistory")}
              />
            </FormField>
          </div>
        )}

        {/* ---------------- Doctor ---------------- */}
        {role === "DOCTOR" && (
          <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-medium">Professional details</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="doctor.specialization"
                label="Specialization"
                error={errors.doctor?.specialization?.message}
                required
              >
                <Input id="doctor.specialization" placeholder="Cardiology" {...register("doctor.specialization")} />
              </FormField>
              <FormField
                htmlFor="doctor.qualifications"
                label="Qualifications"
                error={errors.doctor?.qualifications?.message}
                required
                hint="e.g. MBBS, MD"
              >
                <Input id="doctor.qualifications" placeholder="MBBS, MD" {...register("doctor.qualifications")} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="doctor.experienceYears"
                label="Experience (years)"
                error={errors.doctor?.experienceYears?.message}
                required
              >
                <Input
                  id="doctor.experienceYears"
                  type="number"
                  min={0}
                  {...register("doctor.experienceYears")}
                />
              </FormField>
              <FormField
                htmlFor="doctor.consultationFee"
                label="Consultation fee (BDT)"
                error={errors.doctor?.consultationFee?.message}
                required
              >
                <Input
                  id="doctor.consultationFee"
                  type="number"
                  min={0}
                  step="0.01"
                  {...register("doctor.consultationFee")}
                />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="doctor.licenseNumber"
                label="License number"
                error={errors.doctor?.licenseNumber?.message}
                required
              >
                <Input id="doctor.licenseNumber" placeholder="MD-123456" {...register("doctor.licenseNumber")} />
              </FormField>
              <FormField htmlFor="doctor.clinicName" label="Clinic name" error={errors.doctor?.clinicName?.message}>
                <Input id="doctor.clinicName" placeholder="City Heart Clinic" {...register("doctor.clinicName")} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField htmlFor="doctor.city" label="City" error={errors.doctor?.city?.message}>
                <Input id="doctor.city" placeholder="Dhaka" list="bd-cities" {...register("doctor.city")} />
              </FormField>
              <FormField htmlFor="doctor.address" label="Address" error={errors.doctor?.address?.message}>
                <Input id="doctor.address" placeholder="Street, city" {...register("doctor.address")} />
              </FormField>
            </div>
            <FormField htmlFor="doctor.bio" label="Bio" error={errors.doctor?.bio?.message}>
              <Textarea
                id="doctor.bio"
                rows={3}
                placeholder="A short introduction shown to patients…"
                {...register("doctor.bio")}
              />
            </FormField>
            <p className="text-xs text-muted-foreground">
              Doctor accounts are verified by an admin before appearing in search results.
            </p>
          </div>
        )}

        {/* ---------------- Center ---------------- */}
        {role === "CENTER" && (
          <div className="space-y-4 rounded-2xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-medium">Center details</p>
            <FormField htmlFor="center.centerName" label="Center name" error={errors.center?.centerName?.message} required>
              <Input id="center.centerName" placeholder="Acme Diagnostics" {...register("center.centerName")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                htmlFor="center.licenseNumber"
                label="License number"
                error={errors.center?.licenseNumber?.message}
                required
              >
                <Input id="center.licenseNumber" placeholder="LAB-98765" {...register("center.licenseNumber")} />
              </FormField>
              <FormField htmlFor="center.city" label="City" error={errors.center?.city?.message}>
                <Input id="center.city" placeholder="Dhaka" list="bd-cities" {...register("center.city")} />
              </FormField>
            </div>
            <FormField htmlFor="center.address" label="Address" error={errors.center?.address?.message}>
              <Input id="center.address" placeholder="Street, city" {...register("center.address")} />
            </FormField>
            <FormField htmlFor="center.description" label="Description" error={errors.center?.description?.message}>
              <Textarea
                id="center.description"
                rows={3}
                placeholder="What your center offers…"
                {...register("center.description")}
              />
            </FormField>
            <p className="text-xs text-muted-foreground">
              Diagnostic centers are verified by an admin before accepting bookings.
            </p>
          </div>
        )}

        <Button type="submit" className="w-full" size="lg" loading={isSubmitting || registerMutation.isPending}>
          Create account <ArrowRight />
        </Button>
      </form>
    </AuthLayout>
  );
}
