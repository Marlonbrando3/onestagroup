import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { pickCrmGreeting, type CrmGreeting } from "@/components/crm/greetings";
import { supabase } from "@/lib/supabaseClient";
import { canAccessCrm } from "@/components/crm/users";
import CrmThemeStyles, { useCrmThemePreference } from "@/components/crm/CrmTheme";
import AgentNotifications from "@/components/agent/AgentNotifications";

type AgentHeaderProps = {
  agentName?: string;
  active: "offers" | "presentations" | "editor";
};

// Ikony obrysowe – te same proporcje i grubość linii co w CRM.
const iconProps = {
  "aria-hidden": true,
  fill: "none",
  height: 21,
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  strokeWidth: 2,
  viewBox: "0 0 24 24",
  width: 21,
};

function PlusIcon() {
  return (
    <svg {...iconProps}>
      <rect height="16" rx="3" width="16" x="4" y="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg {...iconProps}>
      <path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z" />
      <path d="m3.5 12 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16 8.5 4.5 8.5-4.5" />
    </svg>
  );
}

function CrmIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 19V5M4 19h16" />
      <path d="m7.5 14.5 3.5-4 3 2.5 5-6" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4" />
      <path d="M14 8l4 4-4 4" />
      <path d="M18 12H9" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg {...iconProps} height={17} width={17}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

