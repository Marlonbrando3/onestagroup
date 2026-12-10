import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Fragment, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";
import { FiArrowRight, FiAward, FiBriefcase, FiCalendar, FiCheck, FiCompass, FiFileText, FiHeart, FiHome, FiKey, FiMapPin, FiMessageCircle, FiPercent, FiPieChart, FiPlus, FiSearch, FiShield, FiTool, FiUsers } from "react-icons/fi";
import ContactFormMain from "@/components/ContactFormMain";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AgencyPropertySearch from "@/components/AgencyPropertySearch";
import AgencyQuickContact from "@/components/AgencyQuickContact";
import AgencyStats from "@/components/AgencyStats";
import WelcomeReveal from "@/components/WelcomeReveal";
import Team from "@/data/team.json";

const ConsultationPopup = dynamic(() => import("@/components/consulatation/consultation"), { ssr: false });
import { HomeMontserratSans, HomePlayfairSans } from "@/fonts/homeFonts";
import { SITE_URL } from "@/lib/publicSeo";
import PropertyCard from "@/components/SearchEngine/PropertyCard";
import { loadAgencyShowcase, type AgencyShowcase } from "@/lib/agencyShowcase";
import {
  agencyFaqs,
  agencyPage,
  agencyRegions,
  agencySteps,
} from "@/data/polishAgency";
import styles from "@/styles/polishAgency.module.css";
import hero from "@/styles/polishAgencyHero.module.css";
import about from "@/styles/aboutUs.module.css";

const pageUrl = SITE_URL + agencyPage.path;
const organizationId = SITE_URL + "/#organization";
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "RealEstateAgent",
      "@id": organizationId,
      name: "Onesta Group",
      legalName: "Onesta Group Sp. z o.o.",
      url: SITE_URL,
      logo: SITE_URL + "/logotype_full_new.png",
      telephone: "+48576652525",
      email: "biuro@onesta.com.pl",
      address: {
        "@type": "PostalAddress",
        streetAddress: "ul. Wolbromska 18/1b",
        postalCode: "53-148",
        addressLocality: "Wrocław",
        addressCountry: "PL",
      },
      areaServed: [
        ...agencyRegions.map(({ name }) => name),
        "Alicante",
        "Torrevieja",
      ].map((name) => ({ "@type": "Place", name })),
      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+48576652525",
        email: "biuro@onesta.com.pl",
        contactType: "customer service",
        availableLanguage: ["pl"],
      },
    },
    {
      "@type": "WebPage",
      "@id": pageUrl + "#webpage",
      url: pageUrl,
      name: agencyPage.title,
      description: agencyPage.description,
      inLanguage: "pl-PL",
      about: { "@id": organizationId },
      publisher: { "@id": organizationId },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: SITE_URL + agencyPage.image,
      },
      breadcrumb: { "@id": pageUrl + "#breadcrumbs" },
      mainEntity: { "@id": pageUrl + "#service" },
      hasPart: { "@id": pageUrl + "#faq" },
    },
    {
      "@type": "Service",
      "@id": pageUrl + "#service",
      name: "Polskojęzyczna obsługa zakupu nieruchomości w Hiszpanii",
      serviceType: "Pośrednictwo w zakupie nieruchomości",
      provider: { "@id": organizationId },
      areaServed: { "@type": "Country", name: "Hiszpania" },
      description:
        "Selekcja ofert, organizacja prezentacji, koordynacja procesu zakupu i uzgodniona pomoc po transakcji. Biura na Costa Blanca i biura współpracujące na Costa del Sol. Obsługa zawsze po polsku.",
    },
    {
      "@type": "BreadcrumbList",
      "@id": pageUrl + "#breadcrumbs",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Strona główna", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "Polskie biuro nieruchomości w Hiszpanii",
          item: pageUrl,
        },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": pageUrl + "#faq",
      inLanguage: "pl-PL",
      mainEntity: agencyFaqs.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
};

const offersWord = (n: number) => {
  const last = n % 10;
  const lastTwo = n % 100;
  if (n === 1) return "oferta";
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return "oferty";
  return "ofert";
};
const formatCount = (n: number) => n.toLocaleString("pl-PL");
const initials = (name: string) => name.split(" ").map((part) => part[0]).join("");

