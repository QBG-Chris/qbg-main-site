"use client";

import Image from "next/image";
import Link from "next/link";
import { type FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import createClient, { authConfigured as configured } from "@/app/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorText } from "@/lib/auth-messages";
import { passwordError, passwordGuidance } from "@/lib/salon/password";

export default function SignInPage() {
  const [activeTab, setActiveTab] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState<{ text: string; success?: boolean } | null>(null);
  /** The address that can't sign in until it's confirmed. */
  const [unconfirmed, setUnconfirmed] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = useMemo(() => (configured ? createClient() : null), []);

  function switchTab(tab: "signin" | "signup") {
    setActiveTab(tab);
    setNotice(null);
    setUnconfirmed("");
    setPassword("");
    setConfirmPassword("");
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setNotice(null);
    setUnconfirmed("");
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error?.code === "email_not_confirmed") {
        setUnconfirmed(email.trim());
        setNotice({ text: `Confirm ${email.trim()} first. Open the link we emailed you, then sign in.` });
        return;
      }
      if (error) throw error;
      router.replace(getReturnPath());
    } catch (error) {
      setNotice({ text: authErrorText(error, "Couldn’t sign in. Check your connection and try again.") });
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    if (!supabase) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: unconfirmed });
      if (error) throw error;
      setNotice({
        text: `We sent a new link to ${unconfirmed}. Older ones no longer work.`,
        success: true,
      });
    } catch (error) {
      setNotice({ text: authErrorText(error, "Couldn’t send the email. Check your connection and try again.") });
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const invalid = passwordError(new FormData(event.currentTarget));
    if (invalid) {
      setNotice({ text: invalid });
      return;
    }
    setNotice(null);
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      if (error) throw error;
      if (data.session) {
        router.replace(getReturnPath());
        return;
      }
      // Signing in is next either way, so go there with the address filled in.
      switchTab("signin");
      // Supabase answers a sign-up for a confirmed address like any other, but without
      // identities, and doesn't email it.
      if (data.user?.identities?.length === 0) {
        setNotice({
          text: `${email.trim()} already has an account. Sign in with its password, which is the same one as in BlendIQ, or reset it.`,
        });
      } else {
        setUnconfirmed(email.trim());
        setNotice({
          text: `We sent a link to ${email.trim()}. Open it to confirm your account, then sign in.`,
          success: true,
        });
      }
    } catch (error) {
      setNotice({
        text: authErrorText(error, "Couldn’t create your account. Check your connection and try again."),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto max-w-md rounded-3xl border-primary/10 bg-card/90 py-6 sm:p-4 shadow-xl shadow-primary/5">
        <CardHeader className="justify-items-center text-center">
          <Image
            src="/icon1.png"
            alt=""
            width={80}
            height={80}
            className="size-20 object-contain dark:hidden"
          />
          <Image
            src="/QBG_Logo_White.png"
            alt=""
            width={80}
            height={80}
            className="hidden size-20 object-contain dark:block"
          />
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome to QBG</h1>
          <CardDescription>
            {activeTab === "signin"
              ? "Sign in to manage your account."
              : "Create your Quantum Beauty Group account."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="group"
            aria-label="Account action"
            className="mb-6 grid grid-cols-2 rounded-xl bg-muted p-1"
          >
            <Button
              type="button"
              className="px-1"
              disabled={loading}
              aria-pressed={activeTab === "signin"}
              variant={activeTab === "signin" ? "default" : "ghost"}
              onClick={() => switchTab("signin")}
            >
              Sign in
            </Button>
            <Button
              type="button"
              className="px-1"
              disabled={loading}
              aria-pressed={activeTab === "signup"}
              variant={activeTab === "signup" ? "default" : "ghost"}
              onClick={() => switchTab("signup")}
            >
              Create account
            </Button>
          </div>
          {!configured && (
            <p role="alert" className="mb-5 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              Account access is temporarily unavailable. Please try again later.
            </p>
          )}
          <form onSubmit={activeTab === "signin" ? handleSignIn : handleSignUp} className="space-y-5">
            {activeTab === "signup" && (
              <Field id="full-name" label="Full name">
                <Input
                  id="full-name"
                  name="fullName"
                  pattern=".*\S.*"
                  maxLength={120}
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                />
              </Field>
            )}
            <Field id="email" label="Email">
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </Field>
            <Field id="password" label="Password">
              <Input
                id="password"
                name="password"
                minLength={activeTab === "signup" ? 8 : undefined}
                aria-describedby={activeTab === "signup" ? "password-rules" : undefined}
                type="password"
                autoComplete={activeTab === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {activeTab === "signup" && (
                <p id="password-rules" className="text-sm text-muted-foreground">
                  {passwordGuidance}
                </p>
              )}
            </Field>
            {activeTab === "signup" && (
              <Field id="confirm-password" label="Confirm password">
                <Input
                  id="confirm-password"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </Field>
            )}
            {activeTab === "signin" && (
              <div className="text-right">
                <Link
                  href="/account/password-reset"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            )}
            {notice && (
              <p
                role={notice.success ? "status" : "alert"}
                className={
                  notice.success
                    ? "rounded-xl bg-success/10 p-3 text-sm text-success"
                    : "rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
                }
              >
                {notice.text}
              </p>
            )}
            {unconfirmed && (
              <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={resendConfirmation}>
                Send a new link
              </Button>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={!configured || loading}>
              {loading && <LoaderCircle className="animate-spin" />}
              {loading ? "Please wait…" : activeTab === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

/** Where to go after signing in: a same-site `?next=` path, otherwise the account page. */
function getReturnPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next?.startsWith("/") || next.startsWith("//") || /[\\\s]/.test(next)) return "/account";
  return new URL(next, window.location.origin).origin === window.location.origin ? next : "/account";
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