// Strefa agenta: pasek boczny w stylu CRM (pomarańczowy, logo „Strefa agenta” na białej metce).
// Na telefonie pasek jest u góry ekranu.
export default function AgentHeader({ agentName, active }: AgentHeaderProps) {
  const router = useRouter();
  const [hasCrm, setHasCrm] = useState(false);
  const [greeting, setGreeting] = useState<CrmGreeting | null>(null);
  const [query, setQuery] = useState("");
  const [agentEmail, setAgentEmail] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const [themePreference, setThemePreference] = useCrmThemePreference();

  useEffect(() => {
    if (!accountOpen) return;
    const close = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [accountOpen]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email;
      setHasCrm(canAccessCrm(email));
      setAgentEmail(email || "");
      setGreeting(pickCrmGreeting(email || ""));
    });
  }, []);

  useEffect(() => {
    if (router.pathname === "/agent/prezentacje" && typeof router.query.q === "string") setQuery(router.query.q);
  }, [router.pathname, router.query.q]);

  const firstName = String(agentName || "").trim().split(/\s+/)[0] || "";

  function searchPresentations(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/agent/prezentacje?q=${encodeURIComponent(q)}` : "/agent/prezentacje");
  }

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/agentlogin");
  };


  return (
    <>
    <CrmThemeStyles />
    <header className="agentTopbar">
      <div className="agentTopbarTitle">
        <h1>{active === "offers" ? "Stwórz prezentację" : active === "editor" ? "Edycja prezentacji" : "Prezentacje"}</h1>
      </div>
      <form className="agentSearch" role="search" onSubmit={searchPresentations}>
        <SearchIcon />
        <input
          aria-label="Szukaj prezentacji"
          placeholder="Szukaj prezentacji: klient, nazwa…"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>
      <div className="agentGreeting">
        {greeting && firstName ? (
          <span>
            {greeting.before}
            <strong>{greeting.title || firstName}</strong>
            {greeting.after} <span aria-hidden="true">{greeting.emoji}</span>
          </span>
        ) : null}
        <AgentNotifications variant="header" />
        <div className="agentAccount" ref={accountRef}>
          <button
            aria-expanded={accountOpen}
            aria-label="Moje konto"
            className="agentAccountButton"
            title={agentName}
            type="button"
            onClick={() => setAccountOpen((value) => !value)}
          >
            {firstName.slice(0, 1) || "A"}
          </button>
          {accountOpen ? (
            <section className="agentAccountPanel">
              <header>
                <strong>{agentName || "Agent"}</strong>
                <small>{agentEmail}</small>
              </header>
              <div aria-label="Motyw" className="agentThemePicker" role="radiogroup">
                {(
                  [
                    ["light", "Jasny", "☀️"],
                    ["dark", "Ciemny", "🌙"],
                    ["system", "System", "💻"],
                  ] as const
                ).map(([value, label, icon]) => (
                  <button
                    aria-checked={themePreference === value}
                    className={themePreference === value ? "active" : ""}
                    key={value}
                    role="radio"
                    type="button"
                    onClick={() => setThemePreference(value)}
                  >
                    <span aria-hidden="true">{icon}</span>
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={logout}>
                <LogoutIcon />
                Wyloguj
              </button>
            </section>
          ) : null}
        </div>
      </div>
    </header>
    <aside className="agentSidebar" aria-label="Strefa agenta">
      <Link aria-label="Strefa agenta – strona główna" className="agentBrandMark" href="/agent">
        <Image alt="Strefa agenta" height={25} priority src="/strefaAgenta-logo.png" width={50} />
      </Link>

      {hasCrm ? (
        <Link
          aria-label="CRM"
          className="agentCrmLink"
          href="/crm"
          title="CRM – lejek i klienci"
        >
          <CrmIcon />
          <span>CRM</span>
        </Link>
      ) : null}

      <nav className="agentNav">
        <Link aria-label="Stwórz prezentację" className={`agentNavItem ${active === "offers" ? "active" : ""}`} href="/agent">
          <PlusIcon />
          <span className="agentTooltip">Stwórz prezentację</span>
        </Link>
        <Link
          aria-label="Prezentacje"
          className={`agentNavItem ${active === "presentations" || active === "editor" ? "active" : ""}`}
          href="/agent/prezentacje"
        >
          <LayersIcon />
          <span className="agentTooltip">Prezentacje</span>
        </Link>
      </nav>

      <div className="agentBottom">
        <button aria-label="Wyloguj" className="agentNavItem agentLogout" type="button" onClick={logout}>
          <LogoutIcon />
          <span className="agentTooltip">Wyloguj</span>
        </button>
      </div>

      <style jsx global>{`
        @media (min-width: 900px) {
          body {
            padding-left: 64px;
          }
        }

        .agentSidebar {
          align-items: center;
          background: linear-gradient(180deg, #ffc15e 0%, #fda243 45%, #f3842b 100%);
          color: #5a300d;
          display: flex;
          flex-direction: column;
          gap: 18px;
          height: 100vh;
          left: 0;
          padding: 0 0 13px;
          position: fixed;
          top: 0;
          width: 64px;
          z-index: 60;
        }

        .agentBrandMark {
          align-items: center;
          background: #ffffff;
          border-radius: 0 0 8px 8px;
          box-shadow: 0 6px 14px rgba(120, 50, 0, 0.25);
          display: flex;
          justify-content: center;
          padding: 17px 4px 13px;
          width: 60px;
        }

        .agentBrandMark img {
          display: block;
          height: auto;
          width: 50px;
        }

        /* Wejście do CRM – biały kafelek pod logo, jak „Strefa agenta” w CRM */
        .agentCrmLink {
          align-items: center;
          background: rgba(255, 255, 255, 0.85);
          border: 1.5px solid #ffffff;
          border-radius: 10px;
          box-shadow: 0 3px 10px rgba(120, 50, 0, 0.22);
          color: #c2560c;
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding: 7px 4px 5px;
          text-decoration: none;
          width: 50px;
        }

        .agentCrmLink svg {
          height: 21px;
          width: 21px;
        }

        .agentCrmLink span {
          font-size: 9.5px;
          font-weight: 800;
          letter-spacing: 0.05em;
          line-height: 1.15;
        }

        .agentCrmLink:hover {
          background: #ffffff;
          color: #a3460a;
        }

        .agentNav,
        .agentBottom {
          align-items: center;
          display: grid;
          gap: 13px;
          justify-items: center;
        }

        .agentBottom {
          margin-top: auto;
        }

        .agentNavItem {
          align-items: center;
          background: transparent;
          border: 0;
          border-radius: 8px;
          color: #5a300d;
          cursor: pointer;
          display: flex;
          height: 39px;
          justify-content: center;
          position: relative;
          width: 39px;
        }

        .agentNavItem svg {
          height: 21px;
          width: 21px;
        }

        .agentNavItem:hover,
        .agentNavItem:focus-visible {
          background: rgba(255, 255, 255, 0.38);
          color: #3d1f06;
        }

        .agentNavItem.active {
          background: #ffffff;
          box-shadow: 0 4px 12px rgba(160, 70, 0, 0.28);
          color: #e2650f;
        }

        .agentLogout {
          background: rgba(255, 255, 255, 0.28);
          border: 1px solid rgba(255, 255, 255, 0.55);
        }

        .agentAvatarUnused {
          align-items: center;
          background: rgba(255, 255, 255, 0.9);
          border-radius: 50%;
          color: #a3460a;
          cursor: default;
          display: flex;
          font-size: 12px;
          font-weight: 800;
          height: 32px;
          justify-content: center;
          position: relative;
          width: 32px;
        }

        .agentTooltip {
          background: #17202a;
          border-radius: 6px;
          color: #ffffff;
          font-size: 12px;
          font-weight: 600;
          left: calc(100% + 12px);
          letter-spacing: 0;
          opacity: 0;
          padding: 6px 9px;
          pointer-events: none;
          position: absolute;
          text-transform: none;
          top: 50%;
          transform: translateY(-50%);
          transition: opacity 0.15s ease;
          white-space: nowrap;
          z-index: 70;
        }

        .agentNavItem:hover .agentTooltip,
        .agentNavItem:focus-visible .agentTooltip,
        .agentAvatar:hover .agentTooltip {
          opacity: 1;
        }

        /* Nagłówek jak w CRM: tytuł | wyszukiwarka na środku | powitanie, powiadomienia, konto; podkreślenie u dołu */
        .agentTopbar {
          align-items: center;
          background: #ffffff;
          border-bottom: 1px solid #e3e6ea;
          display: grid;
          font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
          gap: 16px;
          grid-template-columns: minmax(0, 1fr) minmax(260px, 460px) minmax(0, 1fr);
          padding: 10px 18px;
          position: relative;
          z-index: 50;
        }

        .agentTopbarTitle {
          align-items: baseline;
          display: flex;
          gap: 8px;
          min-width: 0;
        }

        .agentTopbarTitle span {
          color: #8a8e94;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .agentTopbarTitle h1 {
          color: #21232c;
          font-size: 20px;
          font-weight: 700;
          margin: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .agentSearch {
          align-items: center;
          background: #ffffff;
          border: 1px solid #d5d9de;
          border-radius: 8px;
          color: #8a8e94;
          display: flex;
          gap: 8px;
          height: 38px;
          padding: 0 12px;
          width: 100%;
        }

        .agentSearch:focus-within {
          border-color: #f3842b;
          box-shadow: 0 0 0 3px rgba(243, 132, 43, 0.15);
        }

        .agentSearch input {
          background: transparent;
          border: 0;
          color: #21232c;
          flex: 1;
          font: inherit;
          font-size: 13px;
          min-width: 0;
          outline: none;
        }

        .agentGreeting {
          align-items: center;
          color: #5b5f66;
          display: flex;
          font-size: 14px;
          gap: 10px;
          justify-content: flex-end;
          min-width: 0;
          white-space: nowrap;
        }

        .agentGreeting strong {
          color: #21232c;
          font-weight: 700;
        }

        .agentAccount {
          position: relative;
        }

        .agentAccountButton {
          align-items: center;
          background: #e2650f;
          border: 0;
          border-radius: 999px;
          color: #ffffff;
          cursor: pointer;
          display: flex;
          font-size: 13px;
          font-weight: 800;
          height: 32px;
          justify-content: center;
          width: 32px;
        }

        .agentAccountPanel {
          background: #ffffff;
          border: 1px solid #e3e6ea;
          border-radius: 10px;
          box-shadow: 0 12px 32px rgba(21, 32, 43, 0.16);
          padding: 8px;
          position: absolute;
          right: 0;
          top: calc(100% + 8px);
          width: 240px;
          z-index: 80;
        }

        .agentAccountPanel header {
          border-bottom: 1px solid #eef1f4;
          display: grid;
          gap: 2px;
          margin-bottom: 6px;
          padding: 6px 8px 10px;
        }

        .agentAccountPanel header strong {
          color: #21232c;
          font-size: 14px;
        }

        .agentAccountPanel header small {
          color: #8a8e94;
          font-size: 12px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .agentAccountPanel button {
          align-items: center;
          background: none;
          border: 0;
          border-radius: 6px;
          color: #344054;
          cursor: pointer;
          display: flex;
          font: inherit;
          font-size: 13px;
          gap: 8px;
          padding: 8px;
          width: 100%;
        }

        .agentAccountPanel button:hover {
          background: #f4f6f8;
        }

        .agentThemePicker {
          border-bottom: 1px solid #eef1f4;
          display: grid;
          gap: 6px;
          grid-template-columns: repeat(3, 1fr);
          margin-bottom: 6px;
          padding: 4px 4px 10px;
        }

        .agentAccountPanel .agentThemePicker button {
          border: 1px solid #e3e6ea;
          flex-direction: column;
          font-size: 11px;
          font-weight: 700;
          gap: 3px;
          padding: 7px 2px;
        }

        .agentAccountPanel .agentThemePicker button.active {
          background: #fff4ea;
          border-color: #f3842b;
          color: #c2560c;
        }

        .agentAccountPanel button svg {
          height: 16px;
          width: 16px;
        }

        @media (max-width: 899px) {
          .agentTopbar {
            grid-template-columns: 1fr auto;
          }
          .agentTopbarTitle {
            display: none;
          }
          .agentGreeting > span {
            display: none;
          }
        }

        .agentNotifPanel {
          left: calc(100% + 12px);
          position: absolute;
          top: 0;
        }

        @media (max-width: 899px) {
          .agentSidebar {
            flex-direction: row;
            gap: 10px;
            height: auto;
            padding: 0 12px 0 10px;
            position: sticky;
            width: 100%;
          }

          .agentBrandMark {
            align-self: flex-start;
            padding: 11px 4px 9px;
            width: 50px;
          }

          .agentBrandMark img {
            width: 42px;
          }

          .agentNav,
          .agentBottom {
            display: flex;
            gap: 8px;
          }

          .agentBottom {
            margin-left: auto;
            margin-top: 0;
          }

          .agentTooltip {
            display: none;
          }

          .agentNotifPanel {
            left: 0;
            top: calc(100% + 8px);
          }
        }
      `}</style>
    </aside>
    </>
  );
}
