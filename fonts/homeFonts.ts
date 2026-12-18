import {
  Allura,
  Bricolage_Grotesque,
  Source_Serif_4,
  Inter,
  Manrope,
  Montserrat,
  Playfair,
  Red_Hat_Display,
  Work_Sans,
} from "next/font/google";

export const HomePlayfairSans = Playfair({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

// Nagłówki strony biura (nowocześniejsze niż Playfair) – test od 12.2026.
export const HomeManropeSans = Manrope({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

export const HomeWorkSans = Work_Sans({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

export const HomeMontserratSans = Montserrat({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

export const HomeRedHatDisplayFont = Red_Hat_Display({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
  preload: false,
});

// CRM (od 15.12.2026): Inter ładowany z next/font – wcześniej tylko wpisany w CSS i zastępowany czcionką systemową.
export const CrmInterSans = Inter({
  subsets: ["latin-ext"],
  weight: "variable",
  display: "swap",
});

// Podpis pod logo („Z wami już od … lat”) – elegancka kaligrafia, jak podpis piórem.
export const HomeHandwritingFont = Allura({
  subsets: ["latin-ext"],
  weight: ["400"],
  display: "swap",
  preload: false,
});

// Blog (od 18.12.2026): nagłówki i interfejs – Bricolage Grotesque (osie szerokości i rozmiaru optycznego),
// opisy artykułów – Source Serif 4 (styl przewodnika, dobrze się czyta w dłuższych akapitach).
export const BlogDisplayFont = Bricolage_Grotesque({
  subsets: ["latin-ext"],
  weight: "variable",
  axes: ["opsz", "wdth"],
  display: "swap",
  preload: false,
});

export const BlogSerifFont = Source_Serif_4({
  subsets: ["latin-ext"],
  weight: "variable",
  axes: ["opsz"],
  display: "swap",
  preload: false,
});
