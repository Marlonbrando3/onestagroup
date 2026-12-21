import Image from "next/image";
import Link from "next/link";
import { isOptimizedPropertyImage } from "@/lib/propertyImages";
import styles from "./CostaExamples.module.css";

export default function CostaExamples({ section }) {
  if (!section?.cards?.length) return null;
  return (
    <section className={styles.examples} aria-label={section.name}>
      <div className={styles.heading}>
        {section.name} <small>Przykłady z rynku pierwotnego</small>
      </div>
      <div className={styles.row}>
        {section.cards.map(({ href, image, price, beds, area, label }) => (
          <Link key={href} href={href} prefetch={false} target="_blank" rel="noopener">
            <div className={styles.photo}>
              <Image src={image} alt="" fill sizes="(max-width: 700px) 76vw, 270px"
                unoptimized={!isOptimizedPropertyImage(image)} className="object-cover" />
            </div>
            <b>{price.toLocaleString("pl-PL")} €</b>
            <span>{label}</span>
            <small>
              {beds} {beds === 1 ? "sypialnia" : beds <= 4 ? "sypialnie" : "sypialni"} · {area} m²
              <span aria-hidden="true">↗</span>
            </small>
          </Link>
        ))}
      </div>
    </section>
  );
}
