import Image from "next/image";
import type { ReactNode } from "react";
import { Red_Hat_DisplayFont } from "@/fonts/fonts";
import styles from "@/styles/catalogHero.module.css";

/** H1 katalogu; nazwa miejsca („w Hiszpanii”, „Costa Blanca”) wyróżniona kolorem, treść bez zmian. */
export function CatalogTitle({ text, places }: { text: string; places: (string | undefined)[] }) {
  const place = places.find((item) => item && text.includes(item));
  const at = place ? text.indexOf(place) : -1;
  return (
    <h1 className={styles.title}>
      {place ? (
        <>
          {text.slice(0, at)}
          <em>{place}</em>
          {text.slice(at + place.length)}
        </>
      ) : text}
    </h1>
  );
}

export default function MiniHomeView({ children, wide = false }: { children?: ReactNode; wide?: boolean }) {
  return (
    <section className={`${Red_Hat_DisplayFont.className} ${styles.hero} ${wide ? styles.heroWide : ""}`}>
      <div aria-hidden="true" className={styles.photo}>
        <Image src="/mediterranean-property-banner.webp" alt="" fill priority sizes="(max-width: 1023px) 1100px, 100vw" quality={75} />
      </div>
      <div className={`${styles.inner} ${wide ? styles.wide : ""}`}>{children}</div>
    </section>
  );
}
