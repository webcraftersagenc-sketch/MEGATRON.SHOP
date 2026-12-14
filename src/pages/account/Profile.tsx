import { useEffect, useState, type FormEvent } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { KeyRound, Save } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import { useSeo } from "@/lib/seo";
import { date, errorMessage } from "@/lib/utils";
import { Button, Field, Input, PageLoader } from "@/components/ui";

export default function Profile() {
  useSeo({ title: "Profile", noindex: true });
  const me = useQuery(api.account.me);
  const update = useMutation(api.account.updateProfile);
  const changePassword = useAction(api.account.changePassword);
  const [v, setV] = useState({ fullName: "", phone: "", telegram: "", country: "" });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (me) setV({ fullName: me.fullName, phone: me.phone, telegram: me.telegram, country: me.country });
  }, [me]);
  if (!me) return <PageLoader />;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("profile");
    try {
      await update(v);
      toast.success("Profile saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.next !== pw.confirm) return toast.error("New passwords don't match");
    setBusy("pw");
    try {
      await changePassword({ currentPassword: pw.current, newPassword: pw.next });
      toast.success("Password changed. Other sessions were signed out.");
      setPw({ current: "", next: "", confirm: "" });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const f = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value })) });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Profile</h1>
        <p className="mt-1 text-sm text-muted">Member since {date(me.createdAt)} · {me.email}</p>
      </div>
      <form onSubmit={save} className="card p-6">
        <h2 className="font-bold">Personal information</h2>
        <p className="mt-1 text-sm text-muted">Saved details are pre-filled at checkout.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="fn"><Input id="fn" {...f("fullName")} required /></Field>
          <Field label="Email" hint="Contact support to change your email"><Input value={me.email} disabled /></Field>
          <Field label="Phone (WhatsApp)" htmlFor="ph"><Input id="ph" type="tel" {...f("phone")} /></Field>
          <Field label="Telegram" htmlFor="tg"><Input id="tg" placeholder="@username" {...f("telegram")} /></Field>
          <Field label="Country" htmlFor="ct"><Input id="ct" {...f("country")} /></Field>
        </div>
        <Button type="submit" className="mt-5" icon={Save} loading={busy === "profile"}>Save changes</Button>
      </form>
      <form onSubmit={savePw} className="card p-6">
        <h2 className="font-bold">Change password</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Current password" htmlFor="cp"><Input id="cp" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw((s) => ({ ...s, current: e.target.value }))} required /></Field>
          <Field label="New password" hint="8+ chars, letters & numbers" htmlFor="np"><Input id="np" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw((s) => ({ ...s, next: e.target.value }))} required /></Field>
          <Field label="Confirm new password" htmlFor="cnp"><Input id="cnp" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw((s) => ({ ...s, confirm: e.target.value }))} required /></Field>
        </div>
        <Button type="submit" className="mt-5" variant="dark" icon={KeyRound} loading={busy === "pw"}>Update password</Button>
      </form>
    </div>
  );
}
