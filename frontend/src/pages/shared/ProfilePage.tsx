import { useState, type ReactNode } from "react";
import { useForm, Controller } from "react-hook-form";
import { useAuth, applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { BD_PHONE_PLACEHOLDER } from "../../lib/bd";
import {
  centerProfileResolver,
  doctorProfileResolver,
  patientProfileResolver,
  type CenterProfileValues,
  type DoctorProfileValues,
  type PatientProfileValues,
} from "../../lib/schemas";
import {
  useCenterProfile,
  useUpdateCenterProfile,
} from "../../hooks/useCenters";
import {
  useDoctorProfile,
  useUpdateDoctorProfile,
} from "../../hooks/useDoctors";
import {
  usePatientProfile,
  useUpdatePatientProfile,
} from "../../hooks/usePatients";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { ErrorState } from "../../components/ui/error-state";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input, Textarea } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Separator } from "../../components/ui/separator";
import { FormSkeleton } from "../../components/ui/skeleton";
import { ROLE_LABEL } from "../../components/layout/nav";
import type { CenterProfile, DoctorProfile, PatientProfile } from "../../types/api";

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

/* ------------------------------------------------------------------ */
/* Patient                                                             */
/* ------------------------------------------------------------------ */

function PatientEditor({ initial, userFirst, userLast, userPhone }: { initial: PatientProfile; userFirst: string; userLast: string; userPhone: string }) {
  const update = useUpdatePatientProfile();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<PatientProfileValues>({
    resolver: patientProfileResolver,
    defaultValues: {
      firstName: initial.firstName ?? userFirst,
      lastName: initial.lastName ?? userLast,
      phone: initial.phone ?? userPhone,
      dateOfBirth: initial.dateOfBirth ?? "",
      gender: initial.gender ?? "",
      bloodGroup: initial.bloodGroup ?? "",
      address: initial.address ?? "",
      emergencyContactName: initial.emergencyContactName ?? "",
      emergencyContactPhone: initial.emergencyContactPhone ?? "",
      allergies: initial.allergies ?? "",
      medicalHistory: initial.medicalHistory ?? "",
    },
  });

  async function onSubmit(values: PatientProfileValues): Promise<void> {
    setFormError("");
    try {
      await update.mutateAsync({
        ...values,
        gender: values.gender && values.gender.length > 0 ? values.gender : undefined,
      });
    } catch (error) {
      const message = applyApiErrors<PatientProfileValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="p-first" label="First name" error={errors.firstName?.message} required>
          <Input id="p-first" {...register("firstName")} />
        </FormField>
        <FormField htmlFor="p-last" label="Last name" error={errors.lastName?.message} required>
          <Input id="p-last" {...register("lastName")} />
        </FormField>
        <FormField htmlFor="p-phone" label="Phone" error={errors.phone?.message} required>
          <Input id="p-phone" type="tel" placeholder={BD_PHONE_PLACEHOLDER} {...register("phone")} />
        </FormField>
        <FormField htmlFor="p-dob" label="Date of birth" error={errors.dateOfBirth?.message}>
          <Input id="p-dob" type="date" {...register("dateOfBirth")} />
        </FormField>
        <FormField label="Gender" error={errors.gender?.message}>
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value || undefined} onValueChange={field.onChange}>
                <SelectTrigger id="p-gender" aria-label="Gender">
                  <SelectValue placeholder="Select…" />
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
        <FormField htmlFor="p-blood" label="Blood group" error={errors.bloodGroup?.message}>
          <Input id="p-blood" placeholder="O+" {...register("bloodGroup")} />
        </FormField>
      </div>
      <FormField htmlFor="p-address" label="Address" error={errors.address?.message}>
        <Input id="p-address" {...register("address")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="p-ec-name" label="Emergency contact" error={errors.emergencyContactName?.message}>
          <Input id="p-ec-name" {...register("emergencyContactName")} />
        </FormField>
        <FormField htmlFor="p-ec-phone" label="Emergency phone" error={errors.emergencyContactPhone?.message}>
          <Input id="p-ec-phone" type="tel" placeholder={BD_PHONE_PLACEHOLDER} {...register("emergencyContactPhone")} />
        </FormField>
      </div>
      <FormField htmlFor="p-allergies" label="Allergies" error={errors.allergies?.message}>
        <Textarea id="p-allergies" rows={2} {...register("allergies")} />
      </FormField>
      <FormField htmlFor="p-history" label="Medical history" error={errors.medicalHistory?.message}>
        <Textarea id="p-history" rows={3} {...register("medicalHistory")} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Doctor                                                              */
/* ------------------------------------------------------------------ */

function DoctorEditor({ initial, userFirst, userLast, userPhone }: { initial: DoctorProfile; userFirst: string; userLast: string; userPhone: string }) {
  const update = useUpdateDoctorProfile();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<DoctorProfileValues>({
    resolver: doctorProfileResolver,
    defaultValues: {
      firstName: initial.firstName ?? userFirst,
      lastName: initial.lastName ?? userLast,
      phone: initial.phone ?? userPhone,
      specialization: initial.specialization ?? "",
      qualifications: initial.qualifications ?? "",
      experienceYears: initial.experienceYears ?? 0,
      licenseNumber: initial.licenseNumber ?? "",
      clinicName: initial.clinicName ?? "",
      address: initial.address ?? "",
      city: initial.city ?? "",
      consultationFee: initial.consultationFee ?? 0,
      bio: initial.bio ?? "",
    },
  });

  async function onSubmit(values: DoctorProfileValues): Promise<void> {
    setFormError("");
    try {
      await update.mutateAsync(values);
    } catch (error) {
      const message = applyApiErrors<DoctorProfileValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="d-first" label="First name" error={errors.firstName?.message} required>
          <Input id="d-first" {...register("firstName")} />
        </FormField>
        <FormField htmlFor="d-last" label="Last name" error={errors.lastName?.message} required>
          <Input id="d-last" {...register("lastName")} />
        </FormField>
        <FormField htmlFor="d-phone" label="Phone" error={errors.phone?.message} required>
          <Input id="d-phone" type="tel" placeholder={BD_PHONE_PLACEHOLDER} {...register("phone")} />
        </FormField>
        <FormField htmlFor="d-spec" label="Specialization" error={errors.specialization?.message} required>
          <Input id="d-spec" {...register("specialization")} />
        </FormField>
        <FormField htmlFor="d-qual" label="Qualifications" error={errors.qualifications?.message} required>
          <Input id="d-qual" placeholder="MBBS, MD" {...register("qualifications")} />
        </FormField>
        <FormField htmlFor="d-exp" label="Experience (years)" error={errors.experienceYears?.message} required>
          <Input id="d-exp" type="number" min={0} {...register("experienceYears")} />
        </FormField>
        <FormField htmlFor="d-license" label="License number" error={errors.licenseNumber?.message} required>
          <Input id="d-license" {...register("licenseNumber")} />
        </FormField>
        <FormField htmlFor="d-fee" label="Consultation fee (BDT)" error={errors.consultationFee?.message} required>
          <Input id="d-fee" type="number" min={0} step="0.01" {...register("consultationFee")} />
        </FormField>
        <FormField htmlFor="d-clinic" label="Clinic name" error={errors.clinicName?.message}>
          <Input id="d-clinic" {...register("clinicName")} />
        </FormField>
        <FormField htmlFor="d-city" label="City" error={errors.city?.message}>
          <Input id="d-city" {...register("city")} />
        </FormField>
      </div>
      <FormField htmlFor="d-address" label="Address" error={errors.address?.message}>
        <Input id="d-address" {...register("address")} />
      </FormField>
      <FormField htmlFor="d-bio" label="Bio" error={errors.bio?.message}>
        <Textarea id="d-bio" rows={4} placeholder="Shown to patients on your profile…" {...register("bio")} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Center                                                              */
/* ------------------------------------------------------------------ */

function CenterEditor({ initial }: { initial: CenterProfile }) {
  const update = useUpdateCenterProfile();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CenterProfileValues>({
    resolver: centerProfileResolver,
    defaultValues: {
      centerName: initial.centerName ?? "",
      licenseNumber: initial.licenseNumber ?? "",
      phone: initial.phone ?? "",
      address: initial.address ?? "",
      city: initial.city ?? "",
      description: initial.description ?? "",
    },
  });

  async function onSubmit(values: CenterProfileValues): Promise<void> {
    setFormError("");
    try {
      await update.mutateAsync(values);
    } catch (error) {
      const message = applyApiErrors<CenterProfileValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField htmlFor="c-name" label="Center name" error={errors.centerName?.message} required>
          <Input id="c-name" {...register("centerName")} />
        </FormField>
        <FormField htmlFor="c-license" label="License number" error={errors.licenseNumber?.message} required>
          <Input id="c-license" {...register("licenseNumber")} />
        </FormField>
        <FormField htmlFor="c-phone" label="Phone" error={errors.phone?.message} required>
          <Input id="c-phone" type="tel" placeholder={BD_PHONE_PLACEHOLDER} {...register("phone")} />
        </FormField>
        <FormField htmlFor="c-city" label="City" error={errors.city?.message}>
          <Input id="c-city" {...register("city")} />
        </FormField>
      </div>
      <FormField htmlFor="c-address" label="Address" error={errors.address?.message}>
        <Input id="c-address" {...register("address")} />
      </FormField>
      <FormField htmlFor="c-desc" label="Description" error={errors.description?.message}>
        <Textarea id="c-desc" rows={4} {...register("description")} />
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" loading={update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function AccountCard() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Account</CardTitle>
        <CardDescription>Your sign-in identity on MediTrack.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Name</span>
          <span className="font-medium">{user.firstName} {user.lastName}</span>
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Email</span>
          <span className="font-medium">{user.email}</span>
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Role</span>
          <Badge>{ROLE_LABEL[user.role]}</Badge>
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Email verified</span>
          <Badge variant={user.emailVerified ? "success" : "warning"}>
            {user.emailVerified ? "Verified" : "Not verified"}
          </Badge>
        </div>
        <Separator />
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Status</span>
          <Badge variant={user.status === "ACTIVE" ? "success" : "destructive"}>{user.status}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const patient = usePatientProfile();
  const doctor = useDoctorProfile();
  const center = useCenterProfile();

  if (!user) return null;

  const role = user.role;
  const title = "Profile";
  const description = "Keep your details up to date.";

  let body: ReactNode = null;

  if (role === "PATIENT") {
    if (patient.isLoading) body = <FormSkeleton fields={6} />;
    else if (patient.error)
      body = (
        <ErrorState
          message={patient.error instanceof Error ? patient.error.message : "Could not load profile."}
          onRetry={() => void patient.refetch()}
        />
      );
    else
      body = (
        <PatientEditor
          initial={patient.data ?? {}}
          userFirst={user.firstName}
          userLast={user.lastName}
          userPhone=""
        />
      );
  } else if (role === "DOCTOR") {
    if (doctor.isLoading) body = <FormSkeleton fields={6} />;
    else if (doctor.error)
      body = (
        <ErrorState
          message={doctor.error instanceof Error ? doctor.error.message : "Could not load profile."}
          onRetry={() => void doctor.refetch()}
        />
      );
    else
      body = (
        <DoctorEditor
          initial={doctor.data ?? {}}
          userFirst={user.firstName}
          userLast={user.lastName}
          userPhone=""
        />
      );
  } else if (role === "CENTER") {
    if (center.isLoading) body = <FormSkeleton fields={6} />;
    else if (center.error)
      body = (
        <ErrorState
          message={center.error instanceof Error ? center.error.message : "Could not load profile."}
          onRetry={() => void center.refetch()}
        />
      );
    else body = <CenterEditor initial={center.data ?? {}} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{ROLE_LABEL[role]} profile</CardTitle>
              <CardDescription>
                {role === "ADMIN"
                  ? "Administrator accounts are managed by the platform."
                  : "These details are visible to your care team where relevant."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {role === "ADMIN" ? (
                <p className="text-sm text-muted-foreground">
                  Your administrator account has no editable profile record. Contact platform support
                  to change account-level details.
                </p>
              ) : (
                body
              )}
            </CardContent>
          </Card>
        </div>
        <AccountCard />
      </div>
    </div>
  );
}
