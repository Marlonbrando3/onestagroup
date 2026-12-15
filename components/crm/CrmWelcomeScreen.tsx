import type { ReactNode } from "react";

// Wspólny, animowany ekran powitania CRM: sprawdzanie dostępu, logowanie i wczytywanie lejka.
export default function CrmWelcomeScreen({
  emoji,
  title,
  subtitle,
}: {
  emoji: string;
  title: ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="crmGreetingLoader" role="status" aria-live="polite">
      <div className="crmGreetingOrbit" aria-hidden="true">
        <span>🏡</span>
        <span>🌴</span>
        <span>🔑</span>
        <span>☀️</span>
      </div>
      <span aria-hidden="true" className="crmGreetingEmoji">
        {emoji}
      </span>
      <p className="crmGreetingText">{title}</p>
      {subtitle ? (
        <p className="crmGreetingSub">
          <span aria-hidden="true" className="crmGreetingSpinner" />
          {subtitle}
          <span aria-hidden="true" className="crmGreetingDots">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>
      ) : null}
      <style jsx>{`
        .crmGreetingLoader {
          align-items: center;
          animation: crmGreetingIn 0.45s ease-out both;
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 40px 24px;
          position: relative;
          text-align: center;
        }

        .crmGreetingOrbit {
          height: 230px;
          left: 50%;
          pointer-events: none;
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          width: 420px;
        }

        .crmGreetingOrbit span {
          animation: crmGreetingFloat 3.2s ease-in-out infinite;
          font-size: 22px;
          opacity: 0.55;
          position: absolute;
        }

        .crmGreetingOrbit span:nth-child(1) {
          left: 4%;
          top: 14%;
        }

        .crmGreetingOrbit span:nth-child(2) {
          animation-delay: -0.8s;
          right: 6%;
          top: 6%;
        }

        .crmGreetingOrbit span:nth-child(3) {
          animation-delay: -1.6s;
          bottom: 8%;
          left: 12%;
        }

        .crmGreetingOrbit span:nth-child(4) {
          animation-delay: -2.4s;
          bottom: 14%;
          right: 10%;
        }

        .crmGreetingEmoji {
          animation: crmGreetingBounce 1.6s ease-in-out infinite;
          display: inline-block;
          font-size: 54px;
          line-height: 1;
        }

        .crmGreetingText {
          color: rgb(var(--crm-fg-21232c));
          font-size: 24px;
          font-weight: 500;
          letter-spacing: -0.01em;
          margin: 6px 0 0;
        }

        .crmGreetingText strong {
          color: rgb(var(--crm-fg-216e63));
          font-weight: 700;
        }

        .crmGreetingSub {
          align-items: center;
          background: rgb(var(--crm-bg-ffffff));
          border: 1px solid rgb(var(--crm-bd-dfe5ea));
          border-radius: 999px;
          box-shadow: 0 6px 18px rgba(21, 32, 43, 0.08);
          color: rgb(var(--crm-fg-344054));
          display: inline-flex;
          font-size: 14px;
          font-weight: 600;
          gap: 10px;
          margin: 10px 0 0;
          padding: 9px 18px 9px 12px;
        }

        .crmGreetingSpinner {
          animation: crmGreetingSpin 0.8s linear infinite;
          border: 2.5px solid rgb(var(--crm-bd-d7e4e1));
          border-radius: 50%;
          border-top-color: rgb(var(--crm-bd-216e63));
          display: inline-block;
          flex-shrink: 0;
          height: 18px;
          width: 18px;
        }

        @keyframes crmGreetingSpin {
          to {
            transform: rotate(360deg);
          }
        }

        .crmGreetingDots span {
          animation: crmGreetingDot 1.2s ease-in-out infinite;
          display: inline-block;
        }

        .crmGreetingDots span:nth-child(2) {
          animation-delay: 0.2s;
        }

        .crmGreetingDots span:nth-child(3) {
          animation-delay: 0.4s;
        }

        @keyframes crmGreetingIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes crmGreetingBounce {
          0%,
          100% {
            transform: translateY(0) rotate(0deg);
          }
          30% {
            transform: translateY(-10px) rotate(-6deg);
          }
          60% {
            transform: translateY(0) rotate(4deg);
          }
        }

        @keyframes crmGreetingFloat {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-9px);
          }
        }

        @keyframes crmGreetingDot {
          0%,
          100% {
            opacity: 0.2;
          }
          50% {
            opacity: 1;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .crmGreetingLoader,
          .crmGreetingEmoji,
          .crmGreetingOrbit span,
          .crmGreetingDots span {
            animation: none;
          }
          .crmGreetingSpinner {
            animation-duration: 2.4s;
          }
        }

        @media (max-width: 600px) {
          .crmGreetingOrbit {
            width: 300px;
          }
          .crmGreetingText {
            font-size: 20px;
          }
        }

      `}</style>
    </div>
  );
}
