import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FaArrowLeft } from "react-icons/fa";
import { HomeMontserratSans, HomePlayfairSans } from "@/fonts/homeFonts";

// Wspólny wygląd ekranów logowania (CRM, strefa agenta, reset hasła):
// pełnoekranowe zdjęcie wybrzeża w złotym świetle + szklana karta z formularzem.
export const authInputClass =
  "h-[52px] rounded-2xl border border-[#e3d8c4] bg-white/90 px-4 text-[14px] font-medium text-[#182334] shadow-[inset_0_1px_2px_rgba(24,35,52,0.04)] outline-none transition placeholder:text-slate-400 focus:border-[#c99a45] focus:bg-white focus:ring-4 focus:ring-[#e8b75e]/20";
export const authLabelClass = "grid gap-2 text-[12px] font-bold text-[#334155]";
export const authButtonClass =
  "mt-2 flex min-h-[54px] items-center justify-center gap-3 rounded-full bg-[linear-gradient(135deg,#f0cf86_0%,#d6a650_55%,#c08a3a_100%)] px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-[#182334] shadow-[0_16px_34px_rgba(201,154,69,0.38)] transition hover:-translate-y-px hover:shadow-[0_20px_40px_rgba(201,154,69,0.48)] hover:brightness-105 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0";
export const authLinkClass =
  "text-[12px] font-bold text-[#9b7a36] underline-offset-4 transition hover:text-[#182334] hover:underline";

export function AuthAlert({ tone = "error", children }: { tone?: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-2xl border px-4 py-3 text-[13px] font-semibold ${
        tone === "error" ? "border-red-200 bg-red-50/90 text-red-700" : "border-emerald-200 bg-emerald-50/90 text-emerald-800"
      }`}
    >
      {children}
    </p>
  );
}

export default function AuthShell({
  pageTitle,
  icon,
  panelEyebrow,
  panelTitle,
  panelText,
  panelFootnote,
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  pageTitle: string;
  icon: ReactNode;
  panelEyebrow: string;
  panelTitle: string;
  panelText: string;
  panelFootnote?: string;
  eyebrow: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <main
        className={`${HomeMontserratSans.className} relative flex min-h-screen items-center justify-center overflow-hidden bg-[#182334] px-4 py-8 text-[#182334] sm:px-6 lg:px-10`}
      >
        <Image
          src="/form-one/assets/costa-del-sol-hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="authBgImage object-cover object-[60%_center]"
        />
        {/* ciepłe, „zachodzące” światło: ciemniej z lewej (tekst), złota poświata z prawej */}
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(14,22,38,0.86)_0%,rgba(14,22,38,0.62)_34%,rgba(14,22,38,0.22)_62%,rgba(14,22,38,0.10)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_8%,rgba(255,206,120,0.45),transparent_38%),radial-gradient(circle_at_10%_100%,rgba(232,183,94,0.22),transparent_42%)] mix-blend-screen" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(to_top,rgba(14,22,38,0.55),transparent)] lg:hidden" />

        <div className="relative grid w-full max-w-[1180px] items-center gap-8 lg:grid-cols-[1fr_470px] lg:gap-16">
          {/* lewa strona – marka i opis (desktop) */}
          <section className="hidden text-white lg:flex lg:min-h-[640px] lg:flex-col lg:justify-between lg:py-4">
            <Link href="/" aria-label="Onesta Group — strona główna" className="relative block h-[64px] w-[240px]">
              <Image src="/logotype_full_new.svg" alt="Onesta Group" fill sizes="240px" className="object-contain object-left drop-shadow-[0_4px_18px_rgba(0,0,0,0.35)]" priority />
            </Link>
            <div className="max-w-[520px]">
              <span className="mb-6 inline-flex items-center gap-3 rounded-full border border-white/25 bg-white/10 py-2 pl-2 pr-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#f3d897] backdrop-blur-md">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#f0cf86,#c99a45)] text-[14px] text-[#182334]">
                  {icon}
                </span>
                {panelEyebrow}
              </span>
              <h1 className={`${HomePlayfairSans.className} text-[60px] leading-[1.02] drop-shadow-[0_6px_30px_rgba(0,0,0,0.35)]`}>
                {panelTitle}
              </h1>
              <p className="mt-6 max-w-[440px] text-[15px] leading-7 text-white/80">{panelText}</p>
            </div>
            <p className="text-[11px] leading-5 text-white/75 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
              {panelFootnote || "Dostęp do kont jest nadawany przez administratora Onesta Group."}
            </p>
          </section>

          {/* karta z formularzem */}
          <section className="mx-auto w-full max-w-[470px]">
            <Link href="/" aria-label="Onesta Group — strona główna" className="relative mx-auto mb-6 block h-[54px] w-[200px] lg:hidden">
              <Image src="/logotype_full_new.svg" alt="Onesta Group" fill sizes="200px" className="object-contain drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]" priority />
            </Link>
            <div className="authCard relative overflow-hidden rounded-[30px] border border-white/60 bg-white/[0.86] px-6 py-9 shadow-[0_40px_100px_rgba(10,18,32,0.45)] backdrop-blur-2xl sm:px-10 sm:py-11">
              <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-[radial-gradient(circle,rgba(240,207,134,0.55),transparent_68%)]" />
              <div className="relative">
                <Link
                  href="/"
                  className="mb-8 inline-flex w-fit items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#9b7a36] transition hover:text-[#182334]"
                >
                  <FaArrowLeft aria-hidden="true" />
                  Wróć na stronę
                </Link>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b58a3c]">{eyebrow}</p>
                <h2 className={`${HomePlayfairSans.className} mt-2 text-[38px] leading-tight sm:text-[44px]`}>{title}</h2>
                {description ? <p className="mt-3 text-[14px] leading-6 text-slate-500">{description}</p> : null}
                {children}
                {footer ? <div className="mt-7 text-center text-[11px] leading-5 text-slate-400">{footer}</div> : null}
              </div>
            </div>
          </section>
        </div>
        <style jsx global>{`
          @keyframes authKenBurns {
            from { transform: scale(1.06); }
            to { transform: scale(1.0); }
          }
          .authBgImage { animation: authKenBurns 18s ease-out both; }
          @keyframes authCardIn {
            from { opacity: 0; transform: translateY(14px); }
            to { opacity: 1; transform: none; }
          }
          .authCard { animation: authCardIn 0.6s ease-out both; }
          @media (prefers-reduced-motion: reduce) {
            .authBgImage, .authCard { animation: none; }
          }
        `}</style>
      </main>
    </>
  );
}
