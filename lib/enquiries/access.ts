export function canReadEnquiryInbox(role: string | null | undefined): boolean {
  return role === "staff" || role === "portal_admin" || role === "administrator";
}
