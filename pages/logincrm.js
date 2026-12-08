import { supabase } from "../lib/supabaseClient";
import { canAccessCrm, getCrmUser } from "../components/crm/users";
import CrmWelcomeScreen from "../components/crm/CrmWelcomeScreen";
import { pickCrmGreeting, rememberLoginGreeting } from "../components/crm/greetings";
import AuthShell, { AuthAlert, authButtonClass, authInputClass, authLabelClass, authLinkClass } from "../components/auth/AuthShell";
import ForgotPasswordForm from "../components/auth/ForgotPasswordForm";
import { useRouter } from "next/router";
import { useState } from "react";
import { FaChartLine, FaLock } from "react-icons/fa";

export default function LoginCrm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);
  // Po udanym logowaniu: animowane powitanie, potem przejście do CRM (lejka).
  const [welcome, setWelcome] = useState(null);

  const handleLogin = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMessage("");
    const emailValue = email.trim();
    const { error } = await supabase.auth.signInWithPassword({ email: emailValue, password });

    if (error) {
      setSubmitting(false);
      setErrorMessage("Nieprawidłowy adres e-mail lub hasło.");
      return;
    }

    if (!canAccessCrm(emailValue)) {
      await supabase.auth.signOut();
      setSubmitting(false);
      setErrorMessage("To konto nie ma dostępu do CRM.");
      return;
    }

    try {
      // nowe logowanie = nowe losowe powitanie w nagłówku CRM
      window.sessionStorage.removeItem("crmGreetingIndex");
    } catch {}

    const greeting = pickCrmGreeting(emailValue);
    const name = (getCrmUser(emailValue)?.label || "").split(" ")[0];
    rememberLoginGreeting(emailValue.toLowerCase(), name, greeting);
    setWelcome({ greeting, name });
    await new Promise((resolve) => setTimeout(resolve, 1800));

    const requestedRedirect =
      typeof router.query.redirect === "string" ? router.query.redirect : "/crm";
    const safeRedirect =
      requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//")
        ? requestedRedirect
        : "/crm";
    router.push(safeRedirect);
  };

  if (welcome) {
    return (
      <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center px-4">
        <CrmWelcomeScreen
          emoji={welcome.greeting.emoji}
          subtitle="Otwieram CRM"
          title={
            <>
              {welcome.greeting.before}
              <strong>{welcome.greeting.title || welcome.name}</strong>
              {welcome.greeting.after}
            </>
          }
        />
      </div>
    );
  }

  return (
    <AuthShell
      pageTitle="Logowanie CRM | Onesta Group"
      icon={<FaChartLine aria-hidden="true" />}
      panelEyebrow="Panel zespołu"
      panelTitle="CRM Onesta"
      panelText="Lejek sprzedaży, kontakty, zadania i prezentacje dla klientów – w jednym miejscu, dla zespołu Onesta."
      eyebrow="CRM"
      title={forgot ? "Nowe hasło" : "Zaloguj się"}
      description={
        forgot
          ? "Podaj adres e-mail konta. Wyślemy na niego link do ustawienia nowego hasła."
          : "Zaloguj się kontem zespołu Onesta."
      }
      footer={forgot ? null : "Nie ma możliwości samodzielnej rejestracji konta."}
    >
      {forgot ? (
        <ForgotPasswordForm initialEmail={email} next="/crm" onBack={() => setForgot(false)} />
      ) : (
        <form className="mt-8 grid gap-5" method="post" action="/logincrm" onSubmit={handleLogin}>
          <label className={authLabelClass} htmlFor="crm-login-email">
            Adres e-mail
            <input
              id="crm-login-email"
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
              placeholder="imie@onesta.com.pl"
            />
          </label>
          <label className={authLabelClass} htmlFor="crm-login-password">
            Hasło
            <input
              id="crm-login-password"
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
          {errorMessage ? <AuthAlert>{errorMessage}</AuthAlert> : null}
          <button type="submit" disabled={submitting} className={authButtonClass}>
            <FaLock aria-hidden="true" />
            {submitting ? "Logowanie..." : "Zaloguj do CRM"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
