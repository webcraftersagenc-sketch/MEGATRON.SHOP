import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useConvexAuth, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { toast } from "sonner";
import { z } from "zod";
import { CheckCircle2, Eye, EyeOff, Info, KeyRound, Mail } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { errorMessage } from "@/lib/utils";
import { LogoMark } from "@/components/layout/Logo";
import { Alert, Button, Field, Input } from "@/components/ui";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="hero-glow flex min-h-[calc(100dvh-70px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px] animate-fade-up">
        <div className="card p-7 sm:p-9">
          <Link to="/" className="mb-6 flex justify-center" aria-label="MEGATRON.SHOP home">
            <LogoMark size={84} />
          </Link>
          <h1 className="text-2xl font-black tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
        {footer && <p className="mt-5 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}

function PasswordInput({ id, value, onChange, autoComplete }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="pr-11" required />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-bg" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function useRedirectWhenSignedIn() {
  const { isAuthenticated } = useConvexAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get("next");
  const explicitNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  const safeNext = explicitNext ?? "/account";
  // Role comes from the server (admin.access reads profiles.role); it only decides where to land.
  // The admin pages and every admin function still check the role on the server.
  const access = useQuery(api.admin.access, isAuthenticated ? {} : "skip");
  useEffect(() => {
    if (!isAuthenticated) return;
    if (explicitNext) {
      navigate(explicitNext, { replace: true });
      return;
    }
    if (access === undefined) return; // wait for the role before choosing a landing page
    const staff = access.role === "admin" || access.role === "staff";
    navigate(staff ? "/admin" : "/account", { replace: true });
  }, [isAuthenticated, navigate, explicitNext, access]);
  return safeNext;
}

export function Login() {
  useSeo({ title: "Sign in", noindex: true });
  const next = useRedirectWhenSignedIn();
  const { signIn } = useAuthActions();
  const settings = useQuery(api.catalog.publicSettings);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn("password", { email: email.trim().toLowerCase(), password, flow: "signIn" });
      toast.success("Welcome back!");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to track your orders and checkout faster." footer={<>New to MEGATRON.SHOP? <Link to={`/register${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} />
        </Field>
        <div className="flex justify-end">
          {settings?.emailEnabled ? (
            <Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Forgot password?</Link>
          ) : (
            <Link to="/forgot-password" className="text-sm text-muted hover:underline">Forgot password?</Link>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
      </form>
    </AuthShell>
  );
}

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name"),
    email: z.string().trim().email("Enter a valid email"),
    password: z.string().min(8, "At least 8 characters").regex(/[A-Za-z]/, "Include a letter").regex(/\d/, "Include a number"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

export function Register() {
  useSeo({ title: "Create account", noindex: true });
  const next = useRedirectWhenSignedIn();
  const { signIn } = useAuthActions();
  const [v, setV] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState<"form" | "verify">("form");
  const [code, setCode] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(v);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setBusy(true);
    setError("");
    try {
      const res = await signIn("password", { email: parsed.data.email.toLowerCase(), password: parsed.data.password, name: parsed.data.name, flow: "signUp" });
      if (res.signingIn) toast.success("Account created — welcome!");
      else setStep("verify"); // email verification enabled: a code was emailed
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn("password", { email: v.email.trim().toLowerCase(), code: code.trim(), flow: "email-verification" });
      toast.success("Email verified — welcome!");
    } catch (err) {
      setError(errorMessage(err) || "Invalid or expired code");
    } finally {
      setBusy(false);
    }
  };

  if (step === "verify")
    return (
      <AuthShell title="Check your email" subtitle={`We sent an 8-digit code to ${v.email}.`}>
        <form onSubmit={verify} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label="Verification code" htmlFor="code">
            <Input id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} className="text-center text-lg tracking-[0.4em]" required />
          </Field>
          <Button type="submit" size="lg" className="w-full" loading={busy} icon={Mail}>Verify email</Button>
          <button type="button" onClick={() => setStep("form")} className="w-full text-sm text-muted hover:underline">Use a different email</button>
        </form>
      </AuthShell>
    );

  const f = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value })) });
  return (
    <AuthShell title="Create your account" subtitle="Track orders, receive deliveries and get support." footer={<>Already have an account? <Link to={`/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Full name" error={errors.name} htmlFor="name">
          <Input id="name" autoComplete="name" {...f("name")} />
        </Field>
        <Field label="Email" error={errors.email} htmlFor="email">
          <Input id="email" type="email" autoComplete="email" {...f("email")} />
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters with letters and numbers" htmlFor="password">
          <PasswordInput id="password" autoComplete="new-password" value={v.password} onChange={(x) => setV((s) => ({ ...s, password: x }))} />
        </Field>
        <Field label="Confirm password" error={errors.confirm} htmlFor="confirm">
          <PasswordInput id="confirm" autoComplete="new-password" value={v.confirm} onChange={(x) => setV((s) => ({ ...s, confirm: x }))} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Create account</Button>
        <p className="text-center text-xs text-muted">By creating an account you agree to our <Link to="/terms" className="underline">terms</Link>.</p>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  useSeo({ title: "Reset password", noindex: true });
  const settings = useQuery(api.catalog.publicSettings);
  const { signIn } = useAuthActions();
  const navigate = useNavigate();
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (settings && !settings.emailEnabled)
    return (
      <AuthShell title="Reset password" subtitle="Password reset by email is not enabled on this store yet.">
        <Alert tone="info" icon={Info} title="Need help accessing your account?">
          Contact our support team on WhatsApp or by email and we'll help you recover your account.
        </Alert>
        <Link to="/support" className="mt-5 block text-center text-sm font-semibold text-primary hover:underline">Go to Support</Link>
      </AuthShell>
    );

  const requestCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn("password", { email: email.trim().toLowerCase(), flow: "reset" });
      setStep("code");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn("password", { email: email.trim().toLowerCase(), code: code.trim(), newPassword: password, flow: "reset-verification" });
      setStep("done");
      toast.success("Password updated");
      setTimeout(() => navigate("/account"), 800);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset password" subtitle={step === "email" ? "Enter your email and we'll send you a reset code." : step === "code" ? `Enter the code sent to ${email} and choose a new password.` : "All set!"} footer={<Link to="/login" className="font-semibold text-primary hover:underline">Back to sign in</Link>}>
      {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
      {step === "email" && (
        <form onSubmit={requestCode} className="space-y-4">
          <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Button type="submit" size="lg" className="w-full" loading={busy} icon={Mail}>Send reset code</Button>
        </form>
      )}
      {step === "code" && (
        <form onSubmit={reset} className="space-y-4">
          <Field label="Reset code" htmlFor="code"><Input id="code" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} required /></Field>
          <Field label="New password" hint="At least 8 characters with letters and numbers" htmlFor="np"><PasswordInput id="np" autoComplete="new-password" value={password} onChange={setPassword} /></Field>
          <Button type="submit" size="lg" className="w-full" loading={busy} icon={KeyRound}>Update password</Button>
        </form>
      )}
      {step === "done" && (
        <div className="flex flex-col items-center py-4 text-center">
          <CheckCircle2 className="size-12 text-success" />
          <p className="mt-3 font-semibold">Your password has been updated.</p>
        </div>
      )}
    </AuthShell>
  );
}
