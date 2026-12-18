import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import { BlogDisplayFont, BlogSerifFont } from "../../fonts/homeFonts";

// Strona główna bloga (od 18.12.2026). Charakter: przewodnik kupującego – w nagłówku spis
// najczęstszych pytań klientów prowadzących do odpowiedzi, dalej spokojne listy jak w przewodniku.
// Temat artykułu = pole `topic` w pliku .mdx.
export const BLOG_TOPICS = [
  { id: "proces", label: "Proces zakupu", hint: "Od pierwszej decyzji do aktu notarialnego." },
  { id: "koszty", label: "Koszty i podatki", hint: "Ile naprawdę kosztuje zakup i utrzymanie mieszkania." },
  { id: "wynajem", label: "Wynajem", hint: "Przepisy, licencje i realne zarobki z najmu." },
  { id: "ceny", label: "Ceny i regiony", hint: "Liczby z naszej bazy ofert i przewodniki po miejscowościach." },
  { id: "prawo", label: "Prawo i bezpieczeństwo", hint: "Zmiany przepisów i ryzyka, o które pytają klienci." },
  { id: "cypr", label: "Cypr", hint: "Zakup na Cyprze Południowym." },
  { id: "inne", label: "Inne kraje", hint: "Chorwacja i Portugalia." },
];

// Pytania, które klienci zadają najczęściej – każde prowadzi do artykułu z odpowiedzią.
const QUESTIONS = [
  { q: "Ile kosztuje zakup poza samą ceną mieszkania?", slug: "koszty-zakupu-nieruchomosci-hiszpania-costa-blanca" },
  { q: "Jak wygląda zakup krok po kroku?", slug: "nieruchomosci-w-hiszpanii-jak-wyglada-proces" },
  { q: "Ile można zarobić na wynajmie?", slug: "wynajem-nieruchomosci-w-hiszpanii-sytuacja-rynkowa-prognozy" },
  { q: "Czy widok na morze jest wart dopłaty?", slug: "widok-na-morze-hiszpania" },
  { q: "O ile podrożały mieszkania na Costa del Sol?", slug: "ceny-nieruchomosci-costa-del-sol-2020-2026" },
  { q: "Polskie czy hiszpańskie biuro nieruchomości?", slug: "jak-wybrac-biuro-nieruchomosci-w-hiszpanii" },
  { q: "Czym jest Title Deed na Cyprze i co sprawdzić?", slug: "title-deed-cypr" },
];

// Pierwszy zakup: teksty w kolejności, w jakiej warto je przeczytać.
const START_PATH = [
  { slug: "jak-kupic-nieruchomosc-w-hiszpanii", step: "Określ cel zakupu" },
  { slug: "nieruchomosci-w-hiszpanii-jak-wyglada-proces", step: "Poznaj proces" },
  { slug: "koszty-zakupu-nieruchomosci-hiszpania-costa-blanca", step: "Policz koszty" },
  { slug: "jak-wybrac-biuro-nieruchomosci-w-hiszpanii", step: "Wybierz biuro" },
];

const monthFormatter = new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric" });

function metaLine(post) {
  const parsed = new Date(post.updatedAt || post.date);
  const month = Number.isNaN(parsed.getTime()) ? "" : monthFormatter.format(parsed);
  return `${post.readingMinutes} min czytania, aktualizacja: ${month}`;
}

function topicLabel(id) {
  return BLOG_TOPICS.find((topic) => topic.id === id)?.label || "Poradnik";
}

function byNewest(a, b) {
  return new Date(b.updatedAt || b.date).getTime() - new Date(a.updatedAt || a.date).getTime();
}

function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
}

