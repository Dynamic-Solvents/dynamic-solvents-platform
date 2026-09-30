export function enquiryEmailIdempotencyKey(enquiryId) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(enquiryId)) throw new Error("Invalid enquiry reference.");
  return `enquiry-${enquiryId}`;
}

export function buildEnquiryEmail(item, portalUrl) {
  const url = new URL("/operations/enquiries", portalUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("Portal URL must use HTTPS.");
  enquiryEmailIdempotencyKey(item.enquiry_id);
  const kind = item.kind === "quote" ? "quote request" : "contact enquiry";
  return {
    to: [item.recipient],
    subject: `New Dynamic Solvents ${kind}`,
    text: `A new ${kind} is ready for staff review. Reference: ${item.enquiry_id}\nOpen the protected enquiry inbox: ${url.href}\nDo not reply to this automated notice.`,
  };
}
