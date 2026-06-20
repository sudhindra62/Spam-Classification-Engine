import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { NaiveBayesClassifier } from './src/lib/naive_bayes';
import { dataset, Message } from './src/lib/dataset';
import { suggestFixes } from './src/lib/preprocessing';
import { detectLanguage } from './src/lib/language_detect';

let liveData: Message[] = [...dataset];
let classifier = new NaiveBayesClassifier();
let trainingMetrics: any = null;

function calculateMetricsWithCV(data: Message[], folds: number = 5) {
  if (data.length < folds) return { accuracy: 1, precision: 1, recall: 1, f1: 1, confusionMatrix: { tp: 0, tn: 0, fp: 0, fn: 0 }, errors: [] };

  const shuffled = [...data];
  // Deterministic shuffle
  let seed = 1;
  const random = () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };
  shuffled.sort(() => random() - 0.5);

  let tp = 0, tn = 0, fp = 0, fn = 0;
  const errors: any[] = [];

  const outOfFoldPredictions: { label: string, spamProb: number }[] = [];

  for (let i = 0; i < folds; i++) {
    const testSize = Math.floor(shuffled.length / folds);
    const testStart = i * testSize;
    const testEnd = i === folds - 1 ? shuffled.length : (i + 1) * testSize;
    
    const testData = shuffled.slice(testStart, testEnd);
    const trainData = [...shuffled.slice(0, testStart), ...shuffled.slice(testEnd)];

    const foldClassifier = new NaiveBayesClassifier();
    foldClassifier.setAlpha(classifier.getAlpha());
    foldClassifier.setThreshold(classifier.getThreshold());
    foldClassifier.setPreprocessingOptions(classifier.getPreprocessingOptions());
    foldClassifier.train(trainData);

    for (const msg of testData) {
      const pred = foldClassifier.predict(msg.text);
      outOfFoldPredictions.push({ label: msg.label, spamProb: pred.spamProb });
      if (pred.class === 'spam' && msg.label === 'spam') tp++;
      else if (pred.class === 'ham' && msg.label === 'ham') tn++;
      else if (pred.class === 'spam' && msg.label === 'ham') {
        fp++;
        if (errors.length < 5) errors.push({ text: msg.text, trueLabel: msg.label, predictedLabel: pred.class, confidence: pred.confidence });
      }
      else if (pred.class === 'ham' && msg.label === 'spam') {
        fn++;
        if (errors.length < 5) errors.push({ text: msg.text, trueLabel: msg.label, predictedLabel: pred.class, confidence: pred.confidence });
      }
    }
  }

  const accuracy = (tp + tn) / data.length;
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : 2 * (precision * recall) / (precision + recall);

  const rocData = [];
  const tpTotal = outOfFoldPredictions.filter(d => d.label === 'spam').length;
  const tnTotal = outOfFoldPredictions.filter(d => d.label === 'ham').length;

  const thresholds = Array.from({ length: 21 }, (_, i) => i * 0.05).reverse();
  for (const t of thresholds) {
    let currentTp = 0, currentFp = 0;
    for (const p of outOfFoldPredictions) {
      if (p.spamProb >= t) {
        if (p.label === 'spam') currentTp++;
        else currentFp++;
      }
    }
    const currentTpr = tpTotal === 0 ? 0 : currentTp / tpTotal;
    const currentFpr = tnTotal === 0 ? 0 : currentFp / tnTotal;
    rocData.push({ threshold: t, fpr: currentFpr, tpr: currentTpr });
  }

  return {
    accuracy, precision, recall, f1,
    confusionMatrix: { tp, tn, fp, fn },
    errors,
    rocData
  };
}

