// Static stand-ins for next/link, next/image and next/navigation in server-render tests (no app router in node).
import type { ComponentProps } from "react";
export function usePathname() { return "/operations"; }
export function useSearchParams() { return new URLSearchParams(); }
export function useRouter() { return { push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }; }
export function redirect(url: string): never { throw new Error(`redirect:${url}`); }
export default function NextStatic(props: ComponentProps<"a"> & ComponentProps<"img"> & { unoptimized?: boolean; prefetch?: boolean }) {
  const { unoptimized, prefetch, ...rest } = props;
  void unoptimized; void prefetch;
  // eslint-disable-next-line @next/next/no-img-element
  if (props.src) return <img {...rest} alt={props.alt ?? ""} />;
  return <a {...rest} />;
}
