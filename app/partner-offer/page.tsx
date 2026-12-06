import type { Metadata } from "next";
import { PartnerOffer } from "./PartnerOffer";
export const metadata:Metadata={title:"Transport appointment offer",robots:{index:false,follow:false},referrer:"no-referrer"};
export const dynamic="force-dynamic";
export default function PartnerOfferPage(){return <PartnerOffer/>;}
