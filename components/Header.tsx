import { PropertiesNavigation, MobilePropertiesNavigation } from "./PropertiesNavigation";
import { menuScope } from "@/lib/propertyNavigation";
import { parseCatalogPath, catalogRoutePath } from "@/lib/catalogRouting";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { FiChevronDown } from "react-icons/fi";
import { useRouter } from "next/router";
import { FaRegUser } from "react-icons/fa";
import { HomeHandwritingFont, HomeMontserratSans as MontserratSans } from "../fonts/homeFonts";
import { localePath, SiteLocale } from "@/lib/i18n";
import overlayStyles from "@/styles/headerOverlay.module.css";

type HeaderProps = {
  /** Odręczny podpis pod logo, np. „Z wami już od 9 lat” (tylko wybrane strony). */
  logoTagline?: string;
  handleConsultationPopUp?: () => void;
  handleShowOffersPopup?: () => void;
  loadLoader?: () => void;
  locale?: SiteLocale;
  languagePaths?: Partial<Record<SiteLocale, string>>;
  /**
   * Katalog ofert: strona zaczyna się zdjęciem pod menu, więc na samej górze belka jest przezroczysta.
   * Menu jest wyśrodkowane i ma szerokość wyszukiwarki: "wide" = Hiszpania PL, "narrow" = Cypr i EN.
   */
  overHero?: "wide" | "narrow";
};

const ConsultationPopup = dynamic(
  () => import("./consulatation/consultation"),
  { ssr: false },
);

