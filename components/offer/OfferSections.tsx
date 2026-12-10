import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  LuArchive,
  LuArrowUpDown,
  LuBaby,
  LuBadgeCheck,
  LuBath,
  LuBedDouble,
  LuCar,
  LuCheck,
  LuCookingPot,
  LuCopy,
  LuDumbbell,
  LuEye,
  LuFlag,
  LuFlame,
  LuHandshake,
  LuHouse,
  LuImages,
  LuKeyRound,
  LuLanguages,
  LuMail,
  LuMapPin,
  LuMessageCircle,
  LuMountain,
  LuPercent,
  LuPhone,
  LuPlane,
  LuRuler,
  LuShieldCheck,
  LuSnowflake,
  LuSofa,
  LuSparkles,
  LuSun,
  LuTreePalm,
  LuTrophy,
  LuWaves,
  LuWifi,
  LuZap,
  LuUmbrella,
  LuCalendarCheck,
} from "react-icons/lu";
import { offerDelivery } from "@/lib/deliveryDate";
import PropertyDetailImage from "@/components/PropertyDetailImage";
import {
  type FeatureIcon,
  type PropertyFeature,
} from "@/lib/propertyFeatures";
import styles from "@/styles/offerPage.module.css";

type Locale = "pl" | "en";

const ICONS: Record<FeatureIcon, ReactNode> = {
  pool: <LuWaves />,
  garden: <LuTreePalm />,
  sun: <LuSun />,
  terrace: <LuUmbrella />,
  bbq: <LuFlame />,
  spa: <LuSparkles />,
  gym: <LuDumbbell />,
  sport: <LuTrophy />,
  kids: <LuBaby />,
  shield: <LuShieldCheck />,
  lift: <LuArrowUpDown />,
  snow: <LuSnowflake />,
  fire: <LuFlame />,
  sofa: <LuSofa />,
  kitchen: <LuCookingPot />,
  box: <LuArchive />,
  wifi: <LuWifi />,
  home: <LuHouse />,
  car: <LuCar />,
  waves: <LuWaves />,
  view: <LuEye />,
  mountain: <LuMountain />,
  golf: <LuFlag />,
  pin: <LuMapPin />,
  plane: <LuPlane />,
  bolt: <LuZap />,
  key: <LuKeyRound />,
};

export const PHONE = { label: "+48 576 65 25 25", href: "tel:+48576652525" };
export const WHATSAPP = "https://wa.me/48576652525";

// toLocaleString("pl-PL") nie grupuje liczb 4-cyfrowych („5221”), więc grupujemy sami.
function groupThousands(n: number, locale: Locale) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, locale === "en" ? "," : "\u00a0");
}

export function formatPrice(value: unknown, locale: Locale) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `${groupThousands(n, locale)} €`;
}

export function formatDistance(m: unknown, locale: Locale) {
  const n = Number(m);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 1000) return `${Math.round(n / 10) * 10} m`;
  const km = (n / 1000).toLocaleString(locale === "en" ? "en-GB" : "pl-PL", {
    maximumFractionDigits: 1,
  });
  return `${km} km`;
}

/* ---------- Galeria ---------- */

export function OfferGallery({
  images,
  title,
  badges,
  locale,
  onOpenGallery,
  onOpenImage,
}: {
  images: unknown[];
  title: string;
  badges: { label: string; gold?: boolean }[];
  locale: Locale;
  onOpenGallery: () => void;
  onOpenImage: (index: number) => void;
}) {
  const list = Array.isArray(images) ? images : [];
  const shown = list.slice(0, 5);
  return (
    <div className={styles.gallery}>
      {shown.map((image, index) => (
        <button
          key={index}
          type="button"
          className={styles.shot}
          onClick={() => onOpenImage(index)}
          aria-label={
            locale === "en" ? `Open photo ${index + 1}` : `Otwórz zdjęcie ${index + 1}`
          }
        >
          <PropertyDetailImage
            image={image}
            alt={index === 0 ? title : `${title} — ${index + 1}`}
            main={index === 0}
          />
        </button>
      ))}
      {badges.length > 0 && (
        <div className={styles.badges}>
          {badges.map((b) => (
            <span key={b.label} className={`${styles.badge} ${b.gold ? styles.badgeGold : ""}`}>
              {b.label}
            </span>
          ))}
        </div>
      )}
      {list.length > 1 && (
        <button type="button" className={styles.allPhotos} onClick={onOpenGallery}>
          <LuImages aria-hidden="true" />
          {locale === "en" ? `All photos (${list.length})` : `Wszystkie zdjęcia (${list.length})`}
        </button>
      )}
    </div>
  );
}

