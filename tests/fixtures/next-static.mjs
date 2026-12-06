// Static stand-ins for next/link, next/image and next/navigation in server-render tests (no app router in node).
// Plain JavaScript on purpose: the loader short-circuits to this file, so it must not need a TypeScript transform.
import { createElement } from "react";
export function usePathname() { return "/operations"; }
export function useSearchParams() { return new URLSearchParams(); }
export function useRouter() { return { push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }; }
export function redirect(url) { throw new Error(`redirect:${url}`); }
export default function NextStatic(props) {
  const { unoptimized, prefetch, ...rest } = props;
  void unoptimized; void prefetch;
  if (props.src) return createElement("img", { ...rest, alt: props.alt ?? "" });
  return createElement("a", rest);
}
