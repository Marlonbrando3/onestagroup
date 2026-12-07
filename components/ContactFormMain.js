import React from "react";
import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/router";
import { HomeMontserratSans as MontserratSans } from "../fonts/homeFonts";
import { trackGoogleAdsContactConversion } from "@/analitycs/googleAdsConversion";

export default function ContactFormMain({ locale = "pl", contained = false, reference = "Strona główna", className = "" }) {
  const router = useRouter();
  const submitButton = useRef();
  const isEn = locale === "en";

  const [dataForm, setDataForm] = useState({
    Name: "",
    Phone: "",
    Email: "",
    Message: "",
  });

  const [consents, setConsents] = useState({
    privacy: false,
    marketing: false,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Dane bierzemy też prosto z pól formularza – autouzupełnianie przeglądarki nie zawsze trafia do stanu.
    const formData = new FormData(e.currentTarget);
    const fromForm = (key) => String(formData.get(key) || "").trim();
    const payloadForm = {
      Name: fromForm("name") || dataForm.Name,
      Phone: fromForm("phone") || dataForm.Phone,
      Email: fromForm("email") || dataForm.Email,
      Message: fromForm("message") || dataForm.Message,
    };
    const website = fromForm("website");

    if (!consents.privacy) {
      alert(
        isEn
          ? "You must accept the privacy policy."
          : "Musisz zaakceptować politykę prywatności.",
      );
      return;
    }

    if (submitButton.current) {
      submitButton.current.innerHTML = isEn ? "Sending..." : "Wysyłam...";
      submitButton.current.style.backgroundColor = "#d6b36a";
      submitButton.current.disabled = true;
    }

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          Ref: reference,
          dataForm: payloadForm,
          website,
          consents,
          source: router.asPath,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!res.ok) {
        throw new Error(`Contact form failed with status ${res.status}`);
      }

      trackGoogleAdsContactConversion();

      try {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: "form_main_site",
        });
      } catch (analyticsError) {
        console.error("Form sent, analytics failed:", analyticsError);
      }

      if (submitButton.current) {
        submitButton.current.style.backgroundColor = "#15803d";
        submitButton.current.innerHTML = isEn
          ? "Message sent"
          : "Wiadomość wysłana";
      }
    } catch (err) {
      console.error("Main contact form failed:", err);
      if (submitButton.current) {
        submitButton.current.innerHTML = isEn
          ? "Error, please try again"
          : "Błąd, spróbuj ponownie";
        submitButton.current.disabled = false;
      }
    }
  };

  const inputClass =
    "h-12 w-full rounded-md border border-[#d8c8ad] bg-[#fbf8f2] px-4 text-[#182334] outline-none transition placeholder:text-[#8a94a3] focus:border-[#b8954c]";

  return (
    <div
      id="contact"
      className={`${MontserratSans.className} overflow-hidden bg-[#111827] shadow-2xl ${contained ? "mx-auto mb-12 w-[90vw] max-w-[1180px] md:mb-16" : ""} ${className}`}
    >
      <div data-contact-layout className="grid lg:grid-cols-[0.82fr_1.18fr]">
        <aside data-contact-aside className="relative min-h-[360px] p-8 text-white lg:p-10">
          <div data-contact-photo className="absolute inset-0 bg-[url('/contactformbg.webp')] bg-cover bg-center opacity-35" />
          <div data-contact-overlay className="absolute inset-0 bg-[#111827]/82" />
          <div data-contact-content className="relative">
            <p data-contact-eyebrow className="text-sm font-bold uppercase tracking-[0.24em] text-[#d6b36a]">
              <strong className="normal-case">Onesta Group</strong>
            </p>
            <h3 data-contact-heading="intro" className="mt-4 text-3xl font-semibold leading-tight">
              {isEn
                ? "Let’s talk about a safe property purchase abroad."
                : "Porozmawiajmy o bezpiecznym zakupie nieruchomości."}
            </h3>
            <div data-contact-details className="mt-10 space-y-7 text-sm leading-7 text-white/78">
              <div>
                <p className="font-bold text-white">
                  {isEn ? "Client office" : "Biuro dla klientów"}
                </p>
                <p>45-865 Opole</p>
                <p>ul. Niemodlińska 58a</p>
              </div>
              <div>
                <p className="font-bold text-white">
                  {isEn ? "Costa Blanca office" : "Biuro Costa Blanca"}
                </p>
                <p>Calle Abel 19</p>
                <p>30720 San Javier</p>
                <p>{isEn ? "Spain" : "Hiszpania"}</p>
              </div>
              <div>
                <p className="font-bold text-white">
                  {isEn ? "Costa del Sol partner office" : "Biuro partnerskie Costa del Sol"}
                </p>
                <p>Costa Delux</p>
                <p>Avenida España 244</p>
                <p>29680 Estepona, Málaga</p>
                <p>{isEn ? "Spain" : "Hiszpania"}</p>
              </div>
              <div>
                <p className="font-bold text-white">
                  {isEn ? "Company registered office" : "Siedziba firmy"}
                </p>
                <p><strong>Onesta Group</strong> sp. z o.o.</p>
                <p>53-148 Wrocław, ul. Wolbromska 18/1b</p>
                <p>NIP: 899 292 23 78</p>
              </div>
              <div data-contact-direct>
                <p>
                  <a href="mailto:biuro@onesta.com.pl">
                    biuro@onesta.com.pl
                  </a>
                </p>
                <p>
                  <a href="tel:+48576652525">+48 576 65 25 25</a>
                </p>
              </div>
            </div>
          </div>
        </aside>

        <form className="bg-white p-6 md:p-8 lg:p-10" onSubmit={handleSubmit}>
          <div data-contact-form-heading className="mb-8">
            <p data-contact-eyebrow className="text-sm font-bold uppercase tracking-[0.22em] text-[#b8954c]">
              {isEn ? "Contact form" : "Formularz kontaktowy"}
            </p>
            <h3 data-contact-heading="form" className="mt-2 text-2xl font-bold text-[#182334] md:text-3xl">
              {isEn
                ? "Tell us what you are looking for. We will reply with specific guidance."
                : "Napisz, czego szukasz. Oddzwonimy z konkretną odpowiedzią."}
            </h3>
          </div>

          <div data-contact-fields className="grid gap-4 md:grid-cols-2">
            {/* Pułapka na boty: pole niewidoczne dla ludzi. */}
            <input
              aria-hidden="true"
              autoComplete="off"
              name="website"
              style={{ position: "absolute", left: "-10000px", width: 1, height: 1, opacity: 0 }}
              tabIndex={-1}
              type="text"
            />
            <input
              className={inputClass}
              type="text"
              placeholder={isEn ? "Full name" : "Imię i nazwisko"}
              aria-label={isEn ? "Full name" : "Imię i nazwisko"}
              autoComplete="name"
              required
              name="name"
              onChange={(e) => {
                const value = e.target.value;
                setDataForm((current) => ({ ...current, Name: value }));
              }}
            />

            <input
              className={inputClass}
              type="tel"
              placeholder={isEn ? "Phone number" : "Numer telefonu"}
              aria-label={isEn ? "Phone number" : "Numer telefonu"}
              autoComplete="tel"
              required
              name="phone"
              onChange={(e) => {
                const value = e.target.value;
                setDataForm((current) => ({ ...current, Phone: value }));
              }}
            />

            <input
              className={`${inputClass} md:col-span-2`}
              type="email"
              placeholder={isEn ? "Email address" : "Adres email"}
              aria-label={isEn ? "Email address" : "Adres email"}
              autoComplete="email"
              required
              name="email"
              onChange={(e) => {
                const value = e.target.value;
                setDataForm((current) => ({ ...current, Email: value }));
              }}
            />

            <textarea
              className="min-h-[170px] w-full rounded-md border border-[#d8c8ad] bg-[#fbf8f2] px-4 py-3 text-[#182334] outline-none transition placeholder:text-[#8a94a3] focus:border-[#b8954c] md:col-span-2"
              placeholder={
                isEn
                  ? "Describe your budget, country, timing and purchase goal"
                  : "Opisz budżet, kraj, termin i cel zakupu"
              }
              aria-label={isEn ? "Your purchase plans" : "Twoje plany zakupu"}
              name="message"
              onChange={(e) => {
                const value = e.target.value;
                setDataForm((current) => ({ ...current, Message: value }));
              }}
            />
          </div>

          <div data-contact-consents className="mt-6 space-y-3 text-sm leading-6 text-[#475569]">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                required
                checked={consents.privacy}
                className="mt-1 h-5 w-5 shrink-0 accent-[#b8954c]"
                onChange={(e) =>
                  setConsents({ ...consents, privacy: e.target.checked })
                }
              />
              <span>
                {isEn ? "I accept the " : "Akceptuję "}
                <Link href="/polityka-prywatnosci" className="underline">
                  {isEn ? "privacy policy" : "politykę prywatności"}
                </Link>
                .
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={consents.marketing}
                className="mt-1 h-5 w-5 shrink-0 accent-[#b8954c]"
                onChange={(e) =>
                  setConsents({ ...consents, marketing: e.target.checked })
                }
              />
              <span>
                {isEn
                  ? <>I consent to the processing of my personal data by <strong>Onesta Group</strong> Sp. z o.o. for marketing purposes, including contact by phone and email to present property offers.</>
                  : <>Wyrażam zgodę na przetwarzanie moich danych osobowych przez <strong>Onesta Group</strong> Sp. z o.o. w celach marketingowych, w tym na kontakt telefoniczny oraz mailowy w celu przedstawienia ofert nieruchomości.</>}
              </span>
            </label>
          </div>

          <button
            ref={submitButton}
            type="submit"
            className="mt-7 h-12 w-full rounded-md bg-[#182334] px-7 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-[#b8954c] md:w-auto"
          >
            {isEn ? "Send message" : "Wyślij wiadomość"}
          </button>
        </form>
      </div>
    </div>
  );
}
