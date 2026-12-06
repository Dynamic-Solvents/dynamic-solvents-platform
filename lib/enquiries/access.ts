export function canReadEnquiryInbox(role: string | null | undefined): boolean {
  return role === "administrator" || role === "director" || role === "coordinator";
}
