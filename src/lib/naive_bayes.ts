import { tokenize, PreprocessingOptions, defaultOptions } from './preprocessing';
import { MessageLabel, Message } from './dataset';

export interface EvaluationMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
  };
  misclassified: { text: string; predicted: MessageLabel; actual: MessageLabel }[];
}

export interface PredictionResult {
  class: MessageLabel;
  confidence: number;
  spamProb: number;
  hamProb: number;
  tokens: string[];
  tokenWeights?: { token: string; weight: number }[];
}

export class NaiveBayesClassifier {
  private classCounts: Record<MessageLabel, number> = { spam: 0, ham: 0 };
  private wordCounts: Record<MessageLabel, Record<string, number>> = { spam: {}, ham: {} };
  private totalWords: Record<MessageLabel, number> = { spam: 0, ham: 0 };
  private vocab: Set<string> = new Set();
  private totalMessages: number = 0;
  private trainingData: Message[] = [];

  private alpha: number = 1.0;
  private threshold: number = 0.5;
  private prepOptions: PreprocessingOptions = { ...defaultOptions };

  setThreshold(threshold: number) {
    this.threshold = threshold;
  }

  getThreshold(): number {
    return this.threshold;
  }

  setAlpha(alpha: number) {
    this.alpha = alpha;
  }

  getAlpha(): number {
    return this.alpha;
  }

  setPreprocessingOptions(opts: PreprocessingOptions) {
    this.prepOptions = opts;
  }

  getPreprocessingOptions(): PreprocessingOptions {
    return this.prepOptions;
  }

  getTopTokens(limit: number = 10, type: 'spam' | 'ham' = 'spam'): { token: string; weight: number }[] {
    const weights: { token: string; weight: number }[] = [];
    const vocabSize = this.vocab.size;

    for (const token of Array.from(this.vocab)) {
      const numSpam = (this.wordCounts.spam[token] || 0) + this.alpha;
      const denomSpam = this.totalWords.spam + (this.alpha * vocabSize);
      const probSpam = numSpam / denomSpam;

      const numHam = (this.wordCounts.ham[token] || 0) + this.alpha;
      const denomHam = this.totalWords.ham + (this.alpha * vocabSize);
      const probHam = numHam / denomHam;

      // Log ratio: positive means more likely for the target class
      const weight = type === 'spam'
        ? Math.log(probSpam / probHam)
        : Math.log(probHam / probSpam);
        
      if (weight > 0) {
        weights.push({ token, weight });
      }
    }

    return weights.sort((a, b) => b.weight - a.weight).slice(0, limit);
  }

  getFeatureCorrelation(limit: number = 8) {
    const topTokens = this.getTopTokens(limit, 'spam').map(t => t.token);
    const correlations: { x: string; y: string; value: number }[] = [];
    
    for (let i = 0; i < topTokens.length; i++) {
        for (let j = 0; j < topTokens.length; j++) {
            correlations.push({ x: topTokens[i], y: topTokens[j], value: 0 });
        }
    }

    const spamMessages = this.trainingData.filter(d => d.label === 'spam');
    for (const msg of spamMessages) {
        const tokensSet = new Set(tokenize(msg.text, this.prepOptions));
        for (let i = 0; i < topTokens.length; i++) {
            if (tokensSet.has(topTokens[i])) {
                for (let j = 0; j < topTokens.length; j++) {
                    if (tokensSet.has(topTokens[j])) {
                        const idx = i * topTokens.length + j;
                        correlations[idx].value++;
                    }
                }
            }
        }
    }
    
    return { tokens: topTokens, correlations };
  }

  getLiveInsights(text: string) {
    const tokens = tokenize(text, this.prepOptions);
    const uniqueTokens = Array.from(new Set(tokens)).slice(0, 15);
    const vocabSize = this.vocab.size || 1;

    const tokenWeights = uniqueTokens.map(token => {
      const numSpam = (this.wordCounts.spam[token] || 0) + this.alpha;
      const denomSpam = this.totalWords.spam + (this.alpha * vocabSize);
      const pSpam = numSpam / denomSpam;

      const numHam = (this.wordCounts.ham[token] || 0) + this.alpha;
      const denomHam = this.totalWords.ham + (this.alpha * vocabSize);
      const pHam = numHam / Math.max(denomHam, 1);

      return { token, weight: Math.log(pSpam / pHam) };
    }).sort((a, b) => b.weight - a.weight);

    const topCorrelationTokens = tokenWeights.slice(0, 8).map(tw => tw.token);

    const correlations: { x: string; y: string; value: number }[] = [];
    for (let i = 0; i < topCorrelationTokens.length; i++) {
        for (let j = 0; j < topCorrelationTokens.length; j++) {
            correlations.push({ x: topCorrelationTokens[i], y: topCorrelationTokens[j], value: 0 });
        }
    }

    const spamMessages = this.trainingData.filter(d => d.label === 'spam');
    for (const msg of spamMessages) {
        const tokensSet = new Set(tokenize(msg.text, this.prepOptions));
        for (let i = 0; i < topCorrelationTokens.length; i++) {
            if (tokensSet.has(topCorrelationTokens[i])) {
                for (let j = 0; j < topCorrelationTokens.length; j++) {
                    if (tokensSet.has(topCorrelationTokens[j])) {
                        const idx = i * topCorrelationTokens.length + j;
                        correlations[idx].value++;
                    }
                }
            }
        }
    }

    return {
       topSpamTokens: tokenWeights.filter(t => t.weight > 0),
       topHamTokens: tokenWeights.filter(t => t.weight < 0).map(t => ({ token: t.token, weight: Math.abs(t.weight) })).sort((a,b) => b.weight - a.weight),
       featureCorrelation: { tokens: topCorrelationTokens, correlations }
    };
  }

