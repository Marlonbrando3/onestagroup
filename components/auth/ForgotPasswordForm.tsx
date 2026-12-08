import { FormEvent, useState } from "react";
import { FaEnvelope } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import { AuthAlert, authButtonClass, authInputClass, authLabelClass, authLinkClass } from "./AuthShell";

// „Nie pamiętasz hasła?” – wysyła link do ustawienia nowego hasła (strona /reset-hasla).
// Zawsze pokazujemy ten sam komunikat, żeby nie zdradzać, które adresy mają konto.
export default function ForgotPasswordForm({
  initialEmail = "",
  next,
  onBack,
}: {
  initialEmail?: string;
  next: "/crm" | "/agent";
  onBack: () => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-hasla?next=${encodeURIComponent(next)}`,
    });
    setSending(false);
    if (resetError && /rate|limit|seconds/i.test(resetError.message)) {
      setError("Link został już niedawno wysłany. Spróbuj ponownie za kilka minut.");
      return;
    }
    setSent(true);
  };

  return (
    <form className="mt-8 grid gap-5" onSubmit={submit}>
      {sent ? (
        <AuthAlert tone="success">
          Jeśli konto o adresie {email.trim()} istnieje, wysłaliśmy na nie link do ustawienia nowego hasła. Sprawdź
          skrzynkę (także folder spam).
        </AuthAlert>
      ) : (
        <>
          <label className={authLabelClass}>
            Adres e-mail
            <input
              type="email"
              name="username"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={authInputClass}
              placeholder="imie@onesta.com.pl"
            />
          </label>
          {error ? <AuthAlert>{error}</AuthAlert> : null}
          <button type="submit" disabled={sending} className={authButtonClass}>
            <FaEnvelope aria-hidden="true" />
            {sending ? "Wysyłam..." : "Wyślij link do resetu"}
          </button>
        </>
      )}
      <button type="button" onClick={onBack} className={`${authLinkClass} justify-self-center`}>
        Wróć do logowania
      </button>
    </form>
  );
}
