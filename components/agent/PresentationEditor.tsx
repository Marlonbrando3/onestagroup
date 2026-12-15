import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  FaArrowLeft,
  FaChevronDown,
  FaCheck,
  FaCopy,
  FaExternalLinkAlt,
  FaRegTrashAlt,
  FaSave,
  FaTimes,
} from "react-icons/fa";
import AgentHeader from "@/components/agent/AgentHeader";
import CrmContactPicker, { type PickedCrmContact } from "@/components/agent/CrmContactPicker";
import PropertyCard from "@/components/SearchEngine/PropertyCard";
import { HomeMontserratSans } from "@/fonts/homeFonts";
import type { AgentOffer } from "@/lib/agentOffers";
import { supabase } from "@/lib/supabaseClient";

type AgentIdentity = {
  id: string;
  email: string;
  name: string;
};

type PresentationEditorProps = {
  presentationId?: string;
};

export default function PresentationEditor({
  presentationId,
}: PresentationEditorProps) {
  const router = useRouter();
  const [accessToken, setAccessToken] = useState("");
  const [agent, setAgent] = useState<AgentIdentity | null>(null);
  const [publicToken, setPublicToken] = useState("");
  const [currentId, setCurrentId] = useState(presentationId || "");
  const [offers, setOffers] = useState<AgentOffer[]>([]);
  const [presentationName, setPresentationName] = useState("");
  const [clientSalutation, setClientSalutation] = useState<"" | "pani" | "pan" | "panstwo">("");
  const [clientName, setClientName] = useState("");
  // Wzorzec = prezentacja do puli czatu ofertowego: bez klienta, z tytułem dla odbiorcy (tylko Marek)
  const [isTemplate, setIsTemplate] = useState(false);
  const [publicTitle, setPublicTitle] = useState("");
  const [publicSubtitle, setPublicSubtitle] = useState("");
  const [crmContact, setCrmContact] = useState<PickedCrmContact | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        router.replace(`/agentlogin?redirect=${encodeURIComponent(router.asPath)}`);
        return;
      }
      setAccessToken(data.session.access_token);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.replace(`/agentlogin?redirect=${encodeURIComponent(router.asPath)}`);
        return;
      }
      setAccessToken(session.access_token);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const endpoint = presentationId
          ? `/api/agent/presentation/${presentationId}`
          : "/api/agent/lists";
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const payload = await response.json();

        if (response.status === 401 || response.status === 403) {
          await supabase.auth.signOut();
          router.replace(
            response.status === 403
              ? "/agentlogin?error=access"
              : `/agentlogin?redirect=${encodeURIComponent(router.asPath)}`,
          );
          return;
        }
        if (!response.ok) {
          throw new Error(payload?.error || "Nie udało się pobrać prezentacji");
        }
        if (!active) return;

        setAgent(payload.agent || null);
        if (presentationId) {
          const presentation = payload.data;
          setPublicToken(presentation?.public_token || "");
          setOffers(Array.isArray(presentation?.offers) ? presentation.offers : []);
          setPresentationName(presentation?.presentation_name || "");
          setClientSalutation(presentation?.client_salutation || "");
          setClientName(presentation?.client_name || "");
          setIsTemplate(Boolean(presentation?.is_template));
          setPublicTitle(presentation?.public_title || "");
          setPublicSubtitle(presentation?.public_subtitle || "");
          setCrmContact(
            presentation?.crm_contact?.id
              ? { id: presentation.crm_contact.id, name: presentation.crm_contact.name || "Klient" }
              : null,
          );
          setContactName(presentation?.contact_name || presentation?.agent_name || "");
          setContactEmail(presentation?.contact_email || presentation?.agent_email || "");
          setContactPhone(presentation?.contact_phone || "");
        } else {
          const stored = window.sessionStorage.getItem("agent-presentation-draft");
          const parsed = stored ? JSON.parse(stored) : [];
          setOffers(Array.isArray(parsed) ? parsed : []);
          // Klient (szansa sprzedaży) wybrany już przy wyborze ofert – skojarzenie zapisze się z linkiem.
          try {
            const draftContact = JSON.parse(window.sessionStorage.getItem("agent-presentation-draft-crm") || "null");
            if (draftContact?.id && router.query.wzorzec !== "1") {
              setCrmContact({ id: String(draftContact.id), name: String(draftContact.name || "Klient") });
              setClientName((current) => current || String(draftContact.name || ""));
            }
          } catch {
            // bez klienta
          }
          if (router.query.wzorzec === "1") setIsTemplate(true);
          setContactName((current) => current || payload.agent?.name || "");
          setContactEmail((current) => current || payload.agent?.email || "");
        }
      } catch (error: any) {
        if (active) {
          setErrorMessage(error?.message || "Nie udało się pobrać prezentacji");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [accessToken, presentationId, router]);

  useEffect(() => {
    const savedToken =
      typeof router.query.saved === "string" ? router.query.saved : "";
    if (!presentationId || !savedToken || typeof window === "undefined") return;

    setGeneratedUrl(`${window.location.origin}/oferty/${savedToken}`);
    void router.replace(`/agent/prezentacja/${presentationId}`, undefined, {
      shallow: true,
    });
  }, [presentationId, router, router.query.saved]);

  const removeOffer = (externalId: string) => {
    setGeneratedUrl("");
    setOffers((current) =>
      current.filter((offer) => String(offer.external_id) !== externalId),
    );
  };

  const savePresentation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!offers.length || !accessToken || saving) return;

    setSaving(true);
    setErrorMessage("");
    try {
      const editingId = currentId || presentationId;
      const response = await fetch(
        editingId ? `/api/agent/presentation/${editingId}` : "/api/agent/lists",
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            presentationName,
            clientSalutation,
            clientName,
            isTemplate,
            publicTitle,
            publicSubtitle,
            crmContactId: isTemplate ? null : crmContact?.id || null,
            contactName,
            contactEmail,
            contactPhone,
            propertyIds: offers.map((offer) => offer.external_id),
          }),
        },
      );
      const payload = await response.json();

      if (response.status === 401 || response.status === 403) {
        await supabase.auth.signOut();
        router.replace(response.status === 403 ? "/agentlogin?error=access" : "/agentlogin");
        return;
      }
      if (!response.ok) {
        throw new Error(payload?.error || "Nie udało się zapisać prezentacji");
      }

      const savedId = payload.id || payload.data?.id || editingId;
      const token = payload.token || payload.data?.public_token;
      window.sessionStorage.removeItem("agent-presentation-draft");
      window.sessionStorage.removeItem("agent-presentation-draft-crm");
      if (!editingId) {
        if (agent?.id) {
          window.sessionStorage.removeItem(`agent-offers:${agent.id}`);
          window.sessionStorage.removeItem(`agent-crm-contact:${agent.id}`);
        }
        await router.replace(`/agent/prezentacja/${savedId}?saved=${token}`);
        return;
      }

      setPublicToken(token || "");
      setCurrentId(savedId);
      setGeneratedUrl(`${window.location.origin}/oferty/${token}`);
    } catch (error: any) {
      setErrorMessage(error?.message || "Nie udało się zapisać prezentacji");
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  if (loading) {
    return (
      <div className={`${HomeMontserratSans.className} min-h-screen bg-[#f4f6f8] text-[#182334]`}>
        <AgentHeader active="editor" agentName={agent?.name} />
        <div className="flex min-h-[65vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#eadbbd] border-t-[#182334]" />
        </div>
      </div>
    );
  }

  return (
    <div className={`${HomeMontserratSans.className} min-h-screen bg-[#f4f6f8] text-[#182334]`}>
      <AgentHeader active="editor" agentName={agent?.name} />
      {/* Na dużych ekranach strona nie przewija się jako całość: „Wróć…” i dane prezentacji stoją,
          a lewy panel i podgląd ofert mają własne przewijanie. */}
      <main className="mx-auto max-w-[1500px] px-4 py-8 lg:px-8 xl:flex xl:h-[calc(100dvh-77px)] xl:flex-col xl:overflow-hidden xl:py-6">
        <button
          type="button"
          onClick={() => router.push(presentationId ? "/agent/prezentacje" : "/agent")}
          className="mb-6 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#7b6844]"
        >
          <FaArrowLeft aria-hidden="true" />
          {presentationId ? "Wróć do prezentacji" : "Wróć do wyboru ofert"}
        </button>

        <div className="grid items-start gap-7 xl:min-h-0 xl:flex-1 xl:grid-cols-[370px_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
          <form
            onSubmit={savePresentation}
            className="onestaScroll overflow-hidden rounded-2xl border border-[#ddd3c4] bg-white shadow-[0_16px_45px_rgba(24,35,52,0.08)] xl:max-h-full xl:overflow-y-auto xl:overscroll-contain"
          >
            <div className="bg-[#182334] px-6 py-6 text-white">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#d6b66f]">
                {presentationId ? "Edycja prezentacji" : "Ostatni krok"}
              </p>
              <h1 className="mt-2 text-[27px] font-extrabold leading-tight">
                Dane prezentacji
              </h1>
              <p className="mt-3 text-[11px] leading-5 text-slate-300">
                {isTemplate
                  ? "Wzorzec trafia do puli czatu ofertowego – zobaczą go różne osoby, dlatego bez danych klienta."
                  : "Zwrot do klienta i dane agenta zobaczy klient na swojej stronie z ofertami."}
              </p>
            </div>

            <div className="grid gap-4 p-6">
              {agent?.email?.toLowerCase() === "marek.marszalek@onesta.com.pl" || isTemplate ? (
                <div className="grid gap-2 text-[11px] font-bold text-[#334155]">
                  <span>Rodzaj prezentacji</span>
                  <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[#ddd3c4]">
                    {[
                      { value: false, label: "Dla klienta" },
                      { value: true, label: "Wzorzec (czat)" },
                    ].map((option) => (
                      <button
                        key={option.label}
                        type="button"
                        disabled={agent?.email?.toLowerCase() !== "marek.marszalek@onesta.com.pl"}
                        onClick={() => {
                          setIsTemplate(option.value);
                          setGeneratedUrl("");
                        }}
                        className={`min-h-[40px] text-[11px] font-extrabold uppercase tracking-[0.08em] transition ${
                          isTemplate === option.value ? "bg-[#182334] text-white" : "bg-white text-[#526173] hover:bg-[#f5f1ea]"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[9px] font-medium leading-4 text-slate-400">
                    {isTemplate
                      ? "Wzorzec nie jest przypisany do klienta. Z linku z czatu widać w CRM, kto go oglądał; bez linku – brak śledzenia i przycisku „Interesuje mnie”."
                      : "Prezentacja dla konkretnego klienta – można ją skojarzyć z jego kartą w CRM."}
                  </span>
                </div>
              ) : null}
              <label className="grid gap-2 text-[11px] font-bold text-[#334155]">
                Nazwa prezentacji
                <input
                  required
                  maxLength={160}
                  value={presentationName}
                  onChange={(event) => setPresentationName(event.target.value)}
                  className="presentationInput"
                  placeholder={isTemplate ? "np. Pula: 400–500 tys. · Costa del Sol" : "np. Apartamenty dla Państwa Kowalskich"}
                />
                <span className="text-[9px] font-medium leading-4 text-slate-400">
                  Nazwa jest widoczna w panelu prezentacji i pomaga ją później odnaleźć.
                </span>
              </label>

              <div className="my-1 border-t border-[#e8e0d5]" />

              {isTemplate ? (
                <div className="grid gap-2 text-[11px] font-bold text-[#334155]">
                  <span>Tytuł widoczny dla klienta</span>
                  <input
                    required
                    maxLength={160}
                    value={publicTitle}
                    onChange={(event) => setPublicTitle(event.target.value)}
                    className="presentationInput"
                    placeholder="np. Costa Blanca"
                  />
                  <span className="mt-2">Podtytuł (np. widełki budżetu)</span>
                  <input
                    maxLength={160}
                    value={publicSubtitle}
                    onChange={(event) => setPublicSubtitle(event.target.value)}
                    className="presentationInput"
                    placeholder="np. 300–400 tys. €"
                  />
                  <div className="mt-1 rounded-xl bg-[#182334] px-4 py-4 text-white">
                    <p className="text-[8px] font-extrabold uppercase tracking-[0.16em] text-slate-400">Podgląd nagłówka</p>
                    <p className="mt-2 text-[8px] font-extrabold uppercase tracking-[0.16em] text-[#d6b66f]">Wstępnie wybrane oferty</p>
                    <p className="mt-1 text-[19px] font-extrabold leading-tight">{publicTitle.trim() || "Oferty wybrane dla Ciebie"}</p>
                    {publicSubtitle.trim() ? (
                      <p className="mt-1 text-[10px] font-extrabold leading-tight text-[#d6b66f]">{publicSubtitle.trim()}</p>
                    ) : null}
                    <p className="mt-2 text-[10px] font-medium leading-4 text-slate-300">
                      Na podstawie Twoich odpowiedzi wybraliśmy oferty, które — wierzymy — mogą spełnić Twoje oczekiwania.
                    </p>
                  </div>
                </div>
              ) : (
              <>

              <div className="grid gap-2 text-[11px] font-bold text-[#334155]">
                <span>Prezentacja przygotowana dla</span>
                <div className="grid grid-cols-[138px_minmax(0,1fr)] gap-2">
                  <div className="relative">
                    <select
                      value={clientSalutation}
                      onChange={(event) => setClientSalutation(event.target.value as typeof clientSalutation)}
                      className="presentationInput w-full cursor-pointer appearance-none !pl-3 !pr-8"
                      aria-label="Zwrot do klienta"
                    >
                      <option value="pani">Pani</option>
                      <option value="pan">Pana</option>
                      <option value="panstwo">Państwa</option>
                      <option value="">bez zwrotu</option>
                    </select>
                    <FaChevronDown
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#9b7a36]"
                    />
                  </div>
                  <input
                    maxLength={120}
                    value={clientName}
                    onChange={(event) => setClientName(event.target.value)}
                    className="presentationInput"
                    aria-label="Imię i nazwisko klienta (kogo?)"
                    placeholder={
                      clientSalutation === "panstwo"
                        ? "np. Janowskich"
                        : clientSalutation === "pani"
                          ? "np. Anny Nowak"
                          : "np. Jana Kowalskiego"
                    }
                  />
                </div>
                <span className="text-[9px] font-medium leading-4 text-slate-400">
                  Imię i nazwisko wpisz w odmianie (kogo?), np. „Janowskich”, „Jana Kowalskiego”. Można zostawić puste.
                </span>
                {(() => {
                  const title = { pani: "Pani", pan: "Pana", panstwo: "Państwa" } as const;
                  const withYou = { pani: "z Panią", pan: "z Panem", panstwo: "z Państwem" } as const;
                  const name = clientName.trim();
                  const heading = name
                    ? `${clientSalutation ? `${title[clientSalutation]} ` : ""}${name}`
                    : clientSalutation
                      ? `Oferty wybrane dla ${title[clientSalutation]}`
                      : "Oferty wybrane dla Ciebie";
                  const claim = clientSalutation
                    ? `Po rozmowie ${withYou[clientSalutation]} wyselekcjonowaliśmy oferty, które — wierzymy — spełnią ${title[clientSalutation]} oczekiwania.`
                    : "Po naszej rozmowie wyselekcjonowaliśmy oferty, które — wierzymy — spełnią Twoje oczekiwania.";
                  return (
                    <div className="mt-1 rounded-xl bg-[#182334] px-4 py-4 text-white">
                      <p className="text-[8px] font-extrabold uppercase tracking-[0.16em] text-slate-400">Podgląd nagłówka</p>
                      <p className="mt-2 text-[8px] font-extrabold uppercase tracking-[0.16em] text-[#d6b66f]">
                        {name ? "Prezentacja przygotowana dla" : "Indywidualna prezentacja ofert"}
                      </p>
                      <p className="mt-1 text-[19px] font-extrabold leading-tight">{heading}</p>
                      <p className="mt-2 text-[10px] font-medium leading-4 text-slate-300">{claim}</p>
                    </div>
                  );
                })()}
              </div>

              <CrmContactPicker
                accessToken={accessToken}
                value={crmContact}
                onChange={(value) => {
                  setCrmContact(value);
                  setGeneratedUrl("");
                }}
              />
              </>
              )}

              <div className="my-1 border-t border-[#e8e0d5]" />
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9b7a36]">Agent prowadzący</p>

              <label className="grid gap-2 text-[11px] font-bold text-[#334155]">
                Imię i nazwisko
                <input
                  required
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  className="presentationInput"
                  placeholder="Jan Kowalski"
                />
              </label>
              <label className="grid gap-2 text-[11px] font-bold text-[#334155]">
                Adres e-mail
                <input
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(event) => setContactEmail(event.target.value)}
                  className="presentationInput"
                  placeholder="agent@onesta.com.pl"
                />
              </label>
              <label className="grid gap-2 text-[11px] font-bold text-[#334155]">
                Numer telefonu
                <input
                  required
                  type="tel"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  className="presentationInput"
                  placeholder="+48 500 000 000"
                />
              </label>

              <div className="rounded-xl bg-[#f5f1ea] px-4 py-3 text-[11px] font-semibold text-[#526173]">
                W prezentacji: <strong className="text-[#182334]">{offers.length} ofert</strong>
              </div>

              {errorMessage ? (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[12px] font-semibold text-red-700">
                  {errorMessage}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={!offers.length || saving}
                className="mt-1 flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-[#d6b66f] px-5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#182334] transition hover:bg-[#182334] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FaSave aria-hidden="true" />
                {saving
                  ? "Zapisywanie..."
                  : currentId || presentationId
                    ? "Zapisz zmiany i link"
                    : "Zapisz i wygeneruj link"}
              </button>
            </div>
          </form>

          <section className="onestaScroll min-w-0 xl:h-full xl:overflow-y-auto xl:overscroll-contain xl:pb-6 xl:pr-3">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9b7a36]">
                  Podgląd zawartości
                </p>
                <h2 className="mt-2 text-[30px] font-extrabold tracking-[-0.03em]">
                  Oferty w prezentacji{" "}
                  <span className="text-[#9b7a36]">({offers.length})</span>
                </h2>
              </div>
              <p className="text-[11px] leading-5 text-slate-500">
                Usuń ofertę, klikając{" "}
                <FaRegTrashAlt aria-label="ikonę kosza" className="inline-block align-[-2px] text-[12px] text-red-500" />, jeśli nie ma
                trafić do klienta.
              </p>
            </div>

            {offers.length ? (
              <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
                {offers.map((offer, index) => (
                  <div key={offer.external_id} className="relative min-w-0">
                    <PropertyCard property={offer} showFeedRef />
                    <button
                      type="button"
                      onClick={() => removeOffer(String(offer.external_id))}
                      aria-label={`Usuń ofertę ${index + 1} z prezentacji`}
                      className="absolute right-3 top-3 z-30 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#182334] text-[14px] text-white shadow-lg transition hover:bg-red-700"
                    >
                      <FaRegTrashAlt aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#ddd3c4] bg-white px-6 py-20 text-center">
                <p className="text-[14px] font-bold text-slate-500">
                  Prezentacja nie zawiera już żadnych ofert.
                </p>
                <button type="button" onClick={() => router.push("/agent")} className="mt-5 rounded-full bg-[#182334] px-6 py-3 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white">
                  Wróć do wyboru ofert
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      {generatedUrl ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#101828]/70 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-[620px] rounded-[24px] bg-white p-7 shadow-[0_30px_90px_rgba(0,0,0,0.3)] sm:p-10">
            <button type="button" onClick={() => setGeneratedUrl("")} aria-label="Zamknij" className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#f1ede7] text-[#182334]">
              <FaTimes />
            </button>
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e9f3ee] text-[21px] text-[#216e63]">
              <FaCheck />
            </div>
            <p className="mt-6 text-[10px] font-extrabold uppercase tracking-[0.17em] text-[#9b7a36]">
              Prezentacja zapisana
            </p>
            <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em]">
              Publiczny link dla klienta
            </h2>
            <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#d9d0c4] bg-[#faf8f4] p-2 pl-4">
              <input readOnly value={generatedUrl} className="min-w-0 flex-1 bg-transparent text-[12px] font-semibold text-[#334155] outline-none" />
              <button type="button" onClick={copyLink} className="flex h-11 shrink-0 items-center gap-2 rounded-lg bg-[#182334] px-4 text-[10px] font-extrabold uppercase tracking-[0.1em] text-white">
                <FaCopy /> {copied ? "Skopiowano" : "Kopiuj"}
              </button>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a href={generatedUrl} target="_blank" rel="noreferrer" className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-[#b8954c] text-[10px] font-extrabold uppercase tracking-[0.11em] text-[#182334]">
                <FaExternalLinkAlt /> Otwórz prezentację
              </a>
              <button type="button" onClick={() => router.push("/agent/prezentacje")} className="h-12 flex-1 rounded-full bg-[#d6b66f] text-[10px] font-extrabold uppercase tracking-[0.11em] text-[#182334]">
                Wszystkie prezentacje
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <style jsx global>{`
        /* Przewijanie w kolorach strony (złoty suwak na kremowym tle). */
        .onestaScroll { scrollbar-width: thin; scrollbar-color: #c9a75e #f1ebe1; }
        .onestaScroll::-webkit-scrollbar { width: 8px; height: 8px; }
        .onestaScroll::-webkit-scrollbar-track { background: #f1ebe1; border-radius: 999px; }
        .onestaScroll::-webkit-scrollbar-thumb { background: #c9a75e; border-radius: 999px; border: 2px solid #f1ebe1; }
        .onestaScroll::-webkit-scrollbar-thumb:hover { background: #9b7a36; }
        .presentationInput { min-height: 48px; width: 100%; border: 1px solid #d9d0c4; border-radius: 10px; background: #fcfbf8; padding: 0 13px; color: #26364b; font-size: 12px; font-weight: 600; outline: none; }
        .presentationInput:focus { border-color: #b8954c; box-shadow: 0 0 0 3px rgba(184,149,76,.12); }
        @media (max-width: 1279px) { form.sticky { position: static; } }
      `}</style>
    </div>
  );
}
