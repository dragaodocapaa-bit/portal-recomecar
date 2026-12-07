// Fotos da página "Nossa História": ficam em app_settings (chave history_photos) como { "1": [urls], "2": [...] } — uma lista por capítulo.
export const HISTORY_MAX_PHOTOS = 4;
export const HISTORY_CHAPTERS = [
  { n: 1, title: "Uma conversa simples" }, { n: 2, title: "O nome" }, { n: 3, title: "9 de dezembro de 2024" }, { n: 4, title: "Começamos pequenos" },
  { n: 5, title: "A igreja é gente" }, { n: 6, title: "Seguimos caminhando" }, { n: 7, title: "Nossa essência" },
] as const;
export function parseHistory(v?: string | null): Record<string, string[]> {
  try { const o = JSON.parse(v ?? "{}"); const out: Record<string, string[]> = {};
    for (const k of Object.keys(o ?? {})) if (Array.isArray(o[k])) out[k] = o[k].filter((u: unknown) => typeof u === "string").slice(0, HISTORY_MAX_PHOTOS);
    return out; } catch { return {}; }
}

// Fotos que já vêm no site (public/historia). Aparecem no capítulo enquanto o admin não enviar fotos próprias para ele.
export const HISTORY_DEFAULTS: Record<string, string[]> = {
  "2": ["/historia/nome.jpg"],                       // o nome "Recomeçar" no telão
  "3": ["/historia/fachada.jpg", "/historia/salao.jpg"], // o espaço no Frimisa: por fora e por dentro, antes de tudo
  "4": ["/historia/familia.jpg"],                    // "começamos com uma família"
};
export const withDefaults = (uploaded: Record<string, string[]>) => { const out: Record<string, string[]> = {}; for (const c of HISTORY_CHAPTERS) { const k = String(c.n); const u = uploaded[k] ?? []; out[k] = u.length ? u : (HISTORY_DEFAULTS[k] ?? []); } return out; };
