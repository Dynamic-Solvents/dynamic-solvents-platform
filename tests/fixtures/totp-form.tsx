import { createRoot } from "react-dom/client";
import { CodeVerificationForm } from "../../app/account-security/CodeVerificationForm";
import type { SecurityActionState } from "../../app/account-security/actions";

const attempts: { factorId: FormDataEntryValue | null; code: FormDataEntryValue | null }[] = [];
Object.assign(window, { otpAttempts: attempts });
createRoot(document.getElementById("root")!).render(<CodeVerificationForm id="test" factors={[{ id: "first", name: "Phone" }, { id: "second", name: "Backup" }]}
  action={async (_: SecurityActionState, data: FormData) => {
    attempts.push({ factorId: data.get("factorId"), code: data.get("code") });
    await new Promise(resolve => setTimeout(resolve, 60));
    return attempts.length === 1 ? { message: "That code was not accepted. Try again." } : { success: true, message: "Confirmed." };
  }} onVerified={() => document.body.setAttribute("data-verified", "true")} />);
