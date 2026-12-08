import { useRouter } from "next/router";
import { FormEvent, useState } from "react";
import { FaLock, FaRegUser } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import AuthShell, { AuthAlert, authButtonClass, authInputClass, authLabelClass, authLinkClass } from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default function AgentLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);

  const accessError =
    router.isReady && router.query.error === "access"
      ? "To konto nie ma dostępu do panelu agenta."
      : "";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage("");
    setIsSubmitting(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setIsSubmitting(false);
      setErrorMessage("Nieprawidłowy adres e-mail lub hasło.");
      return;
    }

    const requestedRedirect =
      typeof router.query.redirect === "string" ? router.query.redirect : "/agent";
    const safeRedirect =
      requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//")
        ? requestedRedirect
        : "/agent";

    await router.replace(safeRedirect);
  };

  return (
    <AuthShell
      pageTitle="Konto agenta | Onesta Group"
      icon={<FaRegUser aria-hidden="true" />}
      panelEyebrow="Strefa współpracy"
      panelTitle="Konto agenta Onesta"
      panelText="Bezpieczny dostęp dla agentów i współpracowników posiadających aktywne konto w systemie Onesta."
      eyebrow="Konto agenta"
      title={forgot ? "Nowe hasło" : "Zaloguj się"}
      description={
        forgot
          ? "Podaj adres e-mail konta. Wyślemy na niego link do ustawienia nowego hasła."
          : "Wprowadź dane konta utworzonego przez administratora."
      }
      footer={forgot ? null : "Nie ma możliwości samodzielnej rejestracji konta."}
    >
      {forgot ? (
        <ForgotPasswordForm initialEmail={email} next="/agent" onBack={() => setForgot(false)} />
      ) : (
        <form className="mt-8 grid gap-5" method="post" action="/agentlogin" onSubmit={handleSubmit}>
          <label className={authLabelClass} htmlFor="agent-login-email">
            Adres e-mail
            <input
              id="agent-login-email"
              type="email"
              name="username"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={authInputClass}
              placeholder="agent@onesta.com.pl"
            />
          </label>
          <label className={authLabelClass} htmlFor="agent-login-password">
            Hasło
            <input
              id="agent-login-password"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={authInputClass}
              placeholder="Wpisz hasło"
            />
          </label>
          <button type="button" onClick={() => setForgot(true)} className={`${authLinkClass} -mt-2 justify-self-end`}>
            Nie pamiętasz hasła?
          </button>
          {errorMessage || accessError ? <AuthAlert>{errorMessage || accessError}</AuthAlert> : null}
          <button type="submit" disabled={isSubmitting} className={authButtonClass}>
            <FaLock aria-hidden="true" />
            {isSubmitting ? "Logowanie..." : "Zaloguj się"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