export async function getStaticProps() {
  return { props: { showcase: await loadAgencyShowcase() }, revalidate: 3600 };
}


// Atuty współpracy: ikona + jeden akapit, pierwsza myśl pogrubiona.
const cooperationPoints = [
  { icon: FiHeart, lead: "Pracujesz z ludźmi z pasją", text: "do nieruchomości i do spełniania marzeń innych o własnym miejscu w Hiszpanii." },
  { icon: FiCompass, lead: "Rozumiemy, na jakim etapie jesteś.", text: "Wiemy, jakie pytania pojawiają się na każdym kroku zakupu. Podpowiadamy i tłumaczymy, co właśnie się dzieje i co czeka Cię dalej, a na wątpliwości odpowiadamy, zanim urosną." },
  { icon: FiMessageCircle, lead: "Wszystko w języku polskim", text: "— rozmowy, prezentacje, dokumenty i ustalenia, bez barier językowych." },
  { icon: FiUsers, lead: "Zespół w Polsce i w Hiszpanii.", text: "Możemy spotkać się z Tobą w Polsce na pierwsze poznanie, a dalej prowadzić Cię przez nasze biura i agentów w Hiszpanii." },
  { icon: FiShield, lead: "Bezpiecznie od A do Z", text: "— od wyboru, przez rezerwację i formalności z prawnikiem oraz notariuszem, po odbiór kluczy i, jeśli trzeba, umeblowanie mieszkania." },
  { icon: FiKey, lead: "Własny dział zarządzania.", text: "Po zakupie możemy zaopiekować się Twoją nieruchomością: serwis, opieka podczas nieobecności i obsługa wynajmu." },
];


// Zespół w sekcji „Kim jesteśmy” — zdjęcia jak w pierwotnej wersji strony.
// Marek i Karolina: kadry z prawdziwego zdjęcia zespołu (to samo co w hero).
const teamPhotoOverrides: Record<number, string> = {
  1: "images/agency/team-marek.webp",
  2: "images/agency/team-karolina.webp",
};
const agencyTeam = [
  ...Team.map((person) => ({ ...person, photo: teamPhotoOverrides[person.id] ?? person.photo })),
  { id: 4, name: "Dominik Michałowski", title: "Partner · zarządzanie nieruchomościami", photo: "dominik.png" },
  { id: 5, name: "Damian Włodarkiewicz", title: "Zarządzanie nieruchomościami, zespołem, procesami i marketingiem", photo: "damian.png" },
  { id: 6, name: "Robert Jurewicz", title: "B2B Partner · Costa del Sol", photo: "images/agency/team-robert-jurewicz.webp" },
  { id: 7, name: "Magda Reder", title: "B2B Partner · Costa del Sol", photo: "images/agency/team-magda-reder.webp" },
];

const teamIntros: Record<number, string> = {
  1: "Porządkuje potrzeby, szczegóły ofert i kolejne kroki zakupu. Dba o jasną komunikację w całym procesie.",
  2: "Pomaga poznać regiony i ich codzienne życie, aby miejsce odpowiadało Twoim planom, także poza sezonem.",
  3: "Omawia cele zakupu, porównuje możliwości i pomaga doprecyzować kryteria wyboru nieruchomości. Przygotowuje oferty, prowadzi przez proces preselekcji i planuje prezentacje.",
  4: "Prowadzi prezentacje nieruchomości i pomaga zorganizować opiekę nad nimi po zakupie. Koordynuje bieżące sprawy na miejscu i kontakt z właścicielami.",
  5: "Łączy zarządzanie nieruchomościami, zespołem i procesami z działaniami marketingowymi, aby zwiększać efektywność i maksymalizować rentowność wynajmu dla właścicieli, z którymi współpracujemy.",
  // TODO: docelowe opisy – na razie tekst zastępczy
  6: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
  7: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.",
};

// „Jasne zasady”: trzy punkty z ikonami, jak lista atutów wyżej.
const costPoints = [
  { icon: FiPercent, lead: "Nie pobieramy prowizji za pośrednictwo w zakupie nieruchomości.", text: "Nasze wynagrodzenie pokrywa sprzedający, deweloper lub partner." },
  { icon: FiFileText, lead: "Oddzielnie ustalamy zakres i koszty usług dodatkowych,", text: "takich jak obsługa prawna, tłumaczenia, wyposażenie lub zarządzanie po zakupie." },
  { icon: FiPieChart, lead: "Cena z ogłoszenia nie jest całkowitym budżetem.", text: "Uwzględniamy podatki i opłaty związane z zakupem oraz przyszłe wydatki: wspólnotę, media, ubezpieczenie i utrzymanie. Koszty zależą od regionu, rynku pierwotnego lub wtórnego i konkretnej transakcji." },
];

