import { useT } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Stethoscope, ArrowLeft, LoaderCircle } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

type Mode = "signin" | "signup" | "forgot";
export function AuthForm() {
  const { tr } = useT();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const changeMode = (m: Mode) => { setMode(m); setError(""); setMessage(""); };
  const social = async (provider: "google" | "lovable") => {
    setBusy(true); setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) throw new Error(result.error.message);
      if (!result.redirected) await navigate({ to: "/account" });
    } catch (e) { setError(e instanceof Error ? e.message : tr("Sign-in could not be completed.")); }
    finally { setBusy(false); }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("If an account exists, a password reset link has been sent. Check your email.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth`, data: { display_name: name.trim() } } });
        if (error) throw error;
        if (data.session) await navigate({ to: "/account" });
        else setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/account" });
      }
    } catch (e) { setError(e instanceof Error ? e.message : tr("Please try again.")); }
    finally { setBusy(false); }
  };
  return <main className="flex min-h-dvh flex-col bg-background px-5 py-8"><Link to="/" className="flex w-fit items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="size-4" /> {tr("Demo workspace")}</Link><div className="m-auto w-full max-w-sm py-10"><div className="mb-9 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Stethoscope className="size-6" /></span><span className="text-2xl font-semibold">KasaDoc</span></div><h1 className="mb-2 text-2xl font-semibold">{mode === "signup" ? tr("Create your account") : mode === "forgot" ? tr("Reset your password") : tr("Welcome back")}</h1><p className="mb-8 text-sm text-muted-foreground">{mode === "forgot" ? tr("Enter the email address for your account.") : tr("Your clinician account")}</p>
    {mode !== "forgot" && <div className="mb-6 space-y-3"><Button variant="outline" disabled={busy} onClick={() => social("google")} className="google-signin h-11 w-full"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>{tr("Continue with Google")}</Button><Button variant="outline" disabled={busy} onClick={() => social("lovable")} className="h-11 w-full"><LovableMark />{tr("Continue with Lovable")}</Button><div className="flex items-center gap-4 py-2 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border"/>{tr("or email")}<span className="h-px flex-1 bg-border"/></div></div>}
    <form onSubmit={submit} className="space-y-5">{mode === "signup" && <div className="space-y-2"><Label htmlFor="name">{tr("Display name")}</Label><Input id="name" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="h-11" /></div>}<div className="space-y-2"><Label htmlFor="email">{tr("Email")}</Label><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11"/></div>{mode !== "forgot" && <div className="space-y-2"><Label htmlFor="password">{tr("Password")}</Label><Input id="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} className="h-11"/>{mode === "signin" && <Button type="button" variant="link" className="h-auto px-0 text-xs" onClick={() => changeMode("forgot")}>{tr("Forgot password?")}</Button>}</div>}{error && <p role="alert" className="text-sm text-danger-strong">{tr(error)}</p>}{message && <p role="status" className="text-sm text-success-strong">{tr(message)}</p>}<Button disabled={busy} className="h-11 w-full">{busy && <LoaderCircle className="animate-spin"/>}{mode === "signup" ? tr("Create account") : mode === "forgot" ? tr("Send reset link") : tr("Sign in")}</Button></form><div className="mt-6 text-center text-sm text-muted-foreground">{mode === "signin" ? tr("New to KasaDoc?") : mode === "signup" ? tr("Already have an account?") : tr("Remembered your password?")}<Button variant="link" onClick={() => changeMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? tr("Create account") : tr("Sign in")}</Button></div></div></main>;
}
