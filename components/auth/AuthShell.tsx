import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FaArrowLeft } from "react-icons/fa";
import { HomeMontserratSans, HomePlayfairSans } from "@/fonts/homeFonts";

// Wspólny wygląd ekranów logowania (CRM, strefa agenta, reset hasła).
export const authInputClass =
  "h-[52px] rounded-xl border border-[#d8d0c3] bg-[#fcfbf8] px-4 text-[14px] font-medium text-[#182334] outline-none transition placeholder:text-slate-400 focus:border-[#b8954c] focus:ring-4 focus:ring-[#b8954c]/10";
export const authLabelClass = "grid gap-2 text-[12px] font-bold text-[#334155]";
export const authButtonClass =
  "mt-2 flex min-h-[52px] items-center justify-center gap-3 rounded-full bg-[#182334] px-6 text-[12px] font-bold uppercase tracking-[0.13em] text-white shadow-[0_14px_28px_rgba(24,35,52,0.18)] transition hover:bg-[#b8954c] disabled:cursor-wait disabled:opacity-60";
export const authLinkClass =
  "text-[12px] font-bold text-[#7b6844] underline-offset-4 transition hover:text-[#182334] hover:underline";

export function AuthAlert({ tone = "error", children }: { tone?: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-[13px] font-semibold ${
        tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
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
        className={`${HomeMontserratSans.className} relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4efe6] px-5 py-10 text-[#182334]`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(184,149,76,0.20),transparent_34%),radial-gradient(circle_at_bottom_right,rgba(24,35,52,0.12),transparent_38%)]" />
        <div className="absolute -left-28 bottom-[-180px] h-[420px] w-[420px] rounded-full border border-[#b8954c]/25" />
        <div className="absolute -right-24 top-[-190px] h-[460px] w-[460px] rounded-full border border-[#182334]/10" />

        <section className="relative grid w-full max-w-[1040px] overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-[0_30px_90px_rgba(24,35,52,0.16)] lg:grid-cols-[0.92fr_1.08fr]">
          <div className="relative hidden min-h-[650px] overflow-hidden bg-[#182334] p-12 text-white lg:flex lg:flex-col lg:justify-between">
            <div className="absolute inset-0 bg-[linear-gradient(145deg,rgba(184,149,76,0.28),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.10),transparent_38%)]" />
            <Link href="/" aria-label="Onesta Group — strona główna" className="relative block h-[58px] w-[190px] rounded-xl bg-white px-3">
              <Image src="/logotype_full_new.svg" alt="Onesta Group" fill sizes="190px" className="object-contain p-2" priority />
            </Link>
            <div className="relative max-w-[380px]">
              <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-full border border-[#d6b66f]/70 bg-white/10 text-[23px] text-[#e0c280]">
                {icon}
              </div>
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.2em] text-[#d6b66f]">{panelEyebrow}</p>
              <h1 className={`${HomePlayfairSans.className} text-[48px] leading-[1.05]`}>{panelTitle}</h1>
              <p className="mt-6 text-[14px] leading-7 text-slate-300">{panelText}</p>
            </div>
            <p className="relative text-[11px] leading-5 text-slate-400">
              {panelFootnote || "Dostęp do kont jest nadawany przez administratora Onesta Group."}
            </p>
          </div>

          <div className="flex min-h-[650px] flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
            <div className="mb-10 flex items-center justify-between lg:hidden">
              <Link href="/" aria-label="Onesta Group — strona główna" className="relative block h-[52px] w-[164px]">
                <Image src="/logotype_full_new.svg" alt="Onesta Group" fill sizes="164px" className="object-contain" priority />
              </Link>
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d7c8ad] text-[#182334]">{icon}</div>
            </div>
            <Link
              href="/"
              className="mb-9 inline-flex w-fit items-center gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-[#7b6844] transition hover:text-[#182334]"
            >
              <FaArrowLeft aria-hidden="true" />
              Wróć na stronę
            </Link>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9b7a36]">{eyebrow}</p>
              <h2 className={`${HomePlayfairSans.className} mt-3 text-[40px] leading-tight sm:text-[46px]`}>{title}</h2>
              {description ? <p className="mt-4 text-[14px] leading-6 text-slate-500">{description}</p> : null}
              {children}
              {footer ? <div className="mt-7 text-center text-[11px] leading-5 text-slate-400">{footer}</div> : null}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
