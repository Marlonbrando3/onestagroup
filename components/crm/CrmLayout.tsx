import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { canAccessCrm, isCrmAdmin, isCrmSuperadmin } from "./users";
import CrmAppHead from "./CrmAppHead";
import CrmThemeStyles from "./CrmTheme";
import CrmWelcomeScreen from "./CrmWelcomeScreen";
import { CrmAuthMessage, CrmGreeting, peekLoginGreeting, pickCrmAuthMessage } from "./greetings";
import { startVisiblePolling } from "@/lib/visiblePolling";
import { CrmInterSans } from "@/fonts/homeFonts";

// Jedna czcionka w całym CRM (także w oknach i dymkach renderowanych poza układem).
const CRM_FONT_FAMILY = `${CrmInterSans.style.fontFamily}, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;

type CrmLayoutProps = {
  active: "contacts" | "add" | "pipeline" | "leads" | "mailing" | "account" | "leadmanager" | "partners" | "chat";
  children: ReactNode;
  // Na telefonie: cały CRM mieści się w wysokości ekranu (lejek przewija się wewnątrz)
  fitScreen?: boolean;
};

function ContactsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  );
}

function PipelineIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M15.4 8.4c-.8-.8-2-1.3-3.4-1.3-1.9 0-3.4 1-3.4 2.5 0 1.6 1.4 2.2 3.5 2.7 2.1.5 3.4 1.2 3.4 2.8 0 1.6-1.5 2.8-3.6 2.8-1.6 0-3-.6-3.9-1.6" />
      <path d="M12 5.2v13.6" />
    </svg>
  );
}

function MailingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M4 7l8 6 8-6" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M8 9h8M8 12h5" />
    </svg>
  );
}

// Uścisk dłoni – partnerzy
function PartnersIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M2 8.5 5.5 6l3.2 1.2" />
      <path d="M22 8.5 18.5 6l-4.6 1.4-3.9 3.1a1.4 1.4 0 0 0 1.8 2.1l2.2-1.5 4.5 4" />
      <path d="M2 8.5v6l3 1.2 4.2 3.6a1.3 1.3 0 0 0 1.9-1.8" />
      <path d="M22 8.5v6.2l-3.5 1.2" />
      <path d="m11.1 17.5 1.4 1.3a1.3 1.3 0 0 0 1.8-1.8M13.4 15.9l1.6 1.4a1.3 1.3 0 0 0 1.8-1.8l-1.4-1.3" />
    </svg>
  );
}

function LeadManagerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
      <circle cx="12" cy="12" r="4" />
      <path d="M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </svg>
  );
}

// Dwie osoby – nowe leady
function LeadsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="8" cy="9" r="3" />
      <circle cx="16" cy="9" r="3" />
      <path d="M2.5 19a5.5 5.5 0 0 1 11 0M10.5 19a5.5 5.5 0 0 1 11 0" />
    </svg>
  );
}

// Liczba nowych leadów (do plakietki w menu) – zapamiętana między zakładkami.
let leadsCountCache: number | null = null;
// Zadania na dziś (z zaległymi) w moich lejkach – plakietka przy ikonie lejka.
let tasksTodayCache: { today: number; overdue: number } | null = null;

// Sylwetka agenta (osoba w marynarce z krawatem) – wejście do strefy agenta (/agent)
function AgentIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="12" cy="7" r="3.6" />
      <path d="M4.5 21v-1.6c0-3.3 2.6-5.9 5.9-5.9h3.2c3.3 0 5.9 2.6 5.9 5.9V21" />
      <path d="m10.4 13.5 1.6 2.2 1.6-2.2" />
      <path d="m12 15.7-.9 3.3.9 1 .9-1z" />
    </svg>
  );
}

function BurgerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" />
      <path d="M14 8l4 4-4 4" />
      <path d="M18 12H9" />
    </svg>
  );
}

// Zapamiętany użytkownik CRM w tej karcie przeglądarki – przejście między zakładkami nie sprawdza logowania od nowa.
// (Bezpieczeństwo bez zmian: każde zapytanie do API CRM serwer weryfikuje osobno po tokenie.)
let crmAuthCache: { email: string; admin: boolean; superadmin: boolean } | null = null;

function canOpenSection(active: CrmLayoutProps["active"], admin: boolean, superadmin: boolean) {
  if ((active === "mailing" || active === "partners" || active === "leads" || active === "contacts") && !admin) return false;
  if ((active === "leadmanager" || active === "chat") && !superadmin) return false;
  return true;
}

export default function CrmLayout({ active, children, fitScreen = false }: CrmLayoutProps) {
  const router = useRouter();
  const cachedAllowed = crmAuthCache ? canOpenSection(active, crmAuthCache.admin, crmAuthCache.superadmin) : false;
  const [isCheckingAuth, setIsCheckingAuth] = useState(!cachedAllowed);
  const [isAdmin, setIsAdmin] = useState(crmAuthCache?.admin ?? false);
  const [isSuperadmin, setIsSuperadmin] = useState(crmAuthCache?.superadmin ?? false);
  const [leadsCount, setLeadsCount] = useState<number | null>(leadsCountCache);
  const [tasksToday, setTasksToday] = useState<{ today: number; overdue: number } | null>(tasksTodayCache);
  // Tablet/telefon: w pasku tylko Strefa agenta, Nowe leady i Lejek – reszta pod burgerem.
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [router.asPath]);

  useEffect(() => {
    let cancelled = false;
    function refreshLeadsCount() {
      supabase.auth.getSession().then(async ({ data }) => {
        const token = data.session?.access_token;
        if (token && !cancelled) {
          fetch("/api/crm/activities?countToday=1", { headers: { Authorization: `Bearer ${token}` } })
            .then((response) => (response.ok ? response.json() : null))
            .then((result) => {
              if (!cancelled && result && typeof result.today === "number") {
                tasksTodayCache = { today: result.today, overdue: result.overdue || 0 };
                setTasksToday(tasksTodayCache);
              }
            })
            .catch(() => undefined);
        }
        if (!token || cancelled || !isCrmAdmin(data.session?.user?.email)) return;
        try {
          const response = await fetch("/api/crm/contacts?inbox=1&countOnly=1", { headers: { Authorization: `Bearer ${token}` } });
          const result = await response.json();
          if (!cancelled && response.ok && typeof result.count === "number") {
            leadsCountCache = result.count;
            setLeadsCount(result.count);
          }
        } catch {
          // plakietka pomocnicza
        }
      });
    }
    const onChanged = () => refreshLeadsCount();
    window.addEventListener("crm-leads-changed", onChanged);
    window.addEventListener("crm-activities-changed", onChanged);
    const stopPolling = startVisiblePolling(refreshLeadsCount, 0);
    return () => {
      cancelled = true;
      window.removeEventListener("crm-leads-changed", onChanged);
      window.removeEventListener("crm-activities-changed", onChanged);
      stopPolling();
    };
  }, []);
  // Ekran sprawdzania dostępu: powitanie z logowania (jeśli przed chwilą) albo losowy żart „kto tam?”.
  const [authScreen, setAuthScreen] = useState<
    { kind: "login"; greeting: CrmGreeting; name: string } | { kind: "check"; message: CrmAuthMessage } | null
  >(null);

  useEffect(() => {
    const fromLogin = peekLoginGreeting();
    setAuthScreen(
      fromLogin
        ? { kind: "login", greeting: fromLogin.greeting, name: fromLogin.name }
        : { kind: "check", message: pickCrmAuthMessage() },
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Sesja zapisana w przeglądarce – odczyt natychmiastowy, bez pytania serwera logowania (token odświeża się sam).
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const user = data.session?.user;
      if (!user) {
        crmAuthCache = null;
        router.push(`/logincrm?redirect=${encodeURIComponent(router.asPath)}`);
        return;
      }
      if (!canAccessCrm(user.email)) {
        crmAuthCache = null;
        supabase.auth.signOut().finally(() => {
          router.push("/logincrm");
        });
        return;
      }
      const admin = isCrmAdmin(user.email);
      const superadmin = isCrmSuperadmin(user.email);
      crmAuthCache = { email: String(user.email || ""), admin, superadmin };
      if (!canOpenSection(active, admin, superadmin)) {
        router.push("/crm");
        return;
      }
      setIsAdmin(admin);
      setIsSuperadmin(superadmin);
      setIsCheckingAuth(false);
    });
    // Wylogowanie (także w innej karcie) → od razu na ekran logowania.
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        crmAuthCache = null;
        router.push("/logincrm");
      }
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [active, router]);

  async function handleLogout() {
    crmAuthCache = null;
    await supabase.auth.signOut();
    router.push("/logincrm");
  }

  if (isCheckingAuth) {
    return (
      <main className="crmShell">
        <CrmThemeStyles />
        <aside className="crmSidebar" aria-label="CRM">
          <div className="crmBrand">
            <div className="crmBrandMark">
              <Image alt="One CRM" height={27} priority src="/oneCRM-flower.png" width={44} />
            </div>
            <div>
              <strong>Onesta CRM</strong>
              <span>Kontakty</span>
            </div>
          </div>
        </aside>
        <section className="crmAuthCheck">
          {authScreen?.kind === "login" ? (
            <CrmWelcomeScreen
              emoji={authScreen.greeting.emoji}
              subtitle="Otwieram CRM"
              title={
                <>
                  {authScreen.greeting.before}
                  <strong>{authScreen.greeting.title || authScreen.name}</strong>
                  {authScreen.greeting.after}
                </>
              }
            />
          ) : authScreen?.kind === "check" ? (
            <CrmWelcomeScreen emoji={authScreen.message.emoji} subtitle="Sprawdzam dostęp do CRM" title={authScreen.message.text} />
          ) : null}
        </section>
        <style jsx>{`
          .crmShell {
            background: rgb(var(--crm-bg-f4f6f8));
            color: rgb(var(--crm-fg-17202a));
            display: grid;
            font-family: ${CRM_FONT_FAMILY};
            grid-template-columns: 64px minmax(0, 1fr);
            min-height: 100vh;
          }

          .crmSidebar {
            background: linear-gradient(180deg, rgb(var(--crm-bg-ffc15e)) 0%, rgb(var(--crm-bg-fda243)) 45%, rgb(var(--crm-bg-f3842b)) 100%);
            color: rgb(var(--crm-fg-4a2a0e));
            padding: 13px 0;
          }

          .crmBrand {
            align-items: center;
            display: flex;
            justify-content: center;
          }

          /* Logo jako biała „metka” zwisająca z górnej krawędzi, zaokrąglona u dołu */
          .crmBrandMark {
            align-items: center;
            background: rgb(var(--crm-bg-ffffff));
            border-radius: 0 0 8px 8px;
            box-shadow: 0 6px 14px rgba(120, 50, 0, 0.25);
            display: flex;
            justify-content: center;
            margin-top: -13px;
            padding: 16px 3px 9px;
            width: 50px;
          }

          .crmBrandMark :global(img) {
            display: block;
            height: auto;
            width: 44px;
          }

          .crmBrand strong,
          .crmBrand span {
            display: block;
          }

          .crmBrand span {
            color: rgb(var(--crm-fg-b7c5cf));
            font-size: 14px;
          }

          .crmBrand > div:last-child {
            display: none;
          }

          .crmAuthCheck {
            align-items: center;
            display: flex;
            justify-content: center;
            min-height: 100vh;
            padding: 24px;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className={`crmShell ${fitScreen ? "fitScreen" : ""}`}>
      <style jsx global>{`
        body {
          font-family: ${CRM_FONT_FAMILY};
        }
      `}</style>
      <CrmAppHead />
      <CrmThemeStyles />
      <aside className="crmSidebar" aria-label="CRM">
        <div className="crmBrand">
          <Link aria-label="One CRM – lejek" className="crmBrandMark" href="/crm" title="Lejek">
            <Image alt="One CRM" height={27} priority src="/oneCRM-flower.png" width={44} />
          </Link>
          <div className="crmBrandText">
            <strong>Onesta CRM</strong>
            <span>Kontakty</span>
          </div>
        </div>
        <Link
          aria-label="Strefa agenta"
          className="crmAgentLink"
          href="/agent"
          title="Strefa agenta – tworzenie prezentacji"
        >
          <AgentIcon />
          <span>
            Strefa
            <br />
            agenta
          </span>
        </Link>
        <nav className="crmNav">
          {isAdmin ? (
            <Link
              aria-label={`Nowe leady${leadsCount ? ` (${leadsCount})` : ""}`}
              className={`crmNavItem ${active === "leads" ? "active" : ""}`}
              href="/crm/leady"
              title="Nowe leady"
            >
              <LeadsIcon />
              {leadsCount ? <span className="crmNavBadge">{leadsCount > 99 ? "99+" : leadsCount}</span> : null}
              <span className="crmTooltip">Nowe leady</span>
            </Link>
          ) : null}
          <Link
            aria-label="Lejek"
            className={`crmNavItem ${active === "pipeline" ? "active" : ""}`}
            href="/crm"
            title="Lejek"
          >
            <PipelineIcon />
            {tasksToday && tasksToday.today + tasksToday.overdue > 0 ? (
              <span
                className={`crmNavBadge tasks ${tasksToday.overdue ? "overdue" : ""}`}
                title={`Zadania na dziś: ${tasksToday.today}${tasksToday.overdue ? `, zaległe: ${tasksToday.overdue}` : ""}`}
              >
                {Math.min(99, tasksToday.today + tasksToday.overdue)}
              </span>
            ) : null}
            <span className="crmTooltip">
              Lejek
              {tasksToday && tasksToday.today + tasksToday.overdue > 0
                ? ` · dziś ${tasksToday.today}${tasksToday.overdue ? `, zaległe ${tasksToday.overdue}` : ""}`
                : ""}
            </span>
          </Link>
          {isAdmin ? (
            <Link
              aria-label="Mailing"
              className={`crmNavItem crmNavExtra ${active === "mailing" ? "active" : ""}`}
              href="/crm/mailing"
              title="Mailing"
            >
              <MailingIcon />
              <span className="crmTooltip">Mailing</span>
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              aria-label="Partnerzy"
              className={`crmNavItem crmNavExtra ${active === "partners" ? "active" : ""}`}
              href="/crm/partnerzy"
              title="Partnerzy (przekazywanie danych)"
            >
              <PartnersIcon />
              <span className="crmTooltip">Partnerzy</span>
            </Link>
          ) : null}
          {isAdmin ? (
            <Link
              aria-label="Kontakty"
              className={`crmNavItem crmNavExtra ${active === "contacts" ? "active" : ""}`}
              href="/crm/kontakty"
              title="Kontakty"
            >
              <ContactsIcon />
              <span className="crmTooltip">Kontakty</span>
            </Link>
          ) : null}
          {isSuperadmin ? (
            <div aria-label="Ustawienia" className="crmNavGroup crmNavExtra" role="group">
            <Link
              aria-label="Lead Manager"
              className={`crmNavItem ${active === "leadmanager" ? "active" : ""}`}
              href="/crm/leadmanager"
              title="Lead Manager – konfiguracja"
            >
              <LeadManagerIcon />
              <span className="crmTooltip">Lead Manager</span>
            </Link>
            <Link
              aria-label="Czat ofertowy"
              className={`crmNavItem ${active === "chat" ? "active" : ""}`}
              href="/crm/czat-ofertowy"
              title="Czat ofertowy – ustawienia"
            >
              <ChatIcon />
              <span className="crmTooltip">Czat ofertowy</span>
            </Link>
            </div>
          ) : null}
        </nav>
        <button aria-label="Wyloguj" className="crmLogout" type="button" onClick={handleLogout} title="Wyloguj">
          <LogoutIcon />
          <span className="crmTooltip">Wyloguj</span>
        </button>
        <button
          aria-expanded={isMobileMenuOpen}
          aria-label="Menu"
          className={`crmBurger ${isMobileMenuOpen ? "open" : ""}`}
          type="button"
          onClick={() => setIsMobileMenuOpen((open) => !open)}
        >
          <BurgerIcon />
        </button>
        {isMobileMenuOpen ? (
          <>
            <button aria-label="Zamknij menu" className="crmMobileMenuBackdrop" type="button" onClick={() => setIsMobileMenuOpen(false)} />
            <div className="crmMobileMenu" role="menu">
              {(
                [
                  isAdmin ? { href: "/crm/kontakty", label: "Kontakty", icon: <ContactsIcon />, key: "contacts" } : null,
                  isAdmin ? { href: "/crm/mailing", label: "Mailing", icon: <MailingIcon />, key: "mailing" } : null,
                  isAdmin ? { href: "/crm/partnerzy", label: "Partnerzy", icon: <PartnersIcon />, key: "partners" } : null,
                  isSuperadmin ? { href: "/crm/leadmanager", label: "Lead Manager", icon: <LeadManagerIcon />, key: "leadmanager" } : null,
                  isSuperadmin ? { href: "/crm/czat-ofertowy", label: "Czat ofertowy", icon: <ChatIcon />, key: "chat" } : null,
                ].filter(Boolean) as Array<{ href: string; label: string; icon: ReactNode; key: string }>
              ).map((item) => (
                <Link className={`crmMobileMenuItem ${active === item.key ? "active" : ""}`} href={item.href} key={item.key} role="menuitem">
                  {item.icon}
                  {item.label}
                </Link>
              ))}
              <button className="crmMobileMenuItem logout" role="menuitem" type="button" onClick={handleLogout}>
                <LogoutIcon />
                Wyloguj
              </button>
            </div>
          </>
        ) : null}
      </aside>
      {children}
      <style jsx>{`
        .crmShell {
          background: rgb(var(--crm-bg-f4f6f8));
          color: rgb(var(--crm-fg-17202a));
          display: grid;
          font-family: ${CRM_FONT_FAMILY};
          grid-template-columns: 64px minmax(0, 1fr);
          min-height: 100vh;
        }

        .crmSidebar {
          background: linear-gradient(180deg, rgb(var(--crm-bg-ffc15e)) 0%, rgb(var(--crm-bg-fda243)) 45%, rgb(var(--crm-bg-f3842b)) 100%);
          color: rgb(var(--crm-fg-4a2a0e));
          display: flex;
          flex-direction: column;
          gap: 18px;
          max-height: 100vh;
          min-height: 100vh;
          overflow: visible;
          padding: 13px 0;
          position: sticky;
          top: 0;
          z-index: 40;
        }

        .crmBrand {
          align-items: center;
          display: flex;
          justify-content: center;
        }

        /* Logo jako biała „metka” zwisająca z górnej krawędzi, zaokrąglona u dołu */
        /* Logo jako biała „metka” – szerokość jak kafelek „Strefa agenta”, kliknięcie → lejek */
        .crmBrand :global(.crmBrandMark) {
          align-items: center;
          background: rgb(var(--crm-bg-ffffff));
          border-radius: 0 0 8px 8px;
          box-shadow: 0 6px 14px rgba(120, 50, 0, 0.25);
          display: flex;
          justify-content: center;
          margin-top: -13px;
          padding: 16px 3px 9px;
          text-decoration: none;
          transition: box-shadow 0.15s ease, transform 0.15s ease;
          width: 50px;
        }

        .crmBrand :global(.crmBrandMark:hover) {
          box-shadow: 0 8px 18px rgba(120, 50, 0, 0.32);
          transform: translateY(1px);
        }

        .crmBrand :global(.crmBrandMark img) {
          display: block;
          height: auto;
          width: 44px;
        }

        .crmBrandText {
          display: none;
        }

        .crmNav {
          align-items: center;
          display: grid;
          gap: 13px;
          justify-items: center;
        }

        :global(.crmNavItem),
        .crmLogout {
          align-items: center;
          border-radius: 8px;
          color: rgb(var(--crm-fg-5a300d));
          display: flex;
          height: 39px;
          justify-content: center;
          padding: 0;
          position: relative;
          width: 39px;
        }

        :global(.crmTooltip) {
          background: rgb(var(--crm-bg-17202a));
          border-radius: 6px;
          color: rgb(var(--crm-fg-ffffff));
          font-size: 13px;
          font-weight: 800;
          left: calc(100% + 12px);
          line-height: 1;
          opacity: 0;
          padding: 8px 10px;
          pointer-events: none;
          position: absolute;
          top: 50%;
          transform: translateY(-50%) translateX(-4px);
          transition:
            opacity 0.14s ease,
            transform 0.14s ease;
          white-space: nowrap;
          z-index: 100;
        }

        :global(.crmNavItem:hover .crmTooltip),
        :global(.crmNavItem:focus-visible .crmTooltip),
        :global(.crmLogout:hover .crmTooltip),
        :global(.crmLogout:focus-visible .crmTooltip) {
          opacity: 1;
          transform: translateY(-50%) translateX(0);
        }

        /* Ustawienia (Lead Manager, Czat ofertowy) – wspólna obwódka */
        .crmNavGroup {
          border: 1.5px solid rgb(var(--crm-bd-ffffff) / 0.7);
          border-radius: 12px;
          display: grid;
          gap: 6px;
          justify-items: center;
          margin-top: 4px;
          padding: 5px;
          position: relative;
        }


        :global(.crmNavBadge) {
          align-items: center;
          background: rgb(var(--crm-bg-e5484d));
          border-radius: 999px;
          box-shadow: 0 0 0 2px #ffffff, 0 2px 6px rgba(120, 50, 0, 0.35);
          color: rgb(var(--crm-fg-ffffff));
          display: inline-flex;
          font-size: 10px;
          font-variant-numeric: tabular-nums;
          font-weight: 800;
          height: 17px;
          justify-content: center;
          line-height: 1;
          min-width: 17px;
          padding: 0 4px;
          pointer-events: none;
          position: absolute;
          /* Ikona 21 px w polu 39 px: plakietka zachodzi tylko na prawy górny róg ikony (~30%). */
          right: -2px;
          top: -1px;
        }

        :global(.crmNavBadge.tasks) {
          background: rgb(var(--crm-bg-3c61c4));
        }

        :global(.crmNavBadge.tasks.overdue) {
          background: rgb(var(--crm-bg-e8833a));
        }



        :global(.crmNavItem:hover),
        :global(.crmNavItem:focus-visible) {
          background: rgb(var(--crm-bg-ffffff) / 0.38);
          color: rgb(var(--crm-fg-3d1f06));
        }

        /* Aktywna zakładka: biały „kafelek” z pomarańczową ikoną */
        :global(.crmNavItem.active) {
          background: rgb(var(--crm-bg-ffffff));
          box-shadow: 0 4px 12px rgba(160, 70, 0, 0.28);
          color: rgb(var(--crm-fg-e2650f));
        }

        .crmNav :global(svg),
        .crmLogout :global(svg) {
          fill: none;
          height: 21px;
          stroke: currentColor;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-width: 2;
          width: 21px;
        }

        .crmBurger {
          align-items: center;
          background: rgb(var(--crm-bg-ffffff) / 0.28);
          border: 1px solid rgb(var(--crm-bd-ffffff) / 0.55);
          border-radius: 8px;
          color: rgb(var(--crm-fg-5a300d));
          cursor: pointer;
          display: none;
          height: 39px;
          justify-content: center;
          margin-left: auto;
          padding: 0;
          width: 39px;
        }
        .crmBurger.open {
          background: rgb(var(--crm-bg-ffffff) / 0.6);
        }
        .crmBurger :global(svg),
        .crmMobileMenu :global(svg) {
          fill: none;
          height: 22px;
          stroke: currentColor;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-width: 1.8;
          width: 22px;
        }
        .crmMobileMenuBackdrop {
          background: transparent;
          border: 0;
          inset: 0;
          position: fixed;
          z-index: 59;
        }
        .crmMobileMenu {
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-e3e6ea));
          border-radius: 12px;
          box-shadow: 0 16px 40px rgba(16, 24, 40, 0.22);
          display: grid;
          min-width: 220px;
          overflow: hidden;
          padding: 6px;
          position: absolute;
          right: 12px;
          top: calc(100% + 6px);
          z-index: 60;
        }
        .crmMobileMenu :global(.crmMobileMenuItem) {
          align-items: center;
          background: none;
          border: 0;
          border-radius: 8px;
          color: rgb(var(--crm-fg-21232c));
          cursor: pointer;
          display: flex;
          font: inherit;
          font-size: 15px;
          font-weight: 600;
          gap: 12px;
          min-height: 46px;
          padding: 0 12px;
          text-align: left;
          text-decoration: none;
          width: 100%;
        }
        .crmMobileMenu :global(.crmMobileMenuItem:hover),
        .crmMobileMenu :global(.crmMobileMenuItem.active) {
          background: rgb(var(--crm-bg-fff4d6));
          color: rgb(var(--crm-fg-a3460a));
        }
        .crmMobileMenu :global(.crmMobileMenuItem.logout) {
          border-top: 1px solid rgb(var(--crm-bd-eceef1));
          border-radius: 0 0 8px 8px;
          color: rgb(var(--crm-fg-b42318));
          margin-top: 4px;
        }

        .crmLogout {
          align-self: center;
          background: rgb(var(--crm-bg-ffffff) / 0.28);
          border: 1px solid rgb(var(--crm-bd-ffffff) / 0.55);
          color: rgb(var(--crm-fg-5a300d));
          font: inherit;
          margin-top: auto;
        }

        /* Wejście do strefy agenta – wyraźny kafelek z obramowaniem, nad przyciskiem wylogowania */
        .crmSidebar :global(.crmAgentLink) {
          align-items: center;
          align-self: center;
          background: rgb(var(--crm-bg-ffffff) / 0.85);
          border: 1.5px solid rgb(var(--crm-bd-ffffff));
          border-radius: 10px;
          box-shadow: 0 3px 10px rgba(120, 50, 0, 0.22);
          color: rgb(var(--crm-fg-c2560c));
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 6px 4px 5px;
          text-decoration: none;
          width: 50px;
        }

        .crmSidebar :global(.crmAgentLink svg) {
          fill: none;
          height: 22px;
          stroke: currentColor;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-width: 1.8;
          width: 22px;
        }

        .crmSidebar :global(.crmAgentLink span) {
          font-size: 8.5px;
          font-weight: 800;
          letter-spacing: 0.03em;
          line-height: 1.15;
          text-align: center;
          text-transform: uppercase;
        }

        .crmSidebar :global(.crmAgentLink:hover) {
          background: rgb(var(--crm-bg-ffffff));
          color: rgb(var(--crm-fg-a3460a));
        }

        .crmLogout:hover {
          background: rgb(var(--crm-bg-ffffff) / 0.5);
        }

        @media (max-width: 900px) {
          /* Telefon/tablet: metka „wychodzi” z lewej krawędzi ekranu – prosta z lewej, zaokrąglona z prawej */
          .crmBrand :global(.crmBrandMark) {
            border-radius: 0 10px 10px 0;
            margin-left: -12px;
            margin-top: 0;
            min-height: 50px;
            padding: 8px 8px 8px 14px;
            width: auto;
          }
          .crmBrand :global(.crmBrandMark:hover) {
            transform: translateX(1px);
          }

          .crmBrand :global(.crmBrandMark img) {
            width: 44px;
          }

          .crmShell {
            grid-template-columns: 1fr;
            /* Bez przesuwania całej strony w bok (np. po kliknięciu, gdy coś wystaje o kilka pikseli) */
            overflow-x: clip;
          }

          .crmShell.fitScreen {
            display: flex;
            flex-direction: column;
            height: 100vh;
            height: 100dvh;
            overflow: hidden;
          }

          .crmShell.fitScreen .crmSidebar {
            flex: 0 0 auto;
          }

          .crmSidebar {
            flex-direction: row;
            max-height: none;
            min-height: 0;
            overflow-x: auto;
            overflow-y: visible;
            padding: 12px;
            position: static;
          }

          .crmNav {
            align-items: center;
            display: flex;
            gap: 10px;
          }

          /* Tablet/telefon: w pasku logo, Strefa agenta, Nowe leady, Lejek; reszta pod burgerem */
          .crmSidebar {
            align-items: center;
            overflow: visible;
            position: relative;
            z-index: 300;
          }
          .crmSidebar :global(.crmNavExtra),
          .crmLogout {
            display: none !important;
          }
          .crmBurger {
            display: flex;
          }
          /* Dymki podpowiedzi tylko na komputerze – na telefonie wystawały poza ekran i przesuwały stronę */
          .crmSidebar :global(.crmTooltip) {
            display: none;
          }
          .crmShell.fitScreen {
            overflow-x: clip;
          }
        }
      `}</style>
    </main>
  );
}