/* ---------- Numer oferty ---------- */

export function CopyRef({ value, locale }: { value: string; locale: Locale }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={styles.copyRef}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        });
      }}
      title={locale === "en" ? "Copy reference" : "Kopiuj numer oferty"}
    >
      {locale === "en" ? "Ref." : "Nr oferty"} {value}
      {copied ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
    </button>
  );
}

/* ---------- Najważniejsze parametry ---------- */

export type Fact = { label: string; value: string; icon: ReactNode };

export function factsFor(p: any, terrace: number | null, typeLabel: string, locale: Locale): Fact[] {
  const en = locale === "en";
  const facts: Fact[] = [{ label: en ? "Type" : "Typ", value: typeLabel, icon: <LuHouse /> }];
  const area = Number(p.surface_built);
  if (area > 0) facts.push({ label: en ? "Built area" : "Powierzchnia", value: `${Math.round(area)} m²`, icon: <LuRuler /> });
  if (p.beds != null && Number(p.beds) > 0)
    facts.push({ label: en ? "Bedrooms" : "Sypialnie", value: String(p.beds), icon: <LuBedDouble /> });
  else if (p.beds != null && p.beds !== "" && Number(p.beds) === 0)
    facts.push({ label: en ? "Layout" : "Układ", value: en ? "Studio" : "Kawalerka", icon: <LuBedDouble /> });
  if (p.baths != null && Number(p.baths) > 0)
    facts.push({ label: en ? "Bathrooms" : "Łazienki", value: String(p.baths), icon: <LuBath /> });
  if (terrace && terrace > 1)
    facts.push({ label: en ? "Terrace" : "Taras", value: `${terrace} m²`, icon: <LuUmbrella /> });
  const sea = formatDistance(p.distance_to_sea_m, locale);
  if (sea) facts.push({ label: en ? "To the beach" : "Do plaży", value: sea, icon: <LuWaves /> });
  if (p.pool) facts.push({ label: en ? "Pool" : "Basen", value: en ? "Yes" : "Tak", icon: <LuSparkles /> });
  facts.push({
    label: en ? "Market" : "Rynek",
    value: p.new_build ? (en ? "New build" : "Pierwotny") : en ? "Resale" : "Wtórny",
    icon: <LuKeyRound />,
  });
  if (p.off_plan === true) facts.push({ label: en ? "Stage" : "Etap", value: "Off-plan", icon: <LuKeyRound /> });
  const delivery = offerDelivery(p, locale);
  if (delivery) facts.push({ label: en ? "Completion" : "Oddanie", value: delivery.short, icon: <LuCalendarCheck /> });
  return facts;
}

// Pasek parametrów pod galerią — jak w prezentacji dla klienta (/oferty/[token]/[offerId]).
const FACT_COLS: Record<number, string> = {
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
  7: "lg:grid-cols-7",
  8: "lg:grid-cols-8",
};