export default function Header({
  handleConsultationPopUp,
  handleShowOffersPopup,
  locale = "pl",
  languagePaths,
  logoTagline,
  overHero,
}: HeaderProps) {
  const router = useRouter();
  const isHomepage = router.pathname === "/" || router.pathname === "/en";
  const [menuOpen, setMenuOpen] = useState(false);
  const [consultationOpen, setConsultationOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overHero]);
  const overlay = overHero && !scrolled && !menuOpen;
  const isEn = locale === "en";
  const paths = localePath[locale];
  const navItems: { label: string; href: string; children?: { label: string; href: string }[] }[] = isEn
    ? [
        { label: "About us", href: paths.about },
        { label: "Investor trip", href: paths.investorTrip },
      ]
    : [
        {
          label: "O nas",
          href: "/aboutus",
          children: [
            { label: "Poznaj nas", href: "/aboutus" },
            { label: "Polskie biuro nieruchomości w Hiszpanii", href: "/polskie-biuro-nieruchomosci-w-hiszpanii" },
          ],
        },
        { label: "Blog", href: "/blog" },
        { label: "Newsletter", href: "/newsletter" },
        { label: "Pobyt inwestorski", href: paths.investorTrip },
      ];

  const closeMenu = () => setMenuOpen(false);
  const toggleLocalConsultation = () => setConsultationOpen((open) => !open);

  const handleBackToMainPage = () => {
    window.localStorage.clear();
    closeMenu();
  };

  const handleConsultationClick = () => {
    closeMenu();
    if (handleConsultationPopUp) {
      handleConsultationPopUp();
      return;
    }
    toggleLocalConsultation();
  };

  const handleOffersClick = () => {
    closeMenu();
    handleShowOffersPopup?.();
  };

  const buildLanguageHref = (targetLocale: SiteLocale) => {
    if (languagePaths?.[targetLocale]) return languagePaths[targetLocale]!;
    const [pathname, query = ""] = (router.asPath || "/").split("?");
    const suffix = query ? `?${query}` : "";
    const catalogRoute = !router.query.id && parseCatalogPath(pathname);
    if (catalogRoute)
      return catalogRoutePath(catalogRoute, targetLocale) + suffix;

    if (targetLocale === "en") {
      if (pathname === "/" || pathname === "") return `/en${suffix}`;
      if (pathname === "/aboutus") return `/en/about-us${suffix}`;
      if (pathname === "/pobytinwestorski") return `/en/investor-trip${suffix}`;
      if (pathname.startsWith("/nieruchomosci/")) {
        return `${pathname.replace("/nieruchomosci/", "/en/properties/")}${suffix}`;
      }
      if (pathname.startsWith("/en")) return `${pathname}${suffix}`;
      return `/en${suffix}`;
    }

    if (pathname === "/en") return `/${suffix}`;
    if (pathname === "/en/about-us") return `/aboutus${suffix}`;
    if (pathname === "/en/investor-trip") return `/pobytinwestorski${suffix}`;
    if (pathname.startsWith("/en/properties/")) {
      return `${pathname.replace("/en/properties/", "/nieruchomosci/")}${suffix}`;
    }
    if (!pathname.startsWith("/en")) return `${pathname}${suffix}`;
    return `/${suffix}`;
  };

  const languageItems: Array<{ label: string; locale: SiteLocale }> = [
    { label: "PL", locale: "pl" },
    { label: "EN", locale: "en" },
  ];

  const LanguageSwitcher = ({ mobile = false }: { mobile?: boolean }) => (
    <div
      className={
        mobile ? "border-b border-[#e8ddca] py-4" : "group relative py-2"
      }
    >
      {mobile ? (
        <>
          <p className="mb-3 text-[13px] font-extrabold uppercase tracking-[0.12em] text-[#9b7a36]">
            {isEn ? "Language" : "Język"}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {languageItems.map((item) => (
              <Link
                key={item.locale}
                href={buildLanguageHref(item.locale)}
                onClick={closeMenu}
                className={`flex h-11 items-center justify-center rounded-full border px-5 text-[12px] font-bold uppercase tracking-[0.12em] transition ${
                  locale === item.locale
                    ? "border-[#182334] bg-[#182334] text-white"
                    : "border-[#d7c8ad] bg-white text-[#182334]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            data-hero="link"
            className="flex h-11 items-center gap-2 whitespace-nowrap bg-transparent px-2 text-[12px] font-bold uppercase tracking-[0.12em] text-[#182334] underline-offset-4 transition hover:text-[#9b7a36] hover:underline"
            aria-label={isEn ? "Change language" : "Zmień język"}
          >
            {locale.toUpperCase()}
            <span className="text-[10px] text-[#9b7a36]">▾</span>
          </button>
          <div className="pointer-events-none absolute right-0 top-full z-50 min-w-[96px] border border-[#e5dac7] bg-white p-2 opacity-0 shadow-xl transition group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
            {languageItems.map((item) => (
              <Link
                key={item.locale}
                href={buildLanguageHref(item.locale)}
                onClick={closeMenu}
                className={`block whitespace-nowrap px-3 py-3 text-center text-[13px] font-bold uppercase tracking-[0.12em] underline-offset-4 transition hover:text-[#9b7a36] hover:underline ${
                  locale === item.locale ? "text-[#9b7a36]" : "text-[#334155]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );

  const contactLink = (
    <Link
      href="#contact"
      scroll={false}
      data-hero="link"
      className="whitespace-nowrap px-3 py-3 text-[12px] 2xl:px-4 2xl:text-[13px] font-semibold uppercase tracking-[0.08em] text-[#334155] transition hover:text-[#9b7a36]"
    >
      {isEn ? "Contact" : "Kontakt"}
    </Link>
  );

  return (
    <>
      {consultationOpen && (
        <ConsultationPopup
          locale={locale}
          handleConsultationPopUp={toggleLocalConsultation}
          ConsultationsShowed={consultationOpen}
        />
      )}
      <header
        className={`${MontserratSans.className} ${overHero ? overlayStyles.header : ""} ${overlay ? overlayStyles.overlay : ""} fixed left-0 top-0 z-40 w-full border-b border-[#ebe7e0] bg-white/95 text-[#182334] shadow-[0_10px_30px_rgba(24,35,52,0.08)] backdrop-blur-xl`}
      >
        <div className={`mx-auto flex h-[74px] items-center justify-between xl:h-[82px] ${
          overHero
            ? `w-[90vw] gap-5 lg:w-[calc(100%-50px)] xl:grid xl:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] xl:gap-3 ${overHero === "wide" ? "xl:w-[86%] xl:max-w-[1440px]" : "xl:w-[86vw] xl:max-w-[1200px]"}`
            : "w-11/12 max-w-7xl gap-5 xl:w-[calc(100%-50px)] xl:max-w-[1760px] xl:justify-start xl:gap-4 2xl:gap-6"
        }`}>
          <Link
            href={paths.home}
            data-hero="logo"
            onClick={handleBackToMainPage}
            aria-label={
              isEn ? "Onesta Group - homepage" : "Onesta Group - strona główna"
            }
            className={`relative block h-[45px] w-[139px] shrink-0 xl:mr-5 xl:h-[50px] xl:w-[162px] ${logoTagline ? "-translate-y-[7px]" : ""}`}
          >
            <Image
              src="/logotype_full_new.svg"
              alt="Onesta Group"
              fill
              sizes="162px"
              className="object-contain"
            />
            {logoTagline ? (
              <span
                className={`${HomeHandwritingFont.className} pointer-events-none absolute left-1/2 top-full -mt-[3px] -translate-x-1/2 whitespace-nowrap text-center text-[19px] leading-none text-[#9b7a36] xl:text-[21px]`}
              >
                {logoTagline}
                {/* odręczne podkreślenie – cienkie pociągnięcie piórem */}
                <svg
                  aria-hidden="true"
                  className="absolute -bottom-[3px] left-[4%] h-[5px] w-[92%] overflow-visible"
                  preserveAspectRatio="none"
                  viewBox="0 0 120 6"
                >
                  <path d="M1 4.2 C 26 1.4, 58 5.6, 90 2.6 S 116 2.2, 119 3.4" fill="none" stroke="#b8954c" strokeLinecap="round" strokeWidth="1.1" />
                </svg>
              </span>
            ) : null}
          </Link>

          <nav data-hero="menu" aria-label={isEn ? "Main navigation" : "Menu główne"} className={`hidden self-stretch items-center gap-0 xl:flex 2xl:gap-1 ${overHero ? "justify-center" : "justify-end xl:ml-auto"}`}>
            <PropertiesNavigation key={router.asPath} locale={locale} scope={menuScope(router.asPath)} onConsultation={handleConsultationClick} />
            {navItems.map((item) =>
              item.children ? (
                <div key={item.href} className="group relative self-center">
                  <Link
                    href={item.href}
                    onClick={closeMenu}
                    aria-haspopup="true"
                    data-hero="link"
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-3 text-[12px] font-semibold uppercase tracking-[0.08em] 2xl:px-4 2xl:text-[13px] text-[#334155] transition hover:bg-[#f6f3ee] hover:text-[#9b7a36] group-hover:text-[#9b7a36]"
                  >
                    {item.label}
                    <FiChevronDown aria-hidden="true" className="h-4 w-4 transition group-hover:rotate-180" />
                  </Link>
                  <div className="pointer-events-none absolute left-0 top-full z-50 pt-2 opacity-0 transition group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                    <ul className="min-w-[340px] rounded-2xl border border-[#ebe7e0] bg-white p-2 shadow-[0_18px_40px_rgba(24,35,52,0.14)]">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            onClick={closeMenu}
                            className="block rounded-xl px-4 py-3 text-[13px] font-semibold text-[#334155] transition hover:bg-[#f6f3ee] hover:text-[#9b7a36]"
                          >
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  data-hero="link"
                  // Newsletter chowamy na węższych laptopach (do 1439 px), żeby menu mieściło się w jednym rzędzie.
                  className={`whitespace-nowrap rounded-full px-3 py-3 text-[12px] font-semibold uppercase tracking-[0.08em] 2xl:px-4 2xl:text-[13px] text-[#334155] transition hover:bg-[#f6f3ee] hover:text-[#9b7a36] ${item.href === "/newsletter" ? "max-[1439px]:hidden" : ""}`}
                >
                  {item.label}
                </Link>
              ),
            )}
            {overHero && contactLink}
          </nav>

          <div className="hidden shrink-0 items-center justify-end gap-2 xl:flex 2xl:gap-3">
            {handleShowOffersPopup && (
              <button
                type="button"
                onClick={handleOffersClick}
                data-hero="pill"
                className="h-11 whitespace-nowrap rounded-full border border-[#d7c8ad] bg-white px-4 2xl:px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#9b7a36] transition hover:border-[#b8954c] hover:bg-[#fffaf0]"
              >
                {isEn ? "TOP 10 offers" : "TOP 10 ofert"}
              </button>
            )}
            <button
              type="button"
              onClick={handleConsultationClick}
              className="h-11 whitespace-nowrap rounded-full border border-[#b8954c] bg-[#182334] px-4 2xl:px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-white shadow-[0_12px_26px_rgba(24,35,52,0.18)] transition hover:border-[#182334] hover:bg-[#b8954c]"
            >
              {isEn ? "Book a consultation" : "Umów konsultację"}
            </button>
            {!overHero && contactLink}
            <LanguageSwitcher />
            {/* Strefa agenta – ikona na każdej podstronie. */}
            <Link
              href="/agentlogin"
              aria-label={isEn ? "Agent zone" : "Strefa agenta"}
              title={isEn ? "Agent zone" : "Strefa agenta"}
              data-hero="pill"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#b8954c] bg-white text-[18px] text-[#182334] shadow-sm transition hover:bg-[#182334] hover:text-white ${overHero ? "ml-2 -mr-[60px]" : ""}`}
            >
              <FaRegUser aria-hidden="true" />
              <span className="sr-only">{isEn ? "Agent zone" : "Strefa agenta"}</span>
            </Link>
          </div>

          <button
            type="button"
            aria-label={
              menuOpen
                ? isEn
                  ? "Close menu"
                  : "Zamknij menu"
                : isEn
                  ? "Open menu"
                  : "Otwórz menu"
            }
            aria-expanded={menuOpen}
            data-hero="pill"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#d7c8ad] bg-white text-[#182334] shadow-sm xl:hidden"
          >
            <span className="relative h-4 w-5">
              <span
                className={`absolute left-0 top-0 h-[2px] w-5 rounded-full bg-current transition ${
                  menuOpen ? "translate-y-[7px] rotate-45" : ""
                }`}
              />
              <span
                className={`absolute left-0 top-[7px] h-[2px] w-5 rounded-full bg-current transition ${
                  menuOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`absolute left-0 top-[14px] h-[2px] w-5 rounded-full bg-current transition ${
                  menuOpen ? "-translate-y-[7px] -rotate-45" : ""
                }`}
              />
            </span>
          </button>
        </div>

        <div
          hidden={!menuOpen}
          className={`xl:hidden ${
            menuOpen
              ? "pointer-events-auto max-h-[calc(100dvh-74px)] overflow-y-auto overscroll-contain opacity-100"
              : "pointer-events-none max-h-0 opacity-0"
          } border-t border-[#ebe7e0] bg-white shadow-[0_18px_32px_rgba(24,35,52,0.12)] transition-all duration-300`}
        >
          <nav className="mx-auto flex w-11/12 max-w-7xl flex-col py-4">
            <MobilePropertiesNavigation locale={locale} scope={menuScope(router.asPath)} onNavigate={closeMenu} />
            {navItems.map((item) =>
              item.children ? (
                <div key={item.href} className="border-b border-[#e8ddca] py-4">
                  <p className="text-[14px] font-semibold uppercase tracking-[0.08em] text-[#27364a]">{item.label}</p>
                  <ul className="mt-2 space-y-1 pl-4">
                    {item.children.map((child) => (
                      <li key={child.href}>
                        <Link href={child.href} onClick={closeMenu} className="block py-2 text-[14px] font-medium text-[#475569]">
                          {child.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={item.href === "/" ? handleBackToMainPage : closeMenu}
                  className="border-b border-[#e8ddca] py-4 text-[14px] font-semibold uppercase tracking-[0.08em] text-[#27364a]"
                >
                  {item.label}
                </Link>
              ),
            )}
            {(
              <Link
                href="/agentlogin"
                onClick={closeMenu}
                className="flex items-center gap-3 border-b border-[#e8ddca] py-4 text-[14px] font-semibold uppercase tracking-[0.08em] text-[#27364a]"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#b8954c] bg-white text-[#182334]">
                  <FaRegUser aria-hidden="true" />
                </span>
                {isEn ? "Agent zone" : "Strefa agenta"}
              </Link>
            )}
            <LanguageSwitcher mobile />

            <div className="grid gap-3 pt-4 sm:grid-cols-2">
              {handleShowOffersPopup && (
                <button
                  type="button"
                  onClick={handleOffersClick}
                  className="h-12 rounded-full border border-[#d7c8ad] bg-white px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#9b7a36]"
                >
                  {isEn ? "TOP 10 offers" : "TOP 10 ofert"}
                </button>
              )}
              <button
                type="button"
                onClick={handleConsultationClick}
                className="h-12 rounded-full bg-[#182334] px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-white shadow-[0_12px_26px_rgba(24,35,52,0.16)]"
              >
                {isEn ? "Book a consultation" : "Umów konsultację"}
              </button>
              <Link
                href="#contact"
                scroll={false}
                onClick={closeMenu}
                className="flex h-12 items-center justify-center px-5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#182334]"
              >
                {isEn ? "Contact" : "Kontakt"}
              </Link>
            </div>
          </nav>
        </div>
      </header>
    </>
  );
}
