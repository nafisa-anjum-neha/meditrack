import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useVerifyEmail } from "../../hooks/useAuth";
import { errorMessage } from "../../lib/api";
import { verifyEmailSchema, type VerifyEmailValues } from "../../lib/schemas";
import { AuthLayout } from "./AuthLayout";
import { Button } from "../../components/ui/button";
import { FormError, FormField } from "../../components/ui/form-field";
import { Input } from "../../components/ui/input";
import { Card, CardContent } from "../../components/ui/card";
import { BadgeCheck, MailCheck } from "lucide-react";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";
  const navigate = useNavigate();
  const verify = useVerifyEmail();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<VerifyEmailValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: { token: tokenFromUrl },
  });

  async function onSubmit(values: VerifyEmailValues): Promise<void> {
    try {
      const result = await verify.mutateAsync({ token: values.token });
      toast.success(result.message || "Email verified");
      navigate("/login", { replace: true });
    } catch (error) {
      const message = errorMessage(error);
      setError("token", { type: "server", message });
    }
  }

  if (verify.isSuccess) {
    return (
      <AuthLayout title="Email verified" subtitle="Your account is ready to use.">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <MailCheck className="size-6" />
            </div>
            <p className="text-sm text-muted-foreground">
              You can now sign in with your credentials.
            </p>
            <Button onClick={() => navigate("/login")}>Continue to sign in</Button>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Paste the token from your verification email to activate your account."
      footer={
        <>
          Wrong page?{" "}
          <Link to="/login" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            Back to sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormError message={errors.token?.message} />
        <FormField htmlFor="token" label="Verification token" error={errors.token?.message} required>
          <Input
            id="token"
            placeholder={tokenFromUrl ? "Token detected from link" : "Paste your token"}
            {...register("token")}
          />
        </FormField>
        <Button type="submit" className="w-full" size="lg" loading={verify.isPending}>
          <BadgeCheck /> Verify email
        </Button>
      </form>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Tokens expire shortly after delivery — request a fresh one from the sign-in page if needed.
      </p>
    </AuthLayout>
  );
}
