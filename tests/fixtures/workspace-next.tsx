import { useSyncExternalStore, type ComponentProps } from "react";
export function usePathname() { return "/operations"; }
export function useSearchParams() {
  const search = useSyncExternalStore(callback => { window.addEventListener("popstate", callback); return () => window.removeEventListener("popstate", callback); }, () => window.location.search);
  return new URLSearchParams(search);
}
export function useRouter() { return { push: (url: string) => Object.assign(window, { fixtureNavigation: url }), replace: (url: string) => { Object.assign(window, { fixtureNavigation: url }); history.replaceState(null, "", url); window.dispatchEvent(new PopStateEvent("popstate")); }, refresh() {} }; }
export default function NextFixture(props: ComponentProps<"a"> & ComponentProps<"img"> & { unoptimized?: boolean }) {
  const { unoptimized, ...safeProps } = props;
  void unoptimized;
  if (props.src) {
    // A plain image intentionally replaces the framework image module inside this isolated browser fixture.
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...safeProps} alt={props.alt ?? ""} />;
  }
  return <a {...safeProps} onClick={event => { event.preventDefault(); props.onClick?.(event); }} />;
}