  train(data: Message[]) {
    // Reset state
    this.classCounts = { spam: 0, ham: 0 };
    this.wordCounts = { spam: {}, ham: {} };
    this.totalWords = { spam: 0, ham: 0 };
    this.vocab = new Set();
    this.totalMessages = data.length;
    this.trainingData = data;

    for (const item of data) {
      this.classCounts[item.label]++;
      const tokens = tokenize(item.text, this.prepOptions);
      for (const token of tokens) {
        this.vocab.add(token);
        this.wordCounts[item.label][token] = (this.wordCounts[item.label][token] || 0) + 1;
        this.totalWords[item.label]++;
      }
    }
  }

  predict(text: string): PredictionResult {
    const tokens = tokenize(text, this.prepOptions);
    
    // Log probabilities
    let logSpam = Math.log(this.classCounts.spam / this.totalMessages || 0.5);
    let logHam = Math.log(this.classCounts.ham / this.totalMessages || 0.5);
    
    const vocabSize = this.vocab.size;

    for (const token of tokens) {
      // Laplace smoothing
      const numSpam = (this.wordCounts.spam[token] || 0) + this.alpha;
      const denomSpam = this.totalWords.spam + (this.alpha * vocabSize);
      logSpam += Math.log(numSpam / denomSpam);

      const numHam = (this.wordCounts.ham[token] || 0) + this.alpha;
      const denomHam = this.totalWords.ham + (this.alpha * vocabSize);
      logHam += Math.log(numHam / denomHam);
    }

    // Convert log probs to actual probabilities using exponentiation trick to prevent underflow
    const maxLog = Math.max(logSpam, logHam);
    const expSpam = Math.exp(logSpam - maxLog);
    const expHam = Math.exp(logHam - maxLog);
    
    const probSpam = expSpam / (expSpam + expHam);
    const probHam = expHam / (expSpam + expHam);

    const predictedClass = probSpam >= this.threshold ? 'spam' : 'ham';
    const confidence = predictedClass === 'spam' ? probSpam : probHam;

    const tokenWeights = tokens.map(token => {
      const numSpam = (this.wordCounts.spam[token] || 0) + this.alpha;
      const denomSpam = this.totalWords.spam + (this.alpha * vocabSize);
      const pSpam = numSpam / denomSpam;

      const numHam = (this.wordCounts.ham[token] || 0) + this.alpha;
      const denomHam = this.totalWords.ham + (this.alpha * vocabSize);
      const pHam = numHam / denomHam;

      return { token, weight: Math.log(pSpam / pHam) };
    });

    return {
      class: predictedClass,
      confidence,
      spamProb: probSpam,
      hamProb: probHam,
      tokens,
      tokenWeights
    };
  }

  evaluate(testData: Message[]): EvaluationMetrics {
    let tp = 0; // True Spam -> Pred Spam, Actual Spam
    let fp = 0; // False Spam -> Pred Spam, Actual Ham
    let tn = 0; // True Ham -> Pred Ham, Actual Ham
    let fn = 0; // False Ham -> Pred Ham, Actual Spam
    
    const misclassified: { text: string; predicted: MessageLabel; actual: MessageLabel }[] = [];

    for (const item of testData) {
      const pred = this.predict(item.text).class;
      if (pred === 'spam' && item.label === 'spam') tp++;
      else if (pred === 'spam' && item.label === 'ham') { fp++; misclassified.push({ text: item.text, predicted: pred, actual: item.label }); }
      else if (pred === 'ham' && item.label === 'ham') tn++;
      else if (pred === 'ham' && item.label === 'spam') { fn++; misclassified.push({ text: item.text, predicted: pred, actual: item.label }); }
    }

    const accuracy = testData.length > 0 ? (tp + tn) / testData.length : 0;
    const precision = (tp + fp) > 0 ? tp / (tp + fp) : 0;
    const recall = (tp + fn) > 0 ? tp / (tp + fn) : 0;
    const f1 = (precision + recall) > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

    return {
      accuracy,
      precision,
      recall,
      f1,
      confusionMatrix: { tp, fp, tn, fn },
      misclassified
    };
  }
}
