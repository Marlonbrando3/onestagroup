import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import {
  HomePlayfairSans as PlayfairSans,
  HomeWorkSans as WorkSans,
} from "../../fonts/homeFonts";

// Strona główna bloga (od 18.12.2026): wyszukiwarka, klikalne tematy, „Najnowsze” w układzie magazynu,
// ścieżka dla początkujących i sekcje tematyczne. Temat artykułu = pole `topic` w pliku .mdx.
export const BLOG_TOPICS = [
  { id: "proces", label: "Proces zakupu", hint: "Krok po kroku od wyboru do aktu notarialnego" },
  { id: "koszty", label: "Koszty i podatki", hint: "Ile naprawdę kosztuje zakup i utrzymanie" },
  { id: "wynajem", label: "Wynajem i inwestycja", hint: "Przepisy, zarobki, licencje" },
  { id: "ceny", label: "Ceny i regiony", hint: "Dane z naszej bazy ofert i przewodniki po miejscowościach" },
  { id: "prawo", label: "Prawo i bezpieczeństwo", hint: "Zmiany przepisów, okupas, ryzyka" },
  { id: "cypr", label: "Cypr", hint: "Zakup na Cyprze Południowym" },
  { id: "inne", label: "Inne kraje", hint: "Chorwacja, Portugalia" },
];

// „Zaczynasz? Przeczytaj w tej kolejności”
const START_PATH = [
  "jak-kupic-nieruchomosc-w-hiszpanii",
  "nieruchomosci-w-hiszpanii-jak-wyglada-proces",
  "koszty-zakupu-nieruchomosci-hiszpania-costa-blanca",
  "jak-wybrac-biuro-nieruchomosci-w-hiszpanii",
];

const monthFormatter = new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric" });

