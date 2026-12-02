import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { FaChartLine, FaLayerGroup, FaPlus, FaSignOutAlt } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import { canAccessCrm } from "@/components/crm/users";
import AgentNotifications from "@/components/agent/AgentNotifications";

type AgentHeaderProps = {
  agentName?: string;
  active: "offers" | "presentations" | "editor";
};

// Strefa agenta: pasek boczny w stylu CRM (pomarańczowy, logo ONE SARI na białej metce).
// Na telefonie pasek jest u góry ekranu.
export default function AgentHeader({ agentName, active }: AgentHeaderProps) {
  const router = useRouter();
  const [hasCrm, setHasCrm] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setHasCrm(canAccessCrm(data.session?.user?.email)));
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/agentlogin");
  };

  const initials = String(agentName || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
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
          <FaChartLine aria-hidden="true" />
          <span>CRM</span>
        </Link>
      ) : null}

      <nav className="agentNav">
        <AgentNotifications variant="sidebar" />
        <Link aria-label="Stwórz prezentację" className={`agentNavItem ${active === "offers" ? "active" : ""}`} href="/agent">
          <FaPlus aria-hidden="true" />
          <span className="agentTooltip">Stwórz prezentację</span>
        </Link>
        <Link
          aria-label="Prezentacje"
          className={`agentNavItem ${active === "presentations" || active === "editor" ? "active" : ""}`}
          href="/agent/prezentacje"
        >
          <FaLayerGroup aria-hidden="true" />
          <span className="agentTooltip">Prezentacje</span>
        </Link>
      </nav>

      <div className="agentBottom">
        {initials ? (
          <span className="agentAvatar" title={agentName}>
            {initials}
            <span className="agentTooltip">{agentName}</span>
          </span>
        ) : null}
        <button aria-label="Wyloguj" className="agentNavItem agentLogout" type="button" onClick={logout}>
          <FaSignOutAlt aria-hidden="true" />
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
          height: 19px;
          width: 19px;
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
          height: 18px;
          width: 18px;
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

        .agentAvatar {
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
  );
}
