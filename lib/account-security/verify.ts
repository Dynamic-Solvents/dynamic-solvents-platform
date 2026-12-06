/** Only the authenticated provider can establish AAL2; a successful challenge alone is insufficient. */
type ProviderError = unknown;
type TotpFactor = { id: string; factor_type: string; status: string };
export type TotpProvider = {
  listFactors(): Promise<{ data: { all: TotpFactor[] } | null; error: ProviderError }>;
  challenge(input: { factorId: string }): Promise<{ data: { id: string } | null; error: ProviderError }>;
  verify(input: { factorId: string; challengeId: string; code: string }): Promise<{ error: ProviderError }>;
  getAuthenticatorAssuranceLevel(): Promise<{ data: { currentLevel: string | null } | null; error: ProviderError }>;
};

export async function confirmTotp(provider: TotpProvider, factorId: string, code: string, enrollment: boolean): Promise<{ success?: boolean; message?: string }> {
  try {
    const { data: factors, error: listError } = await provider.listFactors();
    const status = enrollment ? "unverified" : "verified";
    if (listError || !factors?.all.some(factor => factor.id === factorId && factor.factor_type === "totp" && factor.status === status))
      return { message: enrollment ? "This setup has expired. Start again." : "Authenticator unavailable. Please try again." };
    const { data: challenge, error: challengeError } = await provider.challenge({ factorId });
    if (challengeError || !challenge) return { message: "Could not start verification. Please try again." };
    const { error } = await provider.verify({ factorId, challengeId: challenge.id, code });
    if (error) return { message: "That code was not accepted. Try the latest code from your authenticator." };
    const { data: assurance, error: assuranceError } = await provider.getAuthenticatorAssuranceLevel();
    if (assuranceError || assurance?.currentLevel !== "aal2") return { message: "Your secure session could not be confirmed. Please try again." };
    return { success: true, message: enrollment ? "Authenticator enabled." : "Authenticator confirmed." };
  } catch {
    // Network failures and failed cookie persistence must never become successful sign-ins.
    return { message: "Could not confirm your secure session. Please try again." };
  }
}
