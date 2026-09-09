import NextImage from "next/image";
import type { ComponentProps } from "react";

/** Direct local asset delivery until the hosting image pipeline is configured. */
export default function SiteImage(props: ComponentProps<typeof NextImage>) {
  return <NextImage {...props} unoptimized />;
}
