import NextImage from "next/image";
import type { ComponentProps } from "react";

/** Direct local asset delivery until the hosting image pipeline is configured. */
export default function SiteImage(props: ComponentProps<typeof NextImage>) {
  return <NextImage {...props} unoptimized />;
}

export type PictureAsset = {
  path: string;
  width: number;
  height: number;
  alt: string;
};

/** Art-directed, directly served local images; AVIF first for each crop. */
export function Picture({ asset, mobile, hero = false }: {
  asset: PictureAsset; mobile?: PictureAsset; hero?: boolean;
}) {
  return <picture className="td-picture">
    {mobile && <>
      <source media="(max-width: 600px)" srcSet={`${mobile.path}.avif`} width={mobile.width} height={mobile.height} type="image/avif" />
      <source media="(max-width: 600px)" srcSet={`${mobile.path}.webp`} width={mobile.width} height={mobile.height} type="image/webp" />
    </>}
    <source srcSet={`${asset.path}.avif`} width={asset.width} height={asset.height} type="image/avif" />
    {/* Preserve the direct static asset URL on both Cloudflare and Sites. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`${asset.path}.webp`} alt={asset.alt} width={asset.width} height={asset.height} decoding="async"
      loading={hero ? "eager" : "lazy"} fetchPriority={hero ? "high" : undefined} />
  </picture>;
}
