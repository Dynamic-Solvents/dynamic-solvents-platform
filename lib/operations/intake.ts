import type { SourceDocumentFingerprint } from "./types";
import { freeze, requireNonEmpty } from "./validation";

export type DuplicateSourceResult =
  | Readonly<{ duplicate: false }>
  | Readonly<{
      duplicate: true;
      matchedDocumentId: string;
      matchedBy: "external_id" | "content_hash";
    }>;

export function detectDuplicateSource(
  existing: readonly SourceDocumentFingerprint[],
  candidate: Omit<SourceDocumentFingerprint, "id">,
): DuplicateSourceResult {
  requireNonEmpty(candidate.provider, "candidate.provider");
  requireNonEmpty(candidate.contentHash, "candidate.contentHash");

  const externalMatch = candidate.externalId
    ? existing.find((item) =>
        item.provider === candidate.provider && item.externalId === candidate.externalId)
    : undefined;
  if (externalMatch?.id) {
    return freeze({
      duplicate: true,
      matchedDocumentId: externalMatch.id,
      matchedBy: "external_id" as const,
    });
  }

  const hashMatch = existing.find((item) => item.contentHash === candidate.contentHash);
  if (hashMatch?.id) {
    return freeze({
      duplicate: true,
      matchedDocumentId: hashMatch.id,
      matchedBy: "content_hash" as const,
    });
  }

  return freeze({ duplicate: false });
}
