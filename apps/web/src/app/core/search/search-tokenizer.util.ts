/**
 * Pure, dependency-free normalization & technical tokenization for Trazena's local search engine.
 * Preserves full technical identifiers AND emits split subtokens for camelCase, PascalCase,
 * snake_case, kebab-case, file names, HTTP status codes, and API paths.
 */

export function normalizeSearchTerm(term: string): string {
  return term
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function technicalTokenize(text: string): string[] {
  if (!text) return [];
  const rawTokens = text.split(/[\s,;:()[\]{}"'<>|`*#!?+=~]+/).filter(Boolean);
  const out: string[] = [];

  for (const raw of rawTokens) {
    // 1. Preserve full cleaned technical token (e.g. "/api/health", "environment.ts", "snake_case", "426")
    const full = normalizeSearchTerm(raw).replace(/^[^a-z0-9/_.-]+|[^a-z0-9/_.-]+$/g, '');
    if (full.length >= 2) {
      out.push(full);
    }

    // 2. Split camelCase / PascalCase / snake_case / kebab-case / dot & slash segments
    const parts = raw
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .split(/[\s_\-./:\\]+/);

    for (const part of parts) {
      const norm = normalizeSearchTerm(part).replace(/[^a-z0-9]/g, '');
      if (norm.length >= 2 && norm !== full) {
        out.push(norm);
      }
    }
  }

  return out;
}

export function processSearchTerm(term: string): string | null {
  const clean = normalizeSearchTerm(term).replace(/^[^a-z0-9/_.-]+|[^a-z0-9/_.-]+$/g, '');
  return clean.length >= 2 ? clean : null;
}
