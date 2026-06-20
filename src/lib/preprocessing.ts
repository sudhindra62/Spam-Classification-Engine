const STOPWORDS = new Set(['i','me','my','myself','we','our','ours','ourselves','you','your','yours','yourself','yourselves','he','him','his','himself','she','her','hers','herself','it','its','itself','they','them','their','theirs','themselves','what','which','who','whom','this','that','these','those','am','is','are','was','were','be','been','being','have','has','had','having','do','does','did','doing','a','an','the','and','but','if','or','because','as','until','while','of','at','by','for','with','about','against','between','into','through','during','before','after','above','below','to','from','up','down','in','out','on','off','over','under','again','further','then','once','here','there','when','where','why','how','all','any','both','each','few','more','most','other','some','such','no','nor','not','only','own','same','so','than','too','very','s','t','can','will','just','don','should','now']);

export interface PreprocessingOptions {
  removeStopwords: boolean;
  useNgrams: 1 | 2; // 1 for unigrams, 2 for unigrams + bigrams
}

export const defaultOptions: PreprocessingOptions = { removeStopwords: true, useNgrams: 1 };

export function tokenize(text: string, options: PreprocessingOptions = defaultOptions): string[] {
  const words = text.toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(word => word.length > 0);

  const filtered = options.removeStopwords 
    ? words.filter(w => !STOPWORDS.has(w)) 
    : words;

  const tokens = [...filtered];

  if (options.useNgrams >= 2) {
    for (let i = 0; i < filtered.length - 1; i++) {
      tokens.push(`${filtered[i]} ${filtered[i+1]}`);
    }
  }

  return tokens;
}

export const LEETSPEAK_MAP: Record<string, string> = {
  'm0ney': 'money',
  'cl1ck': 'click',
  'ur': 'your',
  'u': 'you',
  'csh': 'cash',
  'txt': 'text',
  'tkts': 'tickets',
  'wkly': 'weekly',
  'comp': 'competition',
  'msg': 'message',
  'pr1ze': 'prize',
  'priz': 'prize',
  'c4sh': 'cash',
  'w1n': 'win',
  'fr33': 'free',
  'r': 'are',
  'thx': 'thanks',
  'pls': 'please',
  'plz': 'please',
  'l0an': 'loan',
  't0day': 'today',
  't0m0rr0w': 'tomorrow',
  'n0w': 'now',
  'n0thing': 'nothing'
};

export function suggestFixes(text: string): { correctedText: string, fixes: { original: string, corrected: string }[] } {
  const fixes: { original: string, corrected: string }[] = [];
  
  // Split by words but preserve surrounding whitespace/punctuation for reconstruction
  const words = text.split(/([\W_]+)/);
  
  const correctedWords = words.map(word => {
    if (!word.match(/[a-zA-Z0-9]/)) return word; // skip purely non-word tokens
    const lowerWord = word.toLowerCase();
    
    if (LEETSPEAK_MAP[lowerWord]) {
      const fixed = LEETSPEAK_MAP[lowerWord];
      fixes.push({ original: word, corrected: fixed });
      // Try to preserve original case if it was fully uppercase, otherwise use lowercase
      if (word === word.toUpperCase() && word.match(/[A-Z]/)) {
        return fixed.toUpperCase();
      }
      return fixed;
    }
    return word;
  });

  return {
    correctedText: correctedWords.join(''),
    fixes
  };
}

