import accessPhrases from "./access.phrases";
import consultPhrases from "./consult.phrases";
import errorsPhrases from "./errors.phrases";
import patientsPhrases from "./patients.phrases";
import safetyPhrases from "./safety.phrases";

// English-keyed phrase translations, one file per screen group. Missing entries fall back to English.
export type PhraseMap = Record<string, { tw: string; fr: string }>;

export const PHRASES: PhraseMap = {
  ...accessPhrases,
  ...consultPhrases,
  ...errorsPhrases,
  ...patientsPhrases,
  ...safetyPhrases,
};
