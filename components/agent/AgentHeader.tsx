import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { pickCrmGreeting, type CrmGreeting } from "@/components/crm/greetings";
import { supabase } from "@/lib/supabaseClient";
import { canAccessCrm } from "@/components/crm/users";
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

// Strefa agenta: pasek boczny w stylu CRM (pomarańczowy, logo ONE SARI na białej metce).
// Na telefonie pasek jest u góry ekranu.
export default function AgentHeader({ agentName, active }: AgentHeaderProps) {
  const router = useRouter();
  const [hasCrm, setHasCrm] = useState(false);
  const [greeting, setGreeting] = useState<CrmGreeting | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email;
      setHasCrm(canAccessCrm(email));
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
    <div className="agentTopbar">
      <p className="agentGreeting">
        {greeting && firstName ? (
          <>
            {greeting.before}
            <strong>{greeting.title || firstName}</strong>
            {greeting.after} <span aria-hidden="true">{greeting.emoji}</span>
          </>
        ) : (
          <span className="agentGreetingPlaceholder">Strefa agenta</span>
        )}
      </p>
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
    </div>
    <aside className="agentSidebar" aria-label="Strefa agenta">
      <Link aria-label="ONE SARI – strona główna strefy agenta" className="agentBrandMark" href="/agent">
        <Image alt="ONE SARI" height={15} priority src="/oneSARI-vertical.png" width={52} />
      </Link>

      {hasCrm ? (
        <Link
          aria-label="CRM (otwiera się w nowej karcie)"
          className="agentCrmLink"
          href="/crm"
          rel="noopener"
          target="_blank"
          title="CRM – lejek i klienci (nowa karta)"
        >
          <CrmIcon />
          <span>CRM</span>
        </Link>
      ) : null}

      <nav className="agentNav">
        <AgentNotifications variant="sidebar" />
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
          width: 52px;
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

        .agentTopbar {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 12px 20px;
          justify-content: space-between;
          margin: 0 auto;
          max-width: 1600px;
          padding: 18px 16px 0;
        }

        @media (min-width: 1024px) {
          .agentTopbar {
            padding: 20px 32px 0;
          }
        }

        .agentGreeting {
          color: #334155;
          font-size: 18px;
          margin: 0;
        }

        .agentGreeting strong {
          color: #c2560c;
        }

        .agentGreetingPlaceholder {
          color: #9b7a36;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        .agentSearch {
          align-items: center;
          background: #ffffff;
          border: 1px solid #ddd3c4;
          border-radius: 999px;
          color: #9a8f80;
          display: flex;
          gap: 8px;
          height: 40px;
          padding: 0 14px;
          width: min(360px, 100%);
        }

        .agentSearch:focus-within {
          border-color: #f3842b;
          box-shadow: 0 0 0 3px rgba(243, 132, 43, 0.15);
        }

        .agentSearch input {
          background: transparent;
          border: 0;
          color: #182334;
          flex: 1;
          font: inherit;
          font-size: 13px;
          min-width: 0;
          outline: none;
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