function Arrow({ className = "" }) {
  return (
    <svg aria-hidden="true" className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

// Wiersz listy: miniatura, temat, tytuł, opis, czas czytania.
function PostRow({ post, showTopic = true }) {
  return (
    <article className="group grid grid-cols-[96px_1fr] gap-5 border-t border-[#D7E1E8] py-6 first:border-t-0 first:pt-0 sm:grid-cols-[150px_1fr] sm:gap-7">
      <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true" className="relative block aspect-[4/3] overflow-hidden rounded-md bg-[#EEF4F7]">
        <Image className="object-cover" src={post.image} fill sizes="150px" alt="" />
      </Link>
      <div className="min-w-0">
        {showTopic ? <p className="text-[13px] font-medium text-[#0F3D5E]">{topicLabel(post.topic)}</p> : null}
        <h3 className="mt-1 text-[19px] font-semibold leading-snug tracking-[-0.01em] text-[#13202C] sm:text-[21px]">
          <Link href={`/blog/${post.slug}`} className="decoration-[#E3A83E] decoration-2 underline-offset-4 group-hover:underline">
            {post.title}
          </Link>
        </h3>
        <p className={`${BlogSerifFont.className} mt-2 line-clamp-2 text-[16px] leading-7 text-[#4A5866]`}>{post.description}</p>
        <p className="mt-2 text-[13px] text-[#6B7785]">{metaLine(post)}</p>
      </div>
    </article>
  );
}

export default function BlogIndex({ posts = [] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");

  // ?temat=koszty – link prosto do jednego tematu
  useEffect(() => {
    if (!router.isReady) return;
    const fromUrl = String(router.query.temat || "");
    setTopic(BLOG_TOPICS.some((item) => item.id === fromUrl) ? fromUrl : "");
  }, [router.isReady, router.query.temat]);

  const chooseTopic = (id) => {
    setTopic(id);
    router.replace(id ? `/blog?temat=${id}` : "/blog", undefined, { shallow: true, scroll: false });
  };

  const bySlug = useMemo(() => new Map(posts.map((post) => [post.slug, post])), [posts]);
  const newest = useMemo(() => [...posts].sort(byNewest), [posts]);
  const counts = useMemo(() => {
    const result = {};
    for (const post of posts) result[post.topic] = (result[post.topic] || 0) + 1;
    return result;
  }, [posts]);
  const topics = BLOG_TOPICS.filter((item) => counts[item.id]);

  const isFiltering = Boolean(query.trim() || topic);
  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return newest.filter((post) => {
      if (topic && post.topic !== topic) return false;
      if (!words.length) return true;
      const haystack = normalize([post.title, post.description, ...(post.keywords || [])].join(" "));
      return words.every((word) => haystack.includes(word));
    });
  }, [newest, query, topic]);

  const [feature, ...rest] = newest;
  const recent = rest.slice(0, 4);
  const startPosts = START_PATH.map((item) => ({ ...item, post: bySlug.get(item.slug) })).filter((item) => item.post);

  return (
    <div
      className={`${BlogDisplayFont.className} bg-white text-[#13202C]`}
      style={{ fontVariationSettings: '"wdth" 100' }}
    >
      {/* Nagłówek: tytuł, wyszukiwarka i spis najczęstszych pytań */}
      <section className="bg-[#0F3D5E] text-white">
        <div className="mx-auto grid w-11/12 max-w-6xl gap-12 py-14 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <p className="text-[15px] text-white/70">Baza wiedzy Onesta</p>
            <h1
              className="mt-4 text-[44px] font-semibold leading-[1.02] tracking-[-0.015em] sm:text-[58px] lg:text-[68px]"
              style={{ fontVariationSettings: '"wdth" 92, "opsz" 96' }}
            >
              Zanim kupisz mieszkanie za&nbsp;granicą
            </h1>
            <p className={`${BlogSerifFont.className} mt-6 max-w-xl text-[19px] leading-8 text-white/85`}>
              Hiszpania, Cypr, Chorwacja, Portugalia. Odpowiadamy na pytania, które klienci zadają nam każdego dnia: o koszty, podatki, wynajem, ceny i formalności. Konkretnie, z liczbami i datą aktualizacji.
            </p>
            <label className="mt-8 flex max-w-xl items-center gap-3 rounded-lg bg-white px-4 py-3.5 text-[#13202C] shadow-[0_10px_30px_rgba(5,25,40,0.25)] focus-within:ring-2 focus-within:ring-[#E3A83E]">
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0F3D5E" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="sr-only">Szukaj w poradnikach</span>
              <input
                className="w-full bg-transparent text-[16px] outline-none placeholder:text-[#7D8A96]"
                placeholder="Czego szukasz? Np. podatki, licencja, Torrevieja"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          <nav aria-label="Najczęstsze pytania klientów" className="lg:pt-10">
            <p className="text-[15px] text-white/70">Najczęściej pytacie nas</p>
            <ul className="mt-4">
              {QUESTIONS.filter((item) => bySlug.has(item.slug)).map((item) => (
                <li key={item.slug} className="border-t border-white/15 last:border-b">
                  <Link
                    href={`/blog/${item.slug}`}
                    className="group flex items-center justify-between gap-6 py-4 text-[19px] font-medium leading-snug transition-colors hover:text-[#F2C36B] focus-visible:text-[#F2C36B] focus-visible:outline-none sm:text-[21px]"
                  >
                    <span>{item.q}</span>
                    <Arrow className="shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-[#F2C36B]" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* Tematy – przyklejone pod nagłówkiem strony */}
      <div className="sticky top-[74px] z-20 border-b border-[#D7E1E8] bg-white/95 backdrop-blur xl:top-[82px]">
        <div className="mx-auto w-11/12 max-w-6xl">
          <div className="-mx-[4.5%] flex gap-7 overflow-x-auto px-[4.5%] [scrollbar-width:none] md:mx-0 md:px-0" role="tablist" aria-label="Tematy">
            {[{ id: "", label: "Wszystko", count: posts.length }, ...topics.map((item) => ({ ...item, count: counts[item.id] }))].map((item) => {
              const active = topic === item.id;
              return (
                <button
                  key={item.id || "all"}
                  role="tab"
                  aria-selected={active}
                  className={`relative shrink-0 py-4 text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E3A83E] ${
                    active ? "font-semibold text-[#13202C]" : "text-[#5B6875] hover:text-[#13202C]"
                  }`}
                  type="button"
                  onClick={() => chooseTopic(item.id)}
                >
                  {item.label}
                  <sup className="ml-1 text-[11px] text-[#8A96A2]">{item.count}</sup>
                  {active ? <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#E3A83E]" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isFiltering ? (
        <section className="mx-auto w-11/12 max-w-3xl py-12 md:py-16">
          <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-[28px] font-semibold tracking-[-0.02em]">
              {query.trim() ? `Wyniki dla „${query.trim()}”` : topicLabel(topic)}
            </h2>
            <button
              className="text-[15px] font-medium text-[#0F3D5E] underline decoration-[#E3A83E] decoration-2 underline-offset-4"
              type="button"
              onClick={() => {
                setQuery("");
                chooseTopic("");
              }}
            >
              Wyczyść i pokaż wszystko
            </button>
          </div>
          {topic && !query.trim() ? (
            <p className={`${BlogSerifFont.className} -mt-5 mb-8 text-[17px] text-[#4A5866]`}>
              {BLOG_TOPICS.find((item) => item.id === topic)?.hint}
            </p>
          ) : null}
          {results.length ? (
            results.map((post) => <PostRow key={post.slug} post={post} showTopic={!topic} />)
          ) : (
            <p className={`${BlogSerifFont.className} text-[18px] leading-8 text-[#4A5866]`}>
              Nie mamy jeszcze tekstu na ten temat. Spróbuj innego słowa albo{" "}
              <Link href="/polskie-biuro-nieruchomosci-w-hiszpanii" className="font-semibold text-[#0F3D5E] underline decoration-[#E3A83E] decoration-2 underline-offset-4">
                zapytaj nas bezpośrednio
              </Link>
              .
            </p>
          )}
        </section>
      ) : (
        <>
          {/* Nowe i zaktualizowane */}
          {feature ? (
            <section className="mx-auto w-11/12 max-w-6xl py-14 md:py-20">
              <h2 className="text-[28px] font-semibold tracking-[-0.02em] md:text-[32px]">Nowe i zaktualizowane</h2>
              <div className="mt-8 grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
                <article className="group">
                  <Link href={`/blog/${feature.slug}`} tabIndex={-1} aria-hidden="true" className="relative block aspect-[16/10] overflow-hidden rounded-md bg-[#EEF4F7]">
                    <Image className="object-cover" src={feature.image} fill sizes="(min-width: 1024px) 640px, 92vw" alt="" priority />
                  </Link>
                  <p className="mt-6 text-[13px] font-medium text-[#0F3D5E]">{topicLabel(feature.topic)}</p>
                  <h3 className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[34px]" style={{ fontVariationSettings: '"wdth" 90, "opsz" 72' }}>
                    <Link href={`/blog/${feature.slug}`} className="decoration-[#E3A83E] decoration-[3px] underline-offset-[6px] group-hover:underline">
                      {feature.title}
                    </Link>
                  </h3>
                  <p className={`${BlogSerifFont.className} mt-4 text-[18px] leading-8 text-[#4A5866]`}>{feature.description}</p>
                  <p className="mt-4 text-[13px] text-[#6B7785]">{metaLine(feature)}</p>
                </article>
                <div className="lg:border-l lg:border-[#D7E1E8] lg:pl-12">
                  {recent.map((post) => (
                    <article key={post.slug} className="group border-t border-[#D7E1E8] py-5 first:border-t-0 first:pt-0">
                      <p className="text-[13px] font-medium text-[#0F3D5E]">{topicLabel(post.topic)}</p>
                      <h3 className="mt-1 text-[19px] font-semibold leading-snug tracking-[-0.01em]">
                        <Link href={`/blog/${post.slug}`} className="decoration-[#E3A83E] decoration-2 underline-offset-4 group-hover:underline">
                          {post.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-[13px] text-[#6B7785]">{metaLine(post)}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Pierwszy zakup: prawdziwa kolejność, więc numerowane kroki na osi */}
          {startPosts.length ? (
            <section className="bg-[#EEF4F7]">
              <div className="mx-auto w-11/12 max-w-6xl py-14 md:py-20">
                <h2 className="text-[28px] font-semibold tracking-[-0.02em] md:text-[32px]">Pierwszy raz kupujesz w Hiszpanii?</h2>
                <p className={`${BlogSerifFont.className} mt-3 max-w-2xl text-[18px] leading-8 text-[#4A5866]`}>
                  Te cztery teksty przeprowadzą Cię od pomysłu do wyboru biura. Czytaj je po kolei.
                </p>
                <ol className="relative mt-10 grid gap-8 md:grid-cols-4 md:gap-6">
                  <span aria-hidden="true" className="absolute left-[19px] top-5 hidden h-px bg-[#0F3D5E]/25 md:block md:left-5 md:right-[calc(25%-20px)]" />
                  {startPosts.map(({ slug, step, post }, index) => (
                    <li key={slug} className="relative grid grid-cols-[40px_1fr] gap-4 md:block">
                      <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#0F3D5E] text-[17px] font-semibold text-white">
                        {index + 1}
                      </span>
                      <div className="md:mt-5">
                        <p className="text-[15px] font-semibold text-[#0F3D5E]">{step}</p>
                        <Link
                          href={`/blog/${slug}`}
                          className={`${BlogSerifFont.className} mt-1 block text-[17px] leading-7 text-[#13202C] underline decoration-[#0F3D5E]/25 underline-offset-4 transition hover:decoration-[#E3A83E] hover:decoration-2`}
                        >
                          {post.title}
                        </Link>
                        <p className="mt-2 text-[13px] text-[#6B7785]">{post.readingMinutes} min czytania</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ) : null}

          {/* Tematy */}
          <div className="mx-auto w-11/12 max-w-6xl py-6 md:py-10">
            {topics.map((item) => {
              const topicPosts = newest.filter((post) => post.topic === item.id);
              return (
                <section key={item.id} className="grid gap-6 border-t border-[#D7E1E8] py-12 first:border-t-0 lg:grid-cols-[280px_1fr] lg:gap-14">
                  <div className="lg:sticky lg:top-[150px] lg:h-fit">
                    <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{item.label}</h2>
                    <p className={`${BlogSerifFont.className} mt-2 text-[17px] leading-7 text-[#4A5866]`}>{item.hint}</p>
                    {topicPosts.length > 3 ? (
                      <button
                        className="mt-4 inline-flex items-center gap-2 text-[15px] font-medium text-[#0F3D5E] underline decoration-[#E3A83E] decoration-2 underline-offset-4"
                        type="button"
                        onClick={() => {
                          chooseTopic(item.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Wszystkie artykuły ({topicPosts.length})
                      </button>
                    ) : null}
                  </div>
                  <div>
                    {topicPosts.slice(0, 3).map((post) => (
                      <PostRow key={post.slug} post={post} showTopic={false} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* Konsultacja */}
      <section className="bg-[#0F3D5E] text-white">
        <div className="mx-auto grid w-11/12 max-w-6xl gap-8 py-14 md:grid-cols-[1fr_auto] md:items-center md:py-16">
          <div>
            <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] md:text-[38px]" style={{ fontVariationSettings: '"wdth" 92, "opsz" 96' }}>
              Nie znalazłeś odpowiedzi?
            </h2>
            <p className={`${BlogSerifFont.className} mt-3 max-w-xl text-[18px] leading-8 text-white/85`}>
              Zadaj pytanie nam. Doradzimy bezpłatnie, od czego zacząć i na co uważać przy zakupie w Hiszpanii.
            </p>
          </div>
          <Link
            href="/polskie-biuro-nieruchomosci-w-hiszpanii"
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#E3A83E] px-7 py-4 text-[16px] font-semibold text-[#13202C] transition hover:bg-[#F2C36B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Umów bezpłatną konsultację
          </Link>
        </div>
      </section>
    </div>
  );
}
