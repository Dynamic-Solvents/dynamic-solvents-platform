export const ENQUIRY_NOTIFICATION_RECIPIENT = "info@dynamicsolvents.co.za";

export type EnquiryNotification = Readonly<{
  to: typeof ENQUIRY_NOTIFICATION_RECIPIENT;
  template: "new-public-enquiry";
  enquiryId: string;
}>;

// Delivery is deliberately decoupled from the request. A trusted worker claims the
// durable database outbox and supplies SMTP/provider credentials at runtime.
export function createEnquiryNotification(enquiryId: string): EnquiryNotification {
  return { to: ENQUIRY_NOTIFICATION_RECIPIENT, template: "new-public-enquiry", enquiryId };
}
