// English-keyed phrase translations, one file per screen group. Missing entries fall back to English.
export type PhraseMap = Record<string, { tw: string; fr: string }>;
const modules = import.meta.glob<{ default: PhraseMap }>("./*.phrases.ts", { eager: true });
export const PHRASES: PhraseMap = Object.assign({}, ...Object.values(modules).map((m) => m.default));