// „Zobacz oferty” w hero przewija do następnego ekranu: liczby ofert + wyszukiwarka.
function scrollToOffers(event: ReactMouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById("oferty");
  if (!target) return;
  event.preventDefault();
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", "#oferty");
}

function Arrow() {
  return <FiArrowRight aria-hidden="true" />;
}

function BrandName() {
  return <strong className={styles.brandName}>Onesta Group</strong>;
}

function BrandText({ children }: { children: string }) {
  return <>{children.split("Onesta Group").map((text, index) => (
    <Fragment key={index}>{index > 0 && <BrandName />}{text}</Fragment>
  ))}</>;
}

// Lewa kolumna: najważniejsze atuty (wyróżnione, „świecące”); prawa: pozostałe.
const heroAssurances = [
  { icon: FiAward, text: "Na rynku od 2018 roku", featured: true, year: true },
  { icon: FiPercent, text: "0% prowizji dla kupującego", featured: true },
  { icon: FiHome, text: "100% ogłoszeń z rynku pierwotnego", featured: true },
  { icon: FiCompass, text: "Prowadzenie zakupu od A do Z po polsku", featured: true },
  { icon: FiBriefcase, text: "Współpracujący prawnicy, notariusze i tłumacze" },
  { icon: FiMapPin, text: "Biura w Polsce i w Hiszpanii" },
  { icon: FiKey, text: "Umeblowanie apartamentu i zarządzanie wynajmem" },
  { icon: FiSearch, text: "Około 4000 ofert z rynku wtórnego" },
];

