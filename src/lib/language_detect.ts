export const languageProfiles: Record<string, Set<string>> = {
  English: new Set(['the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'i', 'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from']),
  Spanish: new Set(['el', 'la', 'de', 'que', 'y', 'en', 'un', 'una', 'ser', 'se', 'no', 'haber', 'por', 'con', 'su', 'para', 'como', 'estar', 'tener', 'le', 'lo', 'todo', 'pero', 'más', 'hacer']),
  French: new Set(['le', 'la', 'de', 'et', 'un', 'une', 'être', 'je', 'il', 'avoir', 'ne', 'pas', 'pour', 'que', 'qui', 'dans', 'en', 'du', 'elle', 'au', 'ce', 'des', 'plus', 'avec', 'tout']),
  German: new Set(['der', 'die', 'das', 'und', 'sein', 'in', 'ein', 'zu', 'haben', 'ich', 'werden', 'sie', 'von', 'nicht', 'mit', 'es', 'sich', 'auch', 'auf', 'für', 'an', 'er', 'so', 'dass', 'können'])
};

export function detectLanguage(text: string): string {
  const words = text.toLowerCase().match(/\b\w+\b/g) || [];
  if (words.length === 0) return 'Unknown';

  const scores: Record<string, number> = { English: 0, Spanish: 0, French: 0, German: 0 };
  
  for (const word of words) {
    for (const [lang, profile] of Object.entries(languageProfiles)) {
      if (profile.has(word)) {
        scores[lang]++;
      }
    }
  }

  let maxScore = 0;
  let bestLang = 'Unknown';

  for (const [lang, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      bestLang = lang;
    }
  }
  
  return maxScore > 0 ? bestLang : 'Unknown';
}