function trainModel() {
  classifier = new NaiveBayesClassifier();
  classifier.train(liveData);

  trainingMetrics = calculateMetricsWithCV(liveData, 5);
  return { ...trainingMetrics, totalDatasetSize: liveData.length };
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  // Helper route to train the model
  app.get('/api/train', (req, res) => {
    res.json(trainModel());
  });

  app.get('/api/dataset', (req, res) => {
    res.json(liveData);
  });

  app.delete('/api/dataset', (req, res) => {
    liveData = [...dataset]; // Reset to initial
    const newMetrics = trainModel();
    res.json({ success: true, metrics: newMetrics });
  });

  app.delete('/api/dataset/:index', (req, res) => {
    const idx = parseInt(req.params.index, 10);
    if (!isNaN(idx) && idx >= 0 && idx < liveData.length) {
      liveData.splice(idx, 1);
      const newMetrics = trainModel();
      res.json({ success: true, metrics: newMetrics });
    } else {
      res.status(400).json({ error: 'Invalid index' });
    }
  });

  app.get('/api/settings', (req, res) => {
    res.json({ 
      alpha: classifier.getAlpha(),
      prepOptions: classifier.getPreprocessingOptions(),
      threshold: classifier.getThreshold()
    });
  });

  app.post('/api/settings', (req, res) => {
    const { alpha, prepOptions, threshold } = req.body;
    if (typeof alpha === 'number') classifier.setAlpha(alpha);
    if (typeof threshold === 'number') classifier.setThreshold(threshold);
    if (prepOptions) classifier.setPreprocessingOptions(prepOptions);
    const newMetrics = trainModel();
    res.json({ success: true, metrics: newMetrics });
  });

  app.get('/api/insights', (req, res) => {
    const topSpamTokens = classifier.getTopTokens(10, 'spam');
    const topHamTokens = classifier.getTopTokens(10, 'ham');
    const featureCorrelation = classifier.getFeatureCorrelation(8);
    res.json({ topSpamTokens, topHamTokens, featureCorrelation });
  });

  app.post('/api/insights/live', (req, res) => {
    const { text } = req.body;
    if (!text) {
        return res.json({
            topSpamTokens: classifier.getTopTokens(10, 'spam'),
            topHamTokens: classifier.getTopTokens(10, 'ham'),
            featureCorrelation: classifier.getFeatureCorrelation(8)
        });
    }
    const liveInsights = classifier.getLiveInsights(text);
    res.json({
        topSpamTokens: liveInsights.topSpamTokens.length > 0 ? liveInsights.topSpamTokens : classifier.getTopTokens(10, 'spam'),
        topHamTokens: liveInsights.topHamTokens.length > 0 ? liveInsights.topHamTokens : classifier.getTopTokens(10, 'ham'),
        featureCorrelation: liveInsights.featureCorrelation.tokens.length > 0 ? liveInsights.featureCorrelation : classifier.getFeatureCorrelation(8)
    });
  });

  app.post('/api/dataset/bulk', (req, res) => {
    const { data } = req.body;
    if (Array.isArray(data)) {
      const validData = data.filter((item: any) => item.text && (item.label === 'spam' || item.label === 'ham'));
      liveData.push(...validData);
      const newMetrics = trainModel();
      res.json({ success: true, metrics: newMetrics });
    } else {
      res.status(400).json({ error: 'Invalid data format' });
    }
  });

  // Dynamic route to add new data and retrain
  app.post('/api/add-data', (req, res) => {
    const { text, label } = req.body;
    if (!text || !label) {
      res.status(400).json({ error: 'Text and label are required' });
      return;
    }
    liveData.push({ text, label });
    const newMetrics = trainModel();
    res.json({ success: true, metrics: newMetrics });
  });

  app.post('/api/suggest-fixes', (req, res) => {
    const { text } = req.body;
    if (!text) return res.json({ correctedText: '', fixes: [] });
    res.json(suggestFixes(text));
  });

  app.post('/api/feedback', (req, res) => {
    const { text, correctLabel } = req.body;
    if (!text || !correctLabel) return res.status(400).json({ error: 'Missing fields' });
    liveData.push({ text, label: correctLabel });
    const newMetrics = trainModel();
    res.json({ success: true, metrics: newMetrics });
  });

  app.post('/api/classify/bulk', (req, res) => {
    const { texts } = req.body;
    if (!Array.isArray(texts)) return res.status(400).json({ error: 'array of strings required' });
    const results = texts.map((t: string) => ({ 
      text: t, 
      ...classifier.predict(t),
      language: detectLanguage(t)
    }));
    res.json({ results });
  });

  // Helper route to classify incoming text
  app.post('/api/classify', (req, res) => {
    const { text } = req.body;
    if (!text) {
      res.status(400).json({ error: 'Text is required' });
      return;
    }
    const result = classifier.predict(text);
    const language = detectLanguage(text);
    res.json({ ...result, language });
  });

  // Mount Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Handle production static files
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT as number, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