export default function PolishRealEstateAgency({ showcase }: { showcase: AgencyShowcase }) {
  const { totalOffers, newBuildOffers, coastCounts, featured } = showcase;
  // Ten sam popup konsultacji dla przycisku w hero i „Umów konsultację” w menu.
  const [consultationOpen, setConsultationOpen] = useState(false);
  const toggleConsultation = () => setConsultationOpen((open) => !open);
  return (
    <>
    {consultationOpen && (
      <ConsultationPopup
        handleConsultationPopUp={toggleConsultation}
        ConsultationsShowed={consultationOpen}
      />
    )}
    <Header handleConsultationPopUp={toggleConsultation} />
    <div
      className={`${styles.page} ${HomeMontserratSans.className}`}
      style={{ "--agency-serif": HomePlayfairSans.style.fontFamily } as CSSProperties}
    >
      <Head>
        <title>{agencyPage.title}</title>
        <meta name="description" content={agencyPage.description} />
        <meta
          name="keywords"
          content="polskie biuro nieruchomości w Hiszpanii, polskie biura nieruchomości w Hiszpanii, polskie biura nieruchomości w Alicante, polskie biuro nieruchomości w Torrevieja, polska agencja nieruchomości w Hiszpanii"
        />
        <meta name="robots" content="index,follow,max-image-preview:large" />
        <link rel="canonical" href={pageUrl} />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="pl_PL" />
        <meta property="og:site_name" content="Onesta Group" />
        <meta property="og:title" content={agencyPage.title} />
        <meta property="og:description" content={agencyPage.description} />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:image" content={SITE_URL + agencyPage.image} />
        <meta property="og:image:alt" content="Marek Marszałek i Karolina Bakowicz — zespół Onesta Group" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={agencyPage.title} />
        <meta name="twitter:description" content={agencyPage.description} />
        <meta name="twitter:image" content={SITE_URL + agencyPage.image} />
        <script
          id="polish-agency-structured-data"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      </Head>

      <a href="#tresc" className={styles.skipLink}>Przejdź do treści</a>
      <main id="tresc">
        <section className={hero.hero} aria-labelledby="agency-h1">
          <div className={hero.photo} aria-hidden="true">
            <Image
              src="/images/agency/hero-polskie-biuro.webp"
              alt=""
              fill
              priority
              sizes="100vw"
              className={styles.cover}
            />
          </div>
          <div className={`${styles.container} ${hero.inner}`}>
            <div className={hero.copy}>
              <p className={hero.eyebrow}>
                <BrandName /> · Costa&nbsp;Blanca · Costa&nbsp;del&nbsp;Sol · Costa&nbsp;Cálida · Costa&nbsp;de&nbsp;Almería
              </p>
              <h1 id="agency-h1" className={hero.title}>
                Polskie biuro nieruchomości <em>w&nbsp;Hiszpanii</em>
              </h1>
              <p className={hero.lead}>
                Prowadzimy cały zakup po polsku: od pierwszej rozmowy, przez
                wybór inwestycji i prezentacje na miejscu, po odbiór kluczy.
              </p>
              <div className={hero.assuranceColumns} aria-label="Dlaczego Onesta Group">
                {[heroAssurances.filter((item) => item.featured), heroAssurances.filter((item) => !item.featured)].map((column, columnIndex) => (
                  <ul key={columnIndex} className={hero.assurances}>
                    {column.map(({ icon: Icon, text, featured, year }) => (
                      <li key={text} className={featured ? hero.assuranceFeatured : undefined}>
                        <span className={hero.assuranceIcon}><Icon aria-hidden="true" /></span>
                        {year ? (
                          <span>Na rynku od <span className={hero.assuranceYear}>2018</span> roku</span>
                        ) : text}
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
              <div className={hero.actions}>
                <a href="#oferty" className={`${hero.primary} shineButton`} onClick={scrollToOffers}>
                  Przeglądaj oferty <Arrow />
                </a>
              </div>
            </div>
            <figure className={hero.team}>
              <div className={hero.teamPhoto}>
                <Image
                  src="/images/agency/zespol-onesta.webp"
                  alt="Marek Marszałek i Karolina Bakowicz — zespół Onesta Group"
                  fill
                  priority
                  sizes="(min-width: 1280px) 400px, 320px"
                  className={styles.cover}
                />
              </div>
            </figure>
          </div>
        </section>

        <div id="oferty" className={hero.nextScreen}>
          {totalOffers ? (
            <AgencyStats
              totalOffers={totalOffers}
              newBuildOffers={newBuildOffers}
              containerClassName={styles.container}
            />
          ) : null}

          <section className={hero.searchBand} aria-label="Wyszukiwarka ofert">
            <div className={styles.container}>
              <AgencyPropertySearch />
            </div>
          </section>
        </div>

        <section id="o-biurze" className={styles.cooperation} aria-labelledby="about-heading">
          <div className={`${styles.container} ${styles.cooperationGrid}`}>
            <div className={styles.cooperationIntro}>
              <WelcomeReveal />
              <p className={styles.eyebrow}>Poznaj <BrandName /></p>
              <h2 id="about-heading">Co dla Ciebie zrobimy?</h2>
              <p className={styles.cooperationLead}>
                Dzięki dużemu doświadczeniu w pracy z klientem — nie tylko
                w branży nieruchomości, ale też w zupełnie innych — jesteśmy dobrze
                przygotowani, by zrozumieć Twoje potrzeby. Wiemy, jakie pytania zadać,
                żeby ustalić, czego naprawdę szukasz, i jak pomóc, aby poszukiwania
                i zakup nie kończyły się frustracją, tylko były ciekawą podróżą do
                spełnienia Twoich marzeń.
              </p>
              <p>
                Stawiamy na pracę opartą na relacji, szczerości, wzajemnym
                zrozumieniu i uczciwości. To podejście zawsze prowadziło nas do
                sukcesu, a naszych klientów — do satysfakcjonujących zakupów.
              </p>
              <a href="#zespol" className={styles.textLink}>Poznaj nasz zespół <Arrow /></a>
            </div>
            <ul className={styles.cooperationList}>
              {cooperationPoints.map(({ icon: Icon, lead, text }) => (
                <li key={lead}>
                  <span className={styles.cooperationIcon}><Icon aria-hidden="true" /></span>
                  <p><strong>{lead}</strong> {text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>


        <section id="koszty" className={`${styles.container} ${styles.section} ${styles.costGrid}`} aria-labelledby="cost-heading">
          <div>
            <p className={styles.eyebrow}>Jasne zasady</p>
            <h2 id="cost-heading" className={styles.costHeading}>
              <span>Prowizja od sprzedaży przy współpracy z <BrandName /> wynosi</span>{" "}
              <span className={styles.costValue}>0 zł</span>{" "}
              <span className={styles.costAudience}>dla kupującego.</span>
            </h2>
          </div>
          <div>
            <ul className={`${styles.cooperationList} ${styles.costList}`}>
              {costPoints.map(({ icon: Icon, lead, text }) => (
                <li key={lead}>
                  <span className={styles.cooperationIcon}><Icon aria-hidden="true" /></span>
                  <p><strong>{lead}</strong> {text}</p>
                </li>
              ))}
            </ul>
            <Link href="/blog/koszty-zakupu-nieruchomosci-hiszpania-costa-blanca" className={styles.textLink}>Przeczytaj o kosztach zakupu <Arrow /></Link>
          </div>
        </section>

        <section id="jak-pomagamy" className={styles.processSection} aria-labelledby="process-heading">
          <div className={styles.container}>
            <div className={styles.processIntro}>
              <div className={styles.sectionHeading}>
                <p className={styles.eyebrow}>Jak pomagamy</p>
                <h2 id="process-heading">Od pierwszej rozmowy<br />do odbioru kluczy.</h2>
                <p className={styles.lead}>
                  Wiesz, na jakim etapie jesteś, co porównujemy i kto zajmuje się
                  kolejnymi sprawami. Przez cały proces masz polskojęzyczną obsługę <BrandName />.
                </p>
              </div>
            </div>
            <ol className={styles.steps}>
              {agencySteps.map(({ title, text }, index) => (
                <li key={title}>
                  <span className={styles.stepNumber} aria-hidden="true">0{index + 1}</span>
                  <div className={styles.stepCopy}><h3>{title}</h3><p>{text}</p></div>
                </li>
              ))}
            </ol>
            <div className={styles.processNote}>
              <div className={styles.processNoteMessage}>
                <span className={styles.processNoteIcon} aria-hidden="true"><FiCalendar /></span>
                <p>
                  <strong>Poznaj pobyt inwestorski — najważniejszą część całego procesu.</strong>
                  Zrozum, jak zorganizowana jest Twoja wizyta w Hiszpanii: jak przebiega,
                  co chcemy Ci przez nią zapewnić, czym może się zakończyć i na co
                  zwracać uwagę podczas oglądania nieruchomości.
                </p>
              </div>
              <Link href="/pobytinwestorski" className={styles.textLink}>Jak wygląda pobyt inwestorski <Arrow /></Link>
            </div>
            <Link href="/blog/nieruchomosci-w-hiszpanii-jak-wyglada-proces" className={styles.textLink}>
              Przeczytaj szczegółowy poradnik o procesie zakupu <Arrow />
            </Link>
          </div>
        </section>

        {featured.length ? (
          <section id="wybrane-oferty" className={`${styles.container} ${styles.section}`} aria-labelledby="featured-heading">
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>Wybrane przez nas</p>
              <h2 id="featured-heading">Przykładowe ogłoszenia, które wybraliśmy</h2>
              <p className={styles.lead}>
                Rekomendowane nowe inwestycje w budżecie od 320 do 480 tys. € —
                apartamenty, bungalowy i domy, które znamy i chętnie pokażemy na miejscu.
              </p>
            </div>
            <div className={`${about.featuredGrid} ${about.featuredGrid4}`}>
              {featured.map((property: any) => (
                <PropertyCard key={property.external_id} property={property} locale="pl" />
              ))}
            </div>
            <div className={about.featuredMore}>
              <Link href="/nieruchomosci/hiszpania?market=true" className={styles.button}>
                Przeglądaj więcej ogłoszeń rekomendowanych <Arrow />
              </Link>
            </div>
          </section>
        ) : null}

        <section id="regiony" className={styles.regionsSection} aria-labelledby="regions-heading">
          <div className={styles.container}>
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>Gdzie działamy</p>
              <h2 id="regions-heading">Znajdź swoją część Hiszpanii.</h2>
              <p className={styles.lead}>
                Poznaj różnice między regionami, zanim wybierzesz nieruchomość.
                Nasze biura na Costa Blanca i biura współpracujące na Costa del Sol
                pomagają przejść od porównania lokalizacji do prezentacji na miejscu.
              </p>
            </div>
            <div className={styles.regionGrid}>
              {agencyRegions.map(({ name, slug, label, text }) => (
                <article key={slug}>
                  <Link href={`/nieruchomosci/hiszpania/${slug}`} className={styles.regionImageLink} aria-label={`Zobacz nieruchomości: ${name}`}>
                    <div className={styles.regionImage}>
                      <Image src={`/images/seo/coasts/${slug}.webp`} alt={`Nadmorski krajobraz — ${name}`} fill sizes="(min-width: 1100px) 22vw, (min-width: 600px) 44vw, 90vw" className={styles.cover} />
                    </div>
                    <div className={styles.regionCopy}>
                      <p className={styles.regionLabel}>
                        {label}
                        {coastCounts[slug] ? <span className={about.regionCount}>{formatCount(coastCounts[slug])} {offersWord(coastCounts[slug])}</span> : null}
                      </p>
                      <h3>{name}<Arrow /></h3>
                      <p className={styles.regionDescription}>{text}</p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>


        <AgencyQuickContact variant="conversation" />

        <section className={styles.supportSection} aria-labelledby="support-heading">
          <div className={`${styles.container} ${styles.supportGrid}`}>
            <div>
              <div className={styles.supportTitle}>
                <Image
                  src="/images/seo/coasts/costa-blanca.webp"
                  alt=""
                  fill
                  sizes="(min-width: 900px) 40vw, 88vw"
                  className={styles.cover}
                />
                <div className={styles.supportTitleCopy}>
                  <p className={styles.eyebrow}>Także po zakupie</p>
                  <h2 id="support-heading">Klucze to początek<br />Twojego miejsca.</h2>
                </div>
              </div>
              <p className={styles.lead}>
                Kiedy wracasz do Polski, sprawy w Hiszpanii nadal mogą wymagać
                lokalnej obecności. Dlatego dalszą pomoc warto zaplanować przed zakupem.
              </p>
              <Link href="/zarzadzanie-nieruchomosciami-w-hiszpanii" className={styles.textLink}>Poznaj obsługę nieruchomości <Arrow /></Link>
            </div>
            <div className={styles.supportCopy}>
              <h3><span className={styles.supportIcon}><FiTool aria-hidden="true" /></span>Przygotowanie do zamieszkania</h3>
              <p>
                Pomagamy ustalić, co trzeba zrobić przed pierwszym pobytem:
                odbiór, zgłoszenie usterek, media, umeblowanie czy kontakt
                z wykonawcami. Dobieramy zakres do stanu nieruchomości i Twojego
                planu. Usługi partnerów oraz ich koszty uzgadniamy osobno.
              </p>
              <h3><span className={styles.supportIcon}><FiCalendar aria-hidden="true" /></span>Organizacja opieki i wynajmu</h3>
              <p>
                Jeżeli chcesz powierzyć nieruchomość lokalnej firmie, pomagamy
                w kontakcie z obsługą i określeniu potrzeb. Plan wynajmu
                uwzględniamy już podczas selekcji ofert. Możliwości najmu
                turystycznego sprawdza się dla konkretnej nieruchomości oraz
                aktualnych wymogów lokalnych.
              </p>
            </div>
          </div>
        </section>


        <section id="zespol" className={styles.teamSection} aria-labelledby="team-heading">
          <div className={`${styles.container} ${styles.teamLayout}`}>
            <div className={styles.teamAside}>
              <div className={styles.sectionHeading}>
                <p className={styles.eyebrow}>Kim jesteśmy</p>
                <h2 id="team-heading">Zespół, który dba o Twoje interesy</h2>
                <p className={styles.lead}>Za ofertami stoją ludzie. Z nami omówisz wybór, zadasz pytania i zaplanujesz kolejne kroki po polsku.</p>
              </div>
              <Link href="/aboutus" className={styles.textLink}><span>Więcej o zespole <BrandName /></span> <Arrow /></Link>
            </div>
            <div className={styles.teamGrid}>
              {agencyTeam.map((person) => (
                <article key={person.id} data-person={person.id}>
                  <div className={styles.teamImage}>
                    <Image src={`/${person.photo}`} alt={person.name} fill sizes="(min-width: 1455px) 240px, (min-width: 1101px) 18vw, (min-width: 900px) 22vw, (min-width: 600px) 43vw, 88vw" className={styles.cover} />
                  </div>
                  <h3>{person.name}</h3>
                  <p className={styles.teamRole}>{person.title}</p>
                  <p>{teamIntros[person.id]}</p>
                </article>
              ))}
              <article data-person="join">
                <div className={`${styles.teamImage} ${styles.teamJoinImage}`} aria-hidden="true">
                  <span className={styles.teamJoinPlus}>+</span>
                  <span>Tu jest miejsce<br />na Twoje zdjęcie</span>
                </div>
                <h3>Dołącz do nas</h3>
                <p className={styles.teamRole}>Współtwórz <BrandName /></p>
                <p>Chcesz współtworzyć z nami <BrandName />? Napisz na <a href="mailto:biuro@onesta.com.pl" className={styles.teamJoinLink}>biuro@onesta.com.pl</a> i opowiedz nam o sobie.</p>
              </article>
            </div>
          </div>
        </section>

        <section id="pytania" className={`${styles.container} ${styles.section} ${styles.faqSection}`} aria-labelledby="faq-heading">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Pytania i odpowiedzi</p>
            <h2 id="faq-heading">Co warto wiedzieć<br />przed pierwszą rozmową?</h2>
            <p className={styles.lead}>Najczęstsze pytania o polskie biuro nieruchomości w Hiszpanii, prezentacje, formalności i dalszą opiekę.</p>
            <div className={styles.faqImage}>
              <Image src="/torrevieja-apartamenty-na-sprzedaz.png" alt="Słoneczna plaża i apartamenty przy morzu w Torrevieja" fill sizes="(min-width: 900px) 35vw, 88vw" className={styles.cover} />
            </div>
          </div>
          <div className={styles.faqList}>
            {agencyFaqs.map(({ question, answer }, index) => (
              <details key={question} className={styles.faqItem}>
                <summary>
                  <span className={styles.faqNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span><BrandText>{question}</BrandText></span>
                  <FiPlus aria-hidden="true" className={styles.faqIcon} />
                </summary>
                <p><BrandText>{answer}</BrandText></p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.guidesSection} aria-labelledby="guides-heading">
          <div className={styles.container}>
            <p className={styles.eyebrow}>Przygotuj się do zakupu</p>
            <h2 id="guides-heading">Więcej odpowiedzi w naszych poradnikach.</h2>
            <div className={styles.guideGrid}>
              {[
                ["jak-wybrac-biuro-nieruchomosci-w-hiszpanii", "Jak wybrać biuro nieruchomości?", "Na co zwrócić uwagę przy wyborze agencji w Hiszpanii, o co zapytać i jak ustalić zakres obsługi.", "/images/seo/coasts/costa-del-sol.webp", "Nadmorskie domy i panorama wybrzeża Costa del Sol"],
                ["nieruchomosci-w-hiszpanii-jak-wyglada-proces", "Zakup od pierwszej selekcji do aktu", "Praktyczny przewodnik po poszukiwaniach, prezentacjach i etapach transakcji.", "/costa-blanca-podstawowe-informacje.png", "Nowe domy z tarasami na Costa Blanca"],
                ["koszty-zakupu-nieruchomosci-hiszpania-costa-blanca", "Budżet szerszy niż cena oferty", "Wydatki związane z zakupem i utrzymaniem, o których warto porozmawiać przed decyzją.", "/images/seo/coasts/costa-calida.webp", "Apartamenty i promenada nad morzem na Costa Cálida"],
              ].map(([slug, title, text, photo, alt]) => (
                <article key={slug}>
                  <Link href={`/blog/${slug}`} className={styles.guideImage} tabIndex={-1} aria-hidden="true">
                    <Image src={photo} alt={alt} fill sizes="(min-width: 600px) 28vw, 88vw" className={styles.cover} />
                  </Link>
                  <h3><Link href={`/blog/${slug}`}>{title} <Arrow /></Link></h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="kontakt" className={styles.contactSection} aria-label="Kontakt z Onesta Group">
          <ContactFormMain className={styles.contactForm} reference="Polskie biuro nieruchomości w Hiszpanii" />
          <p className={styles.contactNote}>Pierwsza konsultacja jest bezpłatna. Obsługa zawsze po polsku.</p>
        </section>
      </main>

    </div>
    <Footer />
    </>
  );
}
