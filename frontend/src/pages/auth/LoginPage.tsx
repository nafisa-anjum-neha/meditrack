import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth, applyApiErrors } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { loginSchema, type LoginValues } from "../../lib/schemas";
import { AuthLayout } from "./AuthLayout";
import { Button } from "../../components/ui/button";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get("next") || "/app/dashboard";
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, next, navigate]);

  async function onSubmit(values: LoginValues): Promise<void> {
    setFormError("");
    try {
      await login(values.email, values.password);
      navigate(next, { replace: true });
    } catch (error) {
      const fieldMessage = applyApiErrors<LoginValues>(error, setError);
      setFormError(fieldMessage || errorMessage(error));
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your MediTrack account."
      footer={
        <>
          Don't have an account?{" "}
          <Link to="/register" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Create one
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
        <FormField
          htmlFor="password"
          label="Password"
          error={errors.password?.message}
          required
          hint={
            <Link
              to="/forgot-password"
              className="font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              Forgot password?
            </Link>
          }
        >
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register("password")}
          />
        </FormField>
        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
