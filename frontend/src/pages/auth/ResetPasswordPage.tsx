import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";
import { useResetPassword } from "../../hooks/useAuth";
import { applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { resetPasswordSchema, type ResetPasswordValues } from "../../lib/schemas";
import { AuthLayout } from "./AuthLayout";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const navigate = useNavigate();
  const reset = useResetPassword();
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit(values: ResetPasswordValues): Promise<void> {
    setFormError("");
    try {
      const result = await reset.mutateAsync({ token, newPassword: values.password });
      toast.success(result.message || "Password updated");
      setDone(true);
    } catch (error) {
      const message = applyApiErrors<ResetPasswordValues>(error, setError);
      setFormError(message || errorMessage(error));
    }
  }

  if (!token) {
    return (
      <AuthLayout title="Reset link invalid" subtitle="This reset link is missing its token.">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <KeyRound className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Request a fresh link and try again.
            </p>
            <Button onClick={() => navigate("/forgot-password")}>Request new link</Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" subtitle="You can now sign in with your new password.">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">Your password has been changed.</p>
            <Button onClick={() => navigate("/login")}>Continue to sign in</Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something memorable — at least 8 characters."
      footer={
        <>
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Back to sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormError message={formError} />
        <FormField htmlFor="password" label="New password" error={errors.password?.message} required>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            {...register("password")}
          />
        </FormField>
        <FormField htmlFor="confirm" label="Confirm password" error={errors.confirm?.message} required>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            {...register("confirm")}
          />
        </FormField>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
