import { PORTAL_SIGN_IN_ROLES } from "../domain/roles";

export function canReadEnquiryInbox(role: string | null | undefined): boolean {
  return PORTAL_SIGN_IN_ROLES.some(candidate => candidate === role);
}
