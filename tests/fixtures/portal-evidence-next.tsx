// Router stand-ins for the portal evidence fixture: the current location drives active navigation.
import type { ComponentProps } from "react";
export function usePathname() { return window.location.pathname; }
export function useSearchParams() { return new URLSearchParams(window.location.search); }
export function useRouter() { return { push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }; }
export default function NextFixture(props: ComponentProps<"a"> & ComponentProps<"img"> & { unoptimized?: boolean; prefetch?: boolean }) {
  const { unoptimized, prefetch, ...rest } = props;
  void unoptimized; void prefetch;
  // eslint-disable-next-line @next/next/no-img-element
  if (props.src) return <img {...rest} alt={props.alt ?? ""} />;
  return <a {...rest} onClick={event => { event.preventDefault(); props.onClick?.(event); }} />;
}
