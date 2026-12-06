import { cookies } from "next/headers";
import { validSecret,sha256 } from "./driver-input";
export const PARTNER_OFFER_COOKIE="ds_partner_offer";
export async function partnerOfferHash() {
 const token=(await cookies()).get(PARTNER_OFFER_COOKIE)?.value;
 return validSecret(token)?sha256(token):null;
}
