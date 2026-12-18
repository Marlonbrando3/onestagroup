import React from "react";
import Header from "../../components/Header";
import BlogIndex from "../../components/blog/BlogIndex";
import SeoHead from "@/components/SeoHead";
import { siteConfig } from "@/lib/siteConfig";
import { HomeWorkSans as WorkSans } from "../../fonts/homeFonts";

export default function Blog({ posts }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Baza wiedzy Onesta Group",
    description:
      "Poradniki o zakupie nieruchomości w Hiszpanii, Chorwacji, Portugalii i innych kierunkach inwestycyjnych.",
    url: `${siteConfig.url}/blog`,
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      url: siteConfig.url,
      logo: `${siteConfig.url}/logotype_full.png`,
    },
  };

  return (
    <div className={`${WorkSans.className} bg-white text-[#182334]`}>
      <SeoHead
        title="Baza wiedzy - nieruchomości za granicą | Onesta Group"
        description="Praktyczne artykuły o zakupie nieruchomości w Hiszpanii, Chorwacji, Portugalii i innych krajach. Proces zakupu, regiony, koszty i inwestowanie."
        canonical="/blog"
        image="/bg_blog_main.png"
        keywords={[
          "nieruchomości Hiszpania",
          "apartamenty Hiszpania",
          "nieruchomości Chorwacja",
          "nieruchomości Portugalia",
        ]}
        jsonLd={jsonLd}
      />
      <Header />

      <main className="pt-[74px] xl:pt-[82px]">
        <BlogIndex posts={posts} />
      </main>
    </div>
  );
}

export async function getStaticProps() {
  const { getAllBlogPosts } = await import("@/lib/blog");

  return {
    props: {
      posts: getAllBlogPosts(),
    },
  };
}
