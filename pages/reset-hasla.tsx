import { useRouter } from "next/router";
import { FormEvent, useEffect, useState } from "react";
import { FaKey, FaLock } from "react-icons/fa";
import AuthShell, { AuthAlert, authButtonClass, authInputClass, authLabelClass, authLinkClass } from "@/components/auth/AuthShell";
import { supabase } from "@/lib/supabaseClient";

// Ustawienie nowego hasła po kliknięciu linku z e-maila (Supabase: resetPasswordForEmail).
// Link loguje na chwilę (sesja „recovery”), a ta strona zapisuje nowe hasło.
export default function ResetPasswordPage() {
  const router = useRouter();
  const next = router.query.next === "/agent" ? "/agent" : "/crm";
  const [status, setStatus] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (session && event === "SIGNED_IN")) setStatus("ready");
    });
    // Link z naszego maila: ?token_hash=…&type=recovery – weryfikujemy go i logujemy na chwilę.
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get("token_hash");
    if (tokenHash) {
      supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" }).then(({ data: verified, error: verifyError }) => {
        if (!active) return;
        setStatus(verifyError || !verified.session ? "invalid" : "ready");
        // usuń jednorazowy token z paska adresu
        params.delete("token_hash");
        params.delete("type");
        window.history.replaceState(null, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
      });
    }
    // Link mógł już zostać obsłużony przy ładowaniu strony; brak sesji po chwili = link nieważny.
    const timer = tokenHash ? undefined : setTimeout(async () => {
      const { data: current } = await supabase.auth.getSession();
      if (!active) return;
      setStatus((value) => (value === "checking" ? (current.session ? "ready" : "invalid") : value));
    }, 1500);
    return () => {
      active = false;
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    if (password.length < 8) return setError("Hasło musi mieć co najmniej 8 znaków.");
    if (password !== repeat) return setError("Hasła nie są takie same.");
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) {
      setError(
        /different|same/i.test(updateError.message)
          ? "Nowe hasło musi się różnić od poprzedniego."
          : "Nie udało się zapisać hasła. Poproś o nowy link i spróbuj ponownie.",
      );
      return;
    }
    setStatus("done");
    setTimeout(() => router.replace(next), 1500);
  };

  const loginPage = next === "/agent" ? "/agentlogin" : "/logincrm";

  return (
    <AuthShell
      pageTitle="Nowe hasło | Onesta Group"
      icon={<FaKey aria-hidden="true" />}
      panelEyebrow="Bezpieczeństwo konta"
      panelTitle="Ustaw nowe hasło"
      panelText="Hasło obowiązuje w CRM i w strefie agenta – to jedno konto Onesta."
      eyebrow={next === "/agent" ? "Konto agenta" : "CRM"}
      title="Nowe hasło"
      description={status === "ready" ? "Wpisz nowe hasło (co najmniej 8 znaków)." : undefined}
    >
      <div className="mt-9 grid gap-5">
        {status === "checking" ? <p className="text-[14px] text-slate-500">Sprawdzam link…</p> : null}
        {status === "invalid" ? (
          <>
            <AuthAlert>Link do zmiany hasła wygasł albo został już użyty. Poproś o nowy na stronie logowania.</AuthAlert>
            <a href={loginPage} className={`${authLinkClass} justify-self-center`}>
              Przejdź do logowania
            </a>
          </>
        ) : null}
        {status === "done" ? <AuthAlert tone="success">Hasło zmienione. Za chwilę przeniosę Cię dalej…</AuthAlert> : null}
        {status === "ready" ? (
          <form className="grid gap-5" onSubmit={submit}>
            <label className={authLabelClass}>
              Nowe hasło
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={authInputClass}
              />
            </label>
            <label className={authLabelClass}>
              Powtórz hasło
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
                className={authInputClass}
              />
            </label>
            {error ? <AuthAlert>{error}</AuthAlert> : null}
            <button type="submit" disabled={saving} className={authButtonClass}>
              <FaLock aria-hidden="true" />
              {saving ? "Zapisuję..." : "Zapisz nowe hasło"}
            </button>
          </form>
        ) : null}
      </div>
    </AuthShell>
  );
}