function updatedLabel(post) {
  const parsed = new Date(post.updatedAt || post.date);
  if (Number.isNaN(parsed.getTime())) return "";
  return monthFormatter.format(parsed);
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

function Meta({ post, light = false }) {
  return (
    <p className={`text-xs ${light ? "text-white/80" : "text-[#7c8796]"}`}>
      Aktualizacja: {updatedLabel(post)} · {post.readingMinutes} min czytania
    </p>
  );
}

function TopicTag({ id, light = false }) {
  return (
    <span
      className={`text-[11px] font-bold uppercase tracking-[0.16em] ${
        light ? "text-[#f0d79f]" : "text-[#9b7a36]"
      }`}
    >
      {topicLabel(id)}
    </span>
  );
}

function PostCard({ post, priority = false }) {
  return (
    <article className="group flex flex-col">
      <Link
        href={`/blog/${post.slug}`}
        className="relative block aspect-[16/10] overflow-hidden rounded-xl bg-[#e8ddca]"
        aria-label={post.title}
        tabIndex={-1}
      >
        <Image
          className="object-cover transition duration-500 group-hover:scale-[1.04]"
          src={post.image}
          fill
          sizes="(min-width: 1280px) 380px, (min-width: 768px) 45vw, 92vw"
          alt=""
          priority={priority}
        />
      </Link>
      <div className="mt-4 flex flex-1 flex-col">
        <TopicTag id={post.topic} />
        <h3 className={`${PlayfairSans.className} mt-2 text-xl font-semibold leading-snug text-[#182334]`}>
          <Link href={`/blog/${post.slug}`} className="transition hover:text-[#9b7a36]">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#5f6b7a]">{post.description}</p>
        <div className="mt-3">
          <Meta post={post} />
        </div>
      </div>
    </article>
  );
}

function LeadStory({ post }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl bg-[#182334] lg:row-span-2">
      <Link href={`/blog/${post.slug}`} className="block h-full" aria-label={post.title}>
        <div className="relative aspect-[4/5] sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[460px]">
          <Image
            className="object-cover opacity-80 transition duration-700 group-hover:scale-[1.03]"
            src={post.image}
            fill
            sizes="(min-width: 1024px) 760px, 92vw"
            alt=""
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f1724] via-[#0f1724]/55 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 md:p-8">
            <TopicTag id={post.topic} light />
            <h3 className={`${PlayfairSans.className} mt-3 max-w-2xl text-2xl font-semibold leading-tight text-white md:text-[34px]`}>
              {post.title}
            </h3>
            <p className="mt-3 hidden max-w-2xl text-[15px] leading-7 text-white/85 md:line-clamp-2">
              {post.description}
            </p>
            <div className="mt-4">
              <Meta post={post} light />
            </div>
          </div>
        </div>
      </Link>
    </article>
  );
}

function SideStory({ post }) {
  return (
    <article className="group grid grid-cols-[120px_1fr] gap-4 sm:grid-cols-[160px_1fr]">
      <Link
        href={`/blog/${post.slug}`}
        className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-[#e8ddca]"
        aria-label={post.title}
        tabIndex={-1}
      >
        <Image className="object-cover transition duration-500 group-hover:scale-[1.04]" src={post.image} fill sizes="160px" alt="" />
      </Link>
      <div>
        <TopicTag id={post.topic} />
        <h3 className={`${PlayfairSans.className} mt-1.5 text-lg font-semibold leading-snug text-[#182334]`}>
          <Link href={`/blog/${post.slug}`} className="transition hover:text-[#9b7a36]">
            {post.title}
          </Link>
        </h3>
        <div className="mt-2">
          <Meta post={post} />
        </div>
      </div>
    </article>
  );
}

export default function BlogIndex({ posts = [] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");

  // ?temat=koszty – link do konkretnego tematu
  useEffect(() => {
    if (!router.isReady) return;
    const fromUrl = String(router.query.temat || "");
    if (BLOG_TOPICS.some((item) => item.id === fromUrl)) setTopic(fromUrl);
  }, [router.isReady, router.query.temat]);

  const chooseTopic = (id) => {
    const next = topic === id ? "" : id;
    setTopic(next);
    router.replace(next ? `/blog?temat=${next}` : "/blog", undefined, { shallow: true, scroll: false });
  };

  const newest = useMemo(() => [...posts].sort(byNewest), [posts]);
  const counts = useMemo(() => {
    const result = {};
    for (const post of posts) result[post.topic] = (result[post.topic] || 0) + 1;
    return result;
  }, [posts]);
  const startPosts = START_PATH.map((slug) => posts.find((post) => post.slug === slug)).filter(Boolean);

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

  const [lead, ...rest] = newest;
  const side = rest.slice(0, 3);

  return (
    <div className={`${WorkSans.className} bg-white text-[#182334]`}>
      {/* Nagłówek z wyszukiwarką i tematami */}
      <section className="bg-[#f7f3ec]">
        <div className="mx-auto w-11/12 max-w-6xl py-10 md:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#9b7a36]">Baza wiedzy Onesta</p>
          <h1 className={`${PlayfairSans.className} mt-3 max-w-3xl text-[34px] font-semibold leading-[1.1] md:text-5xl`}>
            Poradnik kupującego nieruchomość za granicą
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-8 text-[#5f6b7a]">
            Proces zakupu, koszty, podatki, wynajem i ceny w Hiszpanii i na Cyprze, opisane konkretnie i aktualizowane na bieżąco.
          </p>

          <div className="mt-7 flex max-w-2xl items-center gap-3 rounded-full border border-[#e2d4bd] bg-white px-5 py-3 shadow-sm focus-within:border-[#b8954c]">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9b7a36" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              aria-label="Szukaj w poradnikach"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-[#9aa3ae]"
              placeholder="Szukaj, np. podatki, licencja turystyczna, Torrevieja…"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          {/* Telefon: tematy w jednym przewijanym rzędzie, komputer: zawijane */}
          <div className="-mx-[4.5%] mt-5 flex gap-2 overflow-x-auto px-[4.5%] pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
            {BLOG_TOPICS.filter((item) => counts[item.id]).map((item) => (
              <button
                key={item.id}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition ${
                  topic === item.id
                    ? "border-[#182334] bg-[#182334] text-white"
                    : "border-[#e2d4bd] bg-white text-[#334155] hover:border-[#b8954c]"
                }`}
                type="button"
                aria-pressed={topic === item.id}
                onClick={() => chooseTopic(item.id)}
              >
                {item.label}
                <span className={`ml-1.5 text-xs ${topic === item.id ? "text-white/70" : "text-[#9aa3ae]"}`}>
                  {counts[item.id]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {isFiltering ? (
        <section className="mx-auto w-11/12 max-w-6xl py-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className={`${PlayfairSans.className} text-2xl font-semibold`}>
              {topic ? topicLabel(topic) : "Wyniki wyszukiwania"}
              <span className="ml-2 text-base font-normal text-[#7c8796]">({results.length})</span>
            </h2>
            <button
              className="text-sm font-semibold text-[#9b7a36] hover:underline"
              type="button"
              onClick={() => {
                setQuery("");
                if (topic) chooseTopic(topic);
              }}
            >
              Pokaż wszystkie artykuły
            </button>
          </div>
          {results.length ? (
            <div className="mt-8 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {results.map((post, index) => (
                <PostCard key={post.slug} post={post} priority={index < 3} />
              ))}
            </div>
          ) : (
            <p className="mt-8 text-[#5f6b7a]">
              Nic nie znaleźliśmy. Spróbuj innego słowa albo{" "}
              <Link href="/polskie-biuro-nieruchomosci-w-hiszpanii" className="font-semibold text-[#9b7a36] hover:underline">
                zapytaj nas bezpośrednio
              </Link>
              .
            </p>
          )}
        </section>
      ) : (
        <>
          {/* Najnowsze */}
          {lead ? (
            <section className="mx-auto w-11/12 max-w-6xl py-12 md:py-14">
              <h2 className="text-xs font-bold uppercase tracking-[0.24em] text-[#9b7a36]">Najnowsze</h2>
              <div className="mt-6 grid gap-8 lg:grid-cols-[1.45fr_1fr]">
                <LeadStory post={lead} />
                <div className="flex flex-col justify-between gap-6">
                  {side.map((post) => (
                    <SideStory key={post.slug} post={post} />
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Ścieżka dla początkujących */}
          {startPosts.length ? (
            <section className="bg-[#182334] text-white">
              <div className="mx-auto w-11/12 max-w-6xl py-12 md:py-14">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d6b36a]">Zaczynasz?</p>
                <h2 className={`${PlayfairSans.className} mt-3 text-2xl font-semibold md:text-3xl`}>
                  Przeczytaj w tej kolejności
                </h2>
                <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {startPosts.map((post, index) => (
                    <li key={post.slug}>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="group flex h-full flex-col rounded-xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-[#d6b36a]/60 hover:bg-white/[0.08]"
                      >
                        <span className={`${PlayfairSans.className} text-3xl font-semibold text-[#d6b36a]`}>{index + 1}</span>
                        <span className="mt-3 font-semibold leading-snug">{post.title}</span>
                        <span className="mt-auto pt-4 text-xs text-white/60">{post.readingMinutes} min czytania →</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          ) : null}

          {/* Sekcje tematyczne */}
          <div className="mx-auto w-11/12 max-w-6xl">
            {BLOG_TOPICS.filter((item) => counts[item.id]).map((item) => {
              const topicPosts = newest.filter((post) => post.topic === item.id);
              return (
                <section key={item.id} className="border-b border-[#eee6d8] py-12 last:border-b-0">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className={`${PlayfairSans.className} text-2xl font-semibold md:text-[28px]`}>{item.label}</h2>
                      <p className="mt-1 text-sm text-[#7c8796]">{item.hint}</p>
                    </div>
                    {topicPosts.length > 3 ? (
                      <button
                        className="text-sm font-semibold text-[#9b7a36] hover:underline"
                        type="button"
                        onClick={() => {
                          chooseTopic(item.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        Wszystkie ({topicPosts.length}) →
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-7 grid gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
                    {topicPosts.slice(0, 3).map((post) => (
                      <PostCard key={post.slug} post={post} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* Konsultacja */}
      <section className="bg-[#f7f3ec]">
        <div className="mx-auto flex w-11/12 max-w-6xl flex-col items-start gap-6 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className={`${PlayfairSans.className} text-2xl font-semibold md:text-3xl`}>
              Masz pytanie, którego tu nie ma?
            </h2>
            <p className="mt-2 max-w-xl text-[#5f6b7a]">
              Porozmawiaj z nami. Bezpłatnie doradzimy, od czego zacząć i na co uważać przy zakupie.
            </p>
          </div>
          <Link
            href="/polskie-biuro-nieruchomosci-w-hiszpanii"
            className="inline-flex shrink-0 items-center rounded-full bg-[#182334] px-7 py-4 text-sm font-semibold text-white transition hover:bg-[#b8954c]"
          >
            Umów bezpłatną konsultację
          </Link>
        </div>
      </section>
    </div>
  );
}
