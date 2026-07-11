"use client";

import Link from "next/link";
import { ArrowRight, PageHero, SiteFooter, SiteHeader } from "../site-components";

export default function CareersPage(){return <><SiteHeader/><main><PageHero eyebrow="Careers" title="Move Southern Africa with us." body="We value safety-minded, accountable people who understand that every handover matters." action={false}/><section className="empty-state shell section-pad"><span>Careers at Dynamic Solvents</span><h2>No public vacancies are listed right now.</h2><p>You can still introduce yourself and tell us about your experience. We’ll keep the conversation focused on future opportunities.</p><Link className="button button-primary" href="/contact">Contact the team <ArrowRight/></Link></section></main><SiteFooter/></>}
