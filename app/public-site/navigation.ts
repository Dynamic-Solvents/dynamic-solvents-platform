import navigation from "./navigation.json";
import { teamIsPublished } from "./team-content";

const available = (entry: { href: string }) => teamIsPublished || entry.href !== "/meet-the-team";
export const publicNavigation = { ...navigation.nav, company: navigation.nav.company.filter(available) };
export const publicFooter = { ...navigation.footer, company: navigation.footer.company.filter(available) };
export const publicFacts = navigation.facts;
export const publicControls = navigation.controls;
export const publicCompany = publicFacts.company;
export type MenuLink = { label: string; href: string; description?: string };