export function OfferFacts({ facts, locale }: { facts: Fact[]; locale: Locale }) {
  // Typ nieruchomości jest już nad tytułem („APARTAMENT · COSTA …”), więc w pasku go pomijamy.
  const typeLabel = locale === "en" ? "Type" : "Typ";
  const shown = facts.filter((f) => f.label !== typeLabel).slice(0, 8);
  return (
    <section
      className="relative z-10 mx-auto -mt-5 w-[calc(100%-24px)] overflow-hidden rounded-2xl border border-[#ded5c8] bg-white shadow-[0_18px_45px_rgba(24,35,52,0.10)] sm:w-[calc(100%-48px)]"
      aria-label={locale === "en" ? "Key facts" : "Najważniejsze parametry"}
    >
      <dl className={`grid grid-cols-2 sm:grid-cols-4 ${FACT_COLS[shown.length] || "lg:grid-cols-4"}`}>
        {shown.map((f) => (
          <div
            key={f.label}
            className="flex min-h-[70px] items-center gap-3 border-b border-r border-[#e8e0d5] px-4 py-3 last:odd:col-span-2 sm:min-h-[92px] sm:px-5 sm:py-4 sm:last:odd:col-span-1 lg:border-b-0 lg:px-4 lg:last:border-r-0"
          >
            <span className="shrink-0 text-[20px] text-[#b8954c]" aria-hidden="true">
              {f.icon}
            </span>
            <div className="min-w-0">
              <dt className="text-[8px] font-extrabold uppercase tracking-[0.11em] text-slate-400">{f.label}</dt>
              <dd className="mt-1 truncate text-[14px] font-extrabold text-[#26364b]">{f.value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- Cechy ---------- */

// Atuty jako pastylki — jak w prezentacji dla klienta.
export function OfferFeatures({ features, locale }: { features: PropertyFeature[]; locale: Locale }) {
  const en = locale === "en";
  return (
    <section id="cechy" className="rounded-2xl border border-[#ded5c8] bg-white px-6 py-7 shadow-sm sm:px-9 sm:py-9" aria-labelledby="offer-features">
      <p className="text-[9px] font-extrabold uppercase tracking-[0.15em] text-[#9b7a36]">
        {en ? "Features & amenities" : "Wyposażenie i udogodnienia"}
      </p>
      <h2 id="offer-features" className="mt-2" style={{ fontSize: 32 }}>
        {en ? "Property highlights" : "Atuty nieruchomości"}
      </h2>
      {features.length ? (
        <ul className="mt-6 flex flex-wrap gap-2">
          {features.map((f) => (
            <li
              key={f.key}
              className="inline-flex items-center gap-2 rounded-full border border-[#ddcfbb] bg-[#f8f4ed] px-4 py-2.5 text-[11px] font-bold text-[#405066]"
            >
              <span className="text-[13px] text-[#b8954c]" aria-hidden="true">
                {ICONS[f.icon]}
              </span>
              {f.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-[14px] text-slate-500">
          {en
            ? "Ask us for the full specification of this property — we will send it within a day."
            : "Zapytaj nas o pełną specyfikację tej nieruchomości — prześlemy ją w ciągu dnia."}
        </p>
      )}
    </section>
  );
}

/* ---------- Lokalizacja ---------- */

export function OfferLocation({
  property,
  place,
  locale,
  cityLink,
  regionLink,
}: {
  property: any;
  place: string;
  locale: Locale;
  cityLink?: { name: string; path: string } | null;
  regionLink?: { name: string; path: string } | null;
}) {
  const en = locale === "en";
  const hasCoords =
    property.latitude != null && property.longitude != null &&
    property.latitude !== "" && property.longitude !== "";
  const query = hasCoords ? `${property.latitude},${property.longitude}` : place;
  const sea = formatDistance(property.distance_to_sea_m, locale);
  return (
    <section id="lokalizacja" className={styles.card} aria-labelledby="offer-location">
      <div className={styles.cardHead}>
        <h2 id="offer-location">{en ? "Location" : "Lokalizacja"}</h2>
      </div>
      <div className={styles.locationGrid}>
        <ul className={styles.locationList}>
          <li><LuMapPin aria-hidden="true" /><span>{place}</span></li>
          {sea && (
            <li>
              <LuWaves aria-hidden="true" />
              <span>{en ? `About ${sea} to the beach` : `Ok. ${sea} do plaży`}</span>
            </li>
          )}
          {cityLink && (
            <li>
              <LuHouse aria-hidden="true" />
              <span>
                <Link className={styles.textLink} href={cityLink.path}>
                  {en ? `All properties in ${cityLink.name}` : `Wszystkie oferty w ${cityLink.name}`}
                </Link>
              </span>
            </li>
          )}
          {regionLink && (
            <li>
              <LuSun aria-hidden="true" />
              <span>
                <Link className={styles.textLink} href={regionLink.path}>
                  {en ? `Properties on the ${regionLink.name}` : `Nieruchomości na ${regionLink.name}`}
                </Link>
              </span>
            </li>
          )}
          <li>
            <LuShieldCheck aria-hidden="true" />
            <span>
              {en
                ? "The exact address is shared before the viewing."
                : "Dokładny adres przekazujemy przed oglądaniem."}
            </span>
          </li>
        </ul>
        <div className={styles.map}>
          <iframe
            title={en ? "Map" : "Mapa"}
            src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed&z=12`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- Cena i kontakt (kolumna boczna) ---------- */

export function OfferPriceCard({
  price,
  area,
  facts,
  locale,
  onAsk,
}: {
  price: unknown;
  area: unknown;
  facts: Fact[];
  locale: Locale;
  onAsk: () => void;
}) {
  const en = locale === "en";
  const formatted = formatPrice(price, locale);
  const perMeter =
    formatted && Number(area) > 0
      ? `${groupThousands(Math.round(Number(price) / Number(area)), locale)} € / m²`
      : null;
  const mini = facts.filter((f) => /Sypialnie|Łazienki|Powierzchnia|Bedrooms|Bathrooms|Built area/.test(f.label));
  return (
    <div className={styles.priceCard}>
      <p className={styles.priceLabel}>{en ? "Price" : "Cena"}</p>
      <p className={styles.price}>{formatted || (en ? "Price on request" : "Cena na zapytanie")}</p>
      {perMeter && <p className={styles.perMeter}>{perMeter}</p>}
      {mini.length > 0 && (
        <div className={styles.miniFacts}>
          {mini.map((f) => (
            <span key={f.label}>{f.icon}{f.value} {f.label === "Powierzchnia" || f.label === "Built area" ? "" : f.label.toLowerCase()}</span>
          ))}
        </div>
      )}
      <p className={styles.priceNote}>
        <LuPercent aria-hidden="true" />
        <span>
          {en
            ? "0% commission for the buyer — you pay the price shown, we handle the purchase in Polish or English."
            : "0 zł prowizji od kupującego — płacisz cenę z oferty, a my prowadzimy zakup po polsku."}
        </span>
      </p>
      {/* Twoi doradcy — w miejscu dawnych przycisków (zapytanie, telefon, WhatsApp), żeby karta mieściła się na ekranie. */}
      <div className="mt-5 border-t border-[#e7e0d4] pt-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#9b7a36]">
          {en ? "Your advisors" : "Twoi doradcy"}
        </p>
        <div className="mt-3 grid gap-3">
          {AGENTS.map((a) => (
            <div key={a.name} className="flex items-center gap-4 rounded-2xl bg-[#f8f5ef] p-3">
              <div className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-full bg-white">
                <Image src={a.image} alt={a.name} fill sizes="68px" style={{ objectFit: "cover", objectPosition: "center 25%" }} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-[#182334]">{a.name}</p>
                <p className="text-[11px] text-[#536074]">{en ? a.roleEn : a.role}</p>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-semibold">
                  <a href={`tel:${a.phoneHref}`} className="inline-flex items-center gap-1.5 text-[#182334] hover:text-[#947340]">
                    <LuPhone aria-hidden="true" className="text-[#947340]" />
                    {a.phone}
                  </a>
                  <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1.5 text-[#182334] hover:text-[#947340]">
                    <LuMail aria-hidden="true" className="text-[#947340]" />
                    {en ? "Email" : "E-mail"}
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const AGENTS = [
  { name: "Marek Marszałek", role: "CEO, doradca", roleEn: "CEO, advisor", image: "/images/agency/team-marek.webp", phone: "+48 576 65 25 25", phoneHref: "+48576652525", email: "marek.marszalek@onesta.com.pl" },
  { name: "Karolina Bakowicz", role: "Doradca klienta", roleEn: "Client advisor", image: "/images/agency/team-karolina.webp", phone: "+48 505 055 846", phoneHref: "+48505055846", email: "biuro@onesta.com.pl" },
];

export function OfferAgents({ locale }: { locale: Locale }) {
  const en = locale === "en";
  return (
    <div className={styles.agentsCard}>
      <p>{en ? "Your advisors" : "Twoi doradcy"}</p>
      {AGENTS.map((a) => (
        <div className={styles.agent} key={a.name}>
          <div className={styles.agentPhoto}>
            <Image src={a.image} alt={a.name} fill sizes="56px" style={{ objectFit: "cover", objectPosition: "center 25%" }} />
          </div>
          <div>
            <p className={styles.agentName}>{a.name}</p>
            <div className={styles.agentLinks}>
              <a href={`tel:${a.phoneHref}`}><LuPhone aria-hidden="true" />{a.phone}</a>
              <a href={`mailto:${a.email}`}><LuMail aria-hidden="true" />{en ? "Email" : "E-mail"}</a>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Dlaczego z Onestą ---------- */

export function OfferTrust({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const items = en
    ? [
        { icon: <LuPercent />, title: "0% buyer commission", text: "Our fee is covered by the seller or developer. You pay the price shown in the listing." },
        { icon: <LuLanguages />, title: "Everything explained clearly", text: "Calls, contracts and paperwork in Polish or English, with lawyers and translators in Spain." },
        { icon: <LuHandshake />, title: "From reservation to keys", text: "NIE number, bank account, notary and handover — we guide you through the whole purchase." },
      ]
    : [
        { icon: <LuPercent />, title: "0 zł prowizji od kupującego", text: "Nasze wynagrodzenie pokrywa sprzedający lub deweloper. Płacisz cenę z ogłoszenia." },
        { icon: <LuLanguages />, title: "Wszystko po polsku", text: "Rozmowy, umowy i formalności w Twoim języku — z prawnikami i tłumaczami na miejscu." },
        { icon: <LuHandshake />, title: "Od rezerwacji do kluczy", text: "Numer NIE, konto w banku, notariusz i odbiór — przeprowadzimy Cię przez cały zakup." },
      ];
  return (
    <section className={styles.trust} aria-labelledby="offer-trust">
      <div className={styles.trustInner}>
        <div>
          <p className={styles.eyebrow}>{en ? "Buying with Onesta" : "Kupujesz z Onestą"}</p>
          <h2 id="offer-trust">{en ? "Safely, with no extra fees" : "Bezpiecznie i bez dopłat"}</h2>
        </div>
        <ul className={styles.trustList}>
          {items.map((i) => (
            <li key={i.title}>
              <span className={styles.trustIcon} aria-hidden="true">{i.icon}</span>
              <h3>{i.title}</h3>
              <p>{i.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- Zapytanie ---------- */

export function OfferInquiry({ locale, children }: { locale: Locale; children: ReactNode }) {
  const en = locale === "en";
  const points = en
    ? ["Current availability and the price list", "Floor plans and full specification", "A video call or an on-site viewing"]
    : ["Aktualna dostępność i cennik", "Rzuty i pełna specyfikacja", "Rozmowa wideo lub oglądanie na miejscu"];
  return (
    <section id="zapytanie" className={styles.card} aria-labelledby="offer-inquiry">
      <div className={styles.inquiry}>
        <div>
          <p className={styles.eyebrow}>{en ? "Interested?" : "Zainteresowany?"}</p>
          <h2 id="offer-inquiry" style={{ marginTop: 10 }}>
            {en ? "Ask about this property" : "Zapytaj o tę ofertę"}
          </h2>
          <p className={styles.lead}>
            {en
              ? "Leave your details — we will reply the same or next business day."
              : "Zostaw kontakt — odezwiemy się tego samego lub następnego dnia roboczego."}
          </p>
          <ul className={styles.inquiryPoints}>
            {points.map((p) => (
              <li key={p}><LuBadgeCheck aria-hidden="true" />{p}</li>
            ))}
          </ul>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

/* ---------- Pasek na telefonie ---------- */

export function OfferMobileBar({ price, locale, onAsk }: { price: unknown; locale: Locale; onAsk: () => void }) {
  const en = locale === "en";
  return (
    <div className={styles.mobileBar}>
      <div>
        <strong>{formatPrice(price, locale) || (en ? "Price on request" : "Cena na zapytanie")}</strong>
        <span>{en ? "0% buyer commission" : "0 zł prowizji od kupującego"}</span>
      </div>
      <button type="button" className={styles.primary} onClick={onAsk}>
        {en ? "Ask" : "Zapytaj"}
      </button>
    </div>
  );
}

