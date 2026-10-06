import type { CSSProperties } from "react";
import { publicAssets } from "./asset-map.generated";

type AssetKey = keyof typeof publicAssets;
type Props = {
  asset: string;
  ownerRoute: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  alt?: string;
};

export function PublicPhoto({ asset, ownerRoute, className = "", sizes, priority = false, alt }: Props) {
  const record = publicAssets[asset as AssetKey];
  if (!record) throw new Error("Unknown approved public-site asset: " + asset);
  if (record.ownerRoute !== ownerRoute) throw new Error("Asset " + asset + " belongs to " + record.ownerRoute + ", not " + ownerRoute);
  const defaultSizes = sizes ?? (className.includes("hero") ? "100vw" : "(min-width:1440px) 640px, (min-width:900px) 50vw, calc(100vw - 40px)");
  const avifSet = record.variants.map((item) => item.avif + " " + item.width + "w").join(", ");
  const webpSet = record.variants.map((item) => item.webp + " " + item.width + "w").join(", ");
  const fallback = record.variants.at(-1)!;
  const selectedAlt = alt ?? record.alt;
  const mobile = publicAssets["home-road-hero-mobile" as AssetKey];

  return (
    <div className={"ps-photo " + className} data-photo={asset}>
      <picture>
        {asset === "home-road-hero" && mobile && (
          <>
            <source media="(max-width:599px)" type="image/avif" srcSet={mobile.variants.map((item) => item.avif + " " + item.width + "w").join(", ")} sizes="100vw" />
            <source media="(max-width:599px)" type="image/webp" srcSet={mobile.variants.map((item) => item.webp + " " + item.width + "w").join(", ")} sizes="100vw" />
          </>
        )}
        <source type="image/avif" srcSet={avifSet} sizes={defaultSizes} />
        <source type="image/webp" srcSet={webpSet} sizes={defaultSizes} />
        <img src={fallback.webp} srcSet={webpSet} sizes={defaultSizes} width={record.width} height={record.height} alt={selectedAlt} style={{ "--ps-photo-position": record.position } as CSSProperties}
          loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" />
      </picture>
    </div>
  );
}
