import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useForgotPassword } from "../../hooks/useAuth";
import { applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { forgotPasswordSchema, type ForgotPasswordValues } from "../../lib/schemas";
import { AuthLayout } from "./AuthLayout";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";

export function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordValues): Promise<void> {
    setFormError("");
    try {
      await forgot.mutateAsync(values);
      setSentTo(values.email);
    } catch (error) {
      const message = applyApiErrors<ForgotPasswordValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your inbox" subtitle="Password reset instructions are on the way.">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <MailCheck className="size-6" />
            </div>
            <p className="text-sm text-muted-foreground">
              If an account exists for <span className="font-medium text-foreground">{sentTo}</span>,
              we've sent a reset link. Check your spam folder too.
            </p>
            <Link
              to="/login"
              className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              Back to sign in
            </Link>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a reset link."
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormError message={formError} />
        <FormField htmlFor="email" label="Email" error={errors.email?.message} required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...register("email")}
          />
        </FormField>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
