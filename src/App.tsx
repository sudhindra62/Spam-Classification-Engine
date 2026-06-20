import React, { useEffect, useState } from 'react';
import { Activity, ShieldCheck, AlertCircle, Bot, Zap, TextQuote, Send, Database, Plus, Settings, BarChart2, Trash2, List, Download, Upload, Wand2, Layers, SearchCheck, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BarChart, Bar, ScatterChart, Scatter, LineChart, Line, CartesianGrid, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell, ReferenceDot, ReferenceLine } from 'recharts';

interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

interface MisclassifiedItem {
  text: string;
  predicted: 'spam' | 'ham';
  actual: 'spam' | 'ham';
}

interface Metrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  confusionMatrix: ConfusionMatrix;
  totalDatasetSize?: number;
  misclassified: MisclassifiedItem[];
  rocData?: {fpr: number, tpr: number, threshold: number}[];
}

interface ClassifiedResult {
  text: string;
  class: 'spam' | 'ham';
  confidence: number;
  spamProb: number;
  hamProb: number;
  tokens: string[];
  tokenWeights?: { token: string; weight: number }[];
  language?: string;
}

interface DatasetItem {
  text: string;
  label: 'spam' | 'ham';
}

export default function App() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [isTraining, setIsTraining] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isClassifying, setIsClassifying] = useState(false);
  const [liveResults, setLiveResults] = useState<ClassifiedResult[]>([]);
  const [suggestedFixes, setSuggestedFixes] = useState<{original: string, corrected: string}[]>([]);
  const [correctedText, setCorrectedText] = useState<string | null>(null);

  const [addText, setAddText] = useState('');
  const [addLabel, setAddLabel] = useState<'spam'|'ham'>('spam');
  const [isAdding, setIsAdding] = useState(false);

  // New state for tabs and features
  const [activeTab, setActiveTab] = useState<'dashboard' | 'dataset' | 'batch' | 'settings'>('dashboard');
  const [dataset, setDataset] = useState<DatasetItem[]>([]);
  const [topSpamTokens, setTopSpamTokens] = useState<{token: string, weight: number}[]>([]);
  const [topHamTokens, setTopHamTokens] = useState<{token: string, weight: number}[]>([]);
  const [featureCorrelation, setFeatureCorrelation] = useState<{tokens: string[], correlations: any[]}>({tokens: [], correlations: []});
  const [chartType, setChartType] = useState<'spam' | 'ham'>('spam');
  const [liveInputSpamProb, setLiveInputSpamProb] = useState<number | null>(null);

  const [alpha, setAlpha] = useState<number>(1.0);
  const [threshold, setThreshold] = useState<number>(0.5);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.7);
  const [prepOptions, setPrepOptions] = useState<{removeStopwords: boolean, useNgrams: number}>({removeStopwords: true, useNgrams: 1});
  const [batchResults, setBatchResults] = useState<ClassifiedResult[]>([]);
  const [isBatching, setIsBatching] = useState(false);

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsBatching(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!Array.isArray(json)) throw new Error("Must be array");
        const res = await fetch('/api/classify/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: json }),
        });
        const data = await res.json();
        setBatchResults(data.results);
      } catch (err) {
         alert('Invalid JSON file. Must be an array of strings.');
      } finally {
        setIsBatching(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleFeedback = async (idx: number, result: ClassifiedResult) => {
    const correctLabel = result.class === 'spam' ? 'ham' : 'spam';
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: result.text, correctLabel }),
      });
      const data = await res.json();
      if (data.success) {
        setMetrics(data.metrics);
        fetchDataset();
        fetchInsights();
        setLiveResults(prev => prev.filter((_, i) => i !== idx));
      }
    } catch(err) { console.error(err) }
  };

  const fetchMetrics = () => {
    fetch('/api/train')
      .then(res => res.json())
      .then((data: Metrics) => {
        setMetrics(data);
        setIsTraining(false);
        fetchInsights();
      })
      .catch(console.error);
  };

  const fetchDataset = () => {
    fetch('/api/dataset').then(res => res.json()).then(setDataset);
  };

  const fetchInsights = () => {
    fetch('/api/insights').then(res => res.json()).then(data => {
      setTopSpamTokens(data.topSpamTokens);
      setTopHamTokens(data.topHamTokens);
      if (data.featureCorrelation) setFeatureCorrelation(data.featureCorrelation);
    });
  };

  const handleExportDataset = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataset, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", "spam_classifier_dataset.json");
    document.body.appendChild(downloadAnchorNode); // required for firefox
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const res = await fetch('/api/dataset/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: json }),
        });
        const data = await res.json();
        if (data.success) {
          setMetrics(data.metrics);
          fetchDataset();
          fetchInsights();
          alert(`Successfully imported dataset!`);
        }
      } catch (err) {
        alert('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const fetchSettings = () => {
    fetch('/api/settings').then(res => res.json()).then(data => {
      setAlpha(data.alpha);
      if (data.threshold !== undefined) setThreshold(data.threshold);
      if (data.prepOptions) setPrepOptions(data.prepOptions);
    });
  };

  useEffect(() => {
    fetchMetrics();
    fetchDataset();
    fetchSettings();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!inputText.trim()) {
        fetchInsights();
        setSuggestedFixes([]);
        setCorrectedText(null);
        setLiveInputSpamProb(null);
        return;
      }
      try {
        const insightsRes = await fetch('/api/insights/live', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: inputText }),
        });
        const insightsData = await insightsRes.json();
        setTopSpamTokens(insightsData.topSpamTokens);
        setTopHamTokens(insightsData.topHamTokens);
        if (insightsData.featureCorrelation) setFeatureCorrelation(insightsData.featureCorrelation);

        const classifyRes = await fetch('/api/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: inputText }),
        });
        const classifyData = await classifyRes.json();
        if (classifyData.spamProb !== undefined) {
           setLiveInputSpamProb(classifyData.spamProb);
        }

        const res = await fetch('/api/suggest-fixes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: inputText }),
        });
        const data = await res.json();
        if (data.fixes && data.fixes.length > 0) {
          setSuggestedFixes(data.fixes);
          setCorrectedText(data.correctedText);
        } else {
          setSuggestedFixes([]);
          setCorrectedText(null);
        }
      } catch (err) {
        console.error(err);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [inputText]);

  const handleClassify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsClassifying(true);
    try {
      const res = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText }),
      });
      const data = await res.json();
      setLiveResults([{ ...data, text: inputText }, ...liveResults]);
      setInputText('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsClassifying(false);
    }
  };

  const handleAddData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addText.trim()) return;

    setIsAdding(true);
    try {
      const res = await fetch('/api/add-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: addText, label: addLabel }),
      });
      const data = await res.json();
      if (data.success) {
        setMetrics(data.metrics);
        setAddText('');
        fetchDataset();
        fetchInsights();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAdding(false);
    }
  };

  const handleResetDataset = async () => {
    if (!confirm('Are you sure you want to reset the dataset to initial defaults?')) return;
    const res = await fetch('/api/dataset', { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setMetrics(data.metrics);
      fetchDataset();
      fetchInsights();
    }
  };

  const handleDeleteItem = async (idx: number) => {
    const res = await fetch(`/api/dataset/${idx}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      setMetrics(data.metrics);
      fetchDataset();
      fetchInsights();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alpha, prepOptions, threshold }),
    });
    const data = await res.json();
    if (data.success) {
      setMetrics(data.metrics);
      fetchInsights();
      alert('Settings saved and model retrained.');
    }
  };

  if (isTraining || !metrics) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center">
        <Bot className="w-12 h-12 text-blue-500 animate-pulse mb-4" />
        <h2 className="text-xl font-medium tracking-tight">Training Naive Bayes Model...</h2>
        <p className="text-slate-500 text-sm mt-2">Computing prior probabilities and likelihoods.</p>
      </div>
    );
  }

  const { accuracy, precision, recall, f1, confusionMatrix, totalDatasetSize, misclassified = [] } = metrics;
  const cm = confusionMatrix;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6 md:space-y-8">
        {/* Header & Tabs */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 rounded-xl">
              <ShieldCheck className="w-8 h-8 text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Spam Classification Engine</h1>
              <p className="text-sm text-slate-400">Custom Naive Bayes model with Bag-of-Words features</p>
            </div>
          </div>
          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1">
            <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={Activity}>Dashboard</TabButton>
            <TabButton active={activeTab === 'dataset'} onClick={() => setActiveTab('dataset')} icon={List}>Dataset</TabButton>
            <TabButton active={activeTab === 'batch'} onClick={() => setActiveTab('batch')} icon={Layers}>Batch Test</TabButton>
            <TabButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={Settings}>Settings</TabButton>
          </div>
        </header>

        {/* Top Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <MetricCard title="Glob. Accuracy" value={`${(accuracy * 100).toFixed(1)}%`} icon={Activity} />
          <MetricCard title="F1-Score" value={`${(f1 * 100).toFixed(1)}%`} icon={Zap} />
          <MetricCard title="Precision" value={`${(precision * 100).toFixed(1)}%`} icon={AlertCircle} />
          <MetricCard title="Recall" value={`${(recall * 100).toFixed(1)}%`} icon={TextQuote} />
          <MetricCard title="Dataset Size" value={totalDatasetSize || dataset.length} icon={Database} />
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left Column: Confusion Matrix & Charts */}
              <div className="space-y-8 lg:col-span-1">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                  <h3 className="text-lg font-medium mb-6">Confusion Matrix</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex flex-col items-center justify-center">
                      <span className="text-3xl font-mono text-emerald-400 mb-1">{cm.tp}</span>
                      <span className="text-xs uppercase tracking-wider text-slate-400 text-center">Selected Spam</span>
                    </div>
                    <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-xl flex flex-col items-center justify-center">
                      <span className="text-3xl font-mono text-rose-400 mb-1">{cm.fp}</span>
                      <span className="text-xs uppercase tracking-wider text-slate-400 text-center">False Spam</span>
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-xl flex flex-col items-center justify-center">
                      <span className="text-3xl font-mono text-amber-400 mb-1">{cm.fn}</span>
                      <span className="text-xs uppercase tracking-wider text-slate-400 text-center">Missed Spam</span>
                    </div>
                    <div className="bg-sky-500/10 border border-sky-500/20 p-4 rounded-xl flex flex-col items-center justify-center">
                      <span className="text-3xl font-mono text-sky-400 mb-1">{cm.tn}</span>
                      <span className="text-xs uppercase tracking-wider text-slate-400 text-center">True Ham</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  let liveRocPoint = null;
                  if (liveInputSpamProb !== null && metrics?.rocData && metrics.rocData.length > 0) {
                    liveRocPoint = metrics.rocData.reduce((prev, curr) => 
                      Math.abs(curr.threshold - liveInputSpamProb) < Math.abs(prev.threshold - liveInputSpamProb) ? curr : prev
                    );
                  }

                  return metrics.rocData && metrics.rocData.length > 0 ? (
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                      <h3 className="text-lg font-medium flex items-center gap-2 mb-2">
                        <Activity className="w-5 h-5 text-indigo-400" />
                        ROC Curve
                      </h3>
                      <p className="text-sm text-slate-400 mb-6 font-medium">True vs False Positive Rate</p>
                      <div className="h-64 w-full relative">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={metrics.rocData} margin={{ top: 10, right: 10, bottom: 20, left: 0 }}>
                            <XAxis dataKey="fpr" type="number" domain={[0, 1]} name="FPR" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} tickLine={false} label={{ value: 'False Positive Rate', position: 'bottom', fill: '#64748b', fontSize: 12 }} />
                            <YAxis dataKey="tpr" type="number" domain={[0, 1]} name="TPR" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={{ stroke: '#334155' }} tickLine={false} label={{ value: 'True Positive Rate', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 12 }} />
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <Tooltip 
                              contentStyle={{backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '12px'}}
                              formatter={(value: number) => value.toFixed(2)}
                              labelFormatter={(label: number) => `FPR: ${label.toFixed(2)}`}
                            />
                            <Line type="stepAfter" dataKey="tpr" stroke="#818cf8" strokeWidth={2} dot={false} isAnimationActive={false} />
                            <Line type="linear" dataKey="fpr" stroke="#cbd5e1" strokeDasharray="3 3" strokeWidth={1} dot={false} isAnimationActive={false} />
                            {liveRocPoint && (
                              <ReferenceDot x={liveRocPoint.fpr} y={liveRocPoint.tpr} r={5} fill="#fb7185" stroke="#fff" strokeWidth={2} isFront={true} />
                            )}
                          </LineChart>
                        </ResponsiveContainer>
                        {liveRocPoint && (
                          <div className="absolute top-0 right-0 bg-rose-500/20 text-rose-400 text-[10px] px-2 py-1 rounded border border-rose-500/30">
                            Current Input FPR: {liveRocPoint.fpr.toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null;
                })()}

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-medium flex items-center gap-2">
                      <BarChart2 className="w-5 h-5 text-indigo-400" />
                      Token Insights
                    </h3>
                    <div className="flex bg-slate-950 rounded-lg p-1 border border-slate-800">
                      <button 
                        onClick={() => setChartType('spam')}
                        className={`text-xs px-3 py-1 font-medium rounded-md transition-colors ${chartType === 'spam' ? 'bg-rose-500/20 text-rose-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >SPAM</button>
                      <button 
                        onClick={() => setChartType('ham')}
                        className={`text-xs px-3 py-1 font-medium rounded-md transition-colors ${chartType === 'ham' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-slate-200'}`}
                      >HAM</button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-400 mb-6 font-medium">Log Ratio of Probabilities</p>
                  <div className="h-64 w-full border-b border-slate-800 pb-6 mb-6">
                    {(chartType === 'spam' ? topSpamTokens : topHamTokens).length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartType === 'spam' ? topSpamTokens : topHamTokens} layout="vertical" margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                          <XAxis type="number" hide />
                          <YAxis dataKey="token" type="category" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} width={80} />
                          <Tooltip 
                            cursor={{fill: 'rgba(255,255,255,0.05)'}} 
                            contentStyle={{backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '13px', padding: '10px'}}
                            formatter={(val: number) => [val.toFixed(2), 'Weight (Log Ratio)']}
                          />
                          <Bar dataKey="weight" radius={[0, 4, 4, 0]}>
                            {(chartType === 'spam' ? topSpamTokens : topHamTokens).map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={chartType === 'spam' ? (index < 3 ? '#fb7185' : '#818cf8') : (index < 3 ? '#34d399' : '#0ea5e9')} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-slate-500 text-sm">Not enough data to calculate weights.</div>
                    )}
                  </div>

                  <h3 className="text-lg font-medium flex items-center gap-2 mb-2">
                    <Activity className="w-5 h-5 text-rose-400" />
                    Feature Correlation
                  </h3>
                  <p className="text-sm text-slate-400 mb-6 font-medium">Co-occurrence of Top Spam Tokens</p>
                  <div className="h-64 w-full relative">
                    {featureCorrelation?.tokens?.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                          <XAxis type="category" dataKey="x" name="Token 1" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                          <YAxis type="category" dataKey="y" name="Token 2" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                          <ZAxis type="number" dataKey="value" range={[10, 300]} name="Co-occurrence" />
                          <Tooltip 
                            cursor={{ strokeDasharray: '3 3' }} 
                            contentStyle={{backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#f8fafc', fontSize: '12px'}}
                            formatter={(value: any, name: string, props: any) => [`${props.payload.x} & ${props.payload.y}: ${value}`, 'Co-occurrence']}
                          />
                          <Scatter data={featureCorrelation.correlations} fill="#fb7185" opacity={0.8} />
                        </ScatterChart>
                      </ResponsiveContainer>
                    ) : (
                       <div className="h-full flex items-center justify-center text-slate-500 text-sm">Not enough data to load correlation.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Live Classifier */}
              <div className="space-y-6 lg:col-span-2 flex flex-col min-h-[500px]">
                {/* Misclassified Items Inspector */}
                {misclassified.length > 0 && (
                  <div className="bg-rose-950/20 border border-rose-900/30 rounded-2xl p-6">
                    <h3 className="text-sm uppercase tracking-wider text-rose-400 font-semibold mb-4 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      Test Set Evaluation Errors ({misclassified.length})
                    </h3>
                    <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                      {misclassified.map((item, idx) => (
                        <div key={idx} className="p-3 bg-slate-950 border border-slate-800 rounded-lg text-sm flex gap-3 text-slate-300">
                          <span className="flex-1 italic">"{item.text}"</span>
                          <div className="flex flex-col gap-1 flex-shrink-0 text-xs">
                            <span className="text-rose-400"><span className="text-slate-500">Pred:</span> {item.predicted}</span>
                            <span className="text-emerald-400"><span className="text-slate-500">True:</span> {item.actual}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex-shrink-0">
                  <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                    <Bot className="w-5 h-5 text-indigo-400" />
                    Live Classifier Tool
                  </h3>
                  <form onSubmit={handleClassify} className="flex gap-4">
                    <input 
                      type="text" 
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="Paste a message here..." 
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-mono text-sm placeholder:font-sans placeholder:text-slate-600"
                      disabled={isClassifying}
                    />
                    <button 
                      type="submit" 
                      disabled={isClassifying || !inputText.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white px-6 rounded-xl font-medium flex items-center gap-2 transition-colors"
                    >
                      {isClassifying ? 'Analyzing...' : 'Classify'}
                      <Send className="w-4 h-4" />
                    </button>
                  </form>

                  {suggestedFixes.length > 0 && (
                    <AnimatePresence>
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-3 flex items-center justify-between bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-xl text-sm">
                      <div className="flex items-center gap-2 text-indigo-300">
                        <Wand2 className="w-4 h-4" />
                        <span>Found {suggestedFixes.length} potential typos (e.g. <span className="font-mono text-xs">{suggestedFixes[0].original}</span> → <span className="font-mono text-xs">{suggestedFixes[0].corrected}</span>).</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => {
                          if (correctedText) setInputText(correctedText);
                          setSuggestedFixes([]);
                          setCorrectedText(null);
                        }}
                        className="text-xs bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 px-3 py-1.5 rounded-lg transition-colors font-medium flex-shrink-0"
                      >
                        Apply Fixes
                      </button>
                    </motion.div>
                    </AnimatePresence>
                  )}
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex-1 overflow-hidden flex flex-col min-h-0">
                  <h3 className="text-sm uppercase tracking-wider text-slate-500 font-semibold mb-4">Inspection Logs</h3>
                  <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                    {liveResults.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-slate-600">
                        Submit a message to see classification details.
                      </div>
                    ) : (
                      liveResults.map((result, idx) => (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          key={idx} 
                          className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <p className="text-sm text-slate-300 flex-1 break-words">{result.text}</p>
                            <div className="flex flex-col gap-2 items-end flex-shrink-0">
                              <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${result.class === 'spam' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                {result.class} ({(result.confidence * 100).toFixed(1)}%)
                              </span>
                              {result.language && result.language !== 'Unknown' && (
                                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-indigo-500/20 text-indigo-400">
                                  {result.language}
                                </span>
                              )}
                              <button onClick={() => handleFeedback(idx, result)} className="text-[10px] uppercase font-bold text-slate-500 hover:text-indigo-400 flex items-center gap-1.5 transition-colors bg-slate-900 px-2 py-1 rounded">
                                <XCircle className="w-3 h-3" /> Mark Incorrect
                              </button>
                            </div>
                          </div>
                          {result.confidence < confidenceThreshold && (
                            <div className="flex items-center gap-2 p-2 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs mt-2">
                              <AlertCircle className="w-4 h-4 flex-shrink-0" />
                              <p>Low confidence prediction. Flagged for manual review.</p>
                            </div>
                          )}
                          <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-1.5">
                            {result.tokenWeights ? result.tokenWeights.map((tw, i) => {
                              const isSpammy = tw.weight > 0.5;
                              const isHammy = tw.weight < -0.5;
                              const color = isSpammy ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : isHammy ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700';
                              return (
                                <span key={i} title={`Weight: ${tw.weight.toFixed(2)}`} className={`px-2 py-0.5 border text-xs rounded font-mono cursor-help ${color}`}>
                                  {tw.token}
                                </span>
                              );
                            }) : result.tokens.map((token, i) => (
                              <span key={i} className="px-2 py-0.5 bg-slate-800 text-slate-400 text-xs rounded font-mono">
                                {token}
                              </span>
                            ))}
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'dataset' && (
            <motion.div key="dataset" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
              {/* Contribute Data Form */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-lg font-medium mb-4 flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-400" />
                  Contribute Training Data
                </h3>
                <form onSubmit={handleAddData} className="space-y-4">
                  <textarea 
                    value={addText}
                    onChange={(e) => setAddText(e.target.value)}
                    placeholder="Enter a message to train on..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all text-sm placeholder:text-slate-600 resize-none h-24"
                    disabled={isAdding}
                  />
                  <div className="flex flex-col sm:flex-row gap-4">
                    <select 
                      value={addLabel}
                      onChange={(e) => setAddLabel(e.target.value as 'spam' | 'ham')}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 outline-none focus:border-indigo-500 flex-1 text-sm text-slate-300 h-10"
                      disabled={isAdding}
                    >
                      <option value="spam">SPAM</option>
                      <option value="ham">HAM</option>
                    </select>
                    <button 
                      type="submit" 
                      disabled={isAdding || !addText.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white px-6 h-10 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors text-sm"
                    >
                      {isAdding ? 'Adding...' : 'Add Data'}
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>

              {/* Data Explorer */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col h-[500px]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
                  <h3 className="text-lg font-medium">Dataset Explorer ({dataset.length} items)</h3>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer text-slate-400 hover:text-slate-200 text-sm flex items-center gap-1.5 transition-colors bg-slate-800 px-3 py-1.5 rounded-lg">
                      <Upload className="w-4 h-4" /> Import
                      <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
                    </label>
                    <button onClick={handleExportDataset} className="text-slate-400 hover:text-slate-200 text-sm flex items-center gap-1.5 transition-colors bg-slate-800 px-3 py-1.5 rounded-lg">
                      <Download className="w-4 h-4" /> Export
                    </button>
                    <button onClick={handleResetDataset} className="text-rose-400 hover:text-rose-300 text-sm flex items-center gap-1.5 transition-colors bg-rose-500/10 px-3 py-1.5 rounded-lg">
                      <Trash2 className="w-4 h-4" /> Reset
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-slate-950/50">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-400 uppercase bg-slate-900/80 sticky top-0">
                      <tr>
                        <th className="px-6 py-3 font-medium">Text</th>
                        <th className="px-6 py-3 font-medium w-32 border-l border-slate-800">Label</th>
                        <th className="px-4 py-3 font-medium w-16 border-l border-slate-800 text-center">Act</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {dataset.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors group">
                          <td className="px-6 py-3 break-words text-slate-300">{item.text}</td>
                          <td className="px-6 py-3 border-l border-slate-800">
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${item.label === 'spam' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                              {item.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 border-l border-slate-800 text-center">
                            <button onClick={() => handleDeleteItem(idx)} className="text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity" title="Remove this item">
                              <Trash2 className="w-4 h-4 mx-auto" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

        {activeTab === 'batch' && (
          <motion.div key="batch" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col h-[600px]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                <h3 className="text-lg font-medium flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  Batch Processing
                </h3>
                <div className="flex items-center gap-2">
                  <label className={`cursor-pointer text-sm font-medium flex items-center gap-2 transition-colors px-4 py-2 rounded-xl text-white ${isBatching ? 'bg-indigo-500/50 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500'}`}>
                    <Upload className="w-4 h-4" /> {isBatching ? 'Processing...' : 'Upload JSON Array'}
                    <input type="file" accept=".json" onChange={handleBatchUpload} disabled={isBatching} className="hidden" />
                  </label>
                </div>
              </div>
              {batchResults.length > 0 ? (
                <div className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-slate-950/50">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-400 uppercase bg-slate-900/80 sticky top-0 z-10">
                      <tr>
                        <th className="px-6 py-3 font-medium">Message Text</th>
                        <th className="px-6 py-3 font-medium w-32 border-l border-slate-800">Prediction</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {batchResults.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                          <td className="px-6 py-3 text-slate-300 text-sm">{item.text}</td>
                          <td className="px-6 py-3 border-l border-slate-800">
                            <div className="flex flex-col gap-1 items-start">
                              <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${item.class === 'spam' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                                {item.class} ({(item.confidence * 100).toFixed(0)}%)
                              </span>
                              {item.language && item.language !== 'Unknown' && (
                                <span className="text-[10px] text-indigo-400 font-medium">Lang: {item.language}</span>
                              )}
                              {item.confidence < confidenceThreshold && (
                                <span className="text-[10px] bg-orange-500/10 text-orange-400 px-1.5 py-0.5 rounded inline-flex items-center gap-1 mt-1">
                                  <AlertCircle className="w-3 h-3" /> Needs Review
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-800 rounded-xl text-slate-500 p-6 text-center">
                  <Database className="w-8 h-8 mb-3 text-slate-600" />
                  <p className="font-medium text-slate-300 mb-1">Batch Predict unlabeled text</p>
                  <p className="text-sm max-w-sm">Upload a JSON array of strings (e.g. <code>["Win cash now!", "Hey mom"]</code>) to classify them in bulk.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

          {activeTab === 'settings' && (
            <motion.div key="settings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8 max-w-2xl">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-lg font-medium mb-6">Model Hyperparameters</h3>
                <form onSubmit={handleSaveSettings} className="space-y-8">
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-300">Decision Threshold (Spam Probability) <span className="text-xs ml-2 text-emerald-400 font-mono">{(threshold * 100).toFixed(0)}%</span></label>
                    <p className="text-xs text-slate-500 mb-3">Adjust the boundary for classifying a message as spam vs ham. Lower = Higher Recall. Higher = Higher Precision.</p>
                    <input 
                      type="range" 
                      min="0.01" max="0.99" step="0.01" 
                      value={threshold} 
                      onChange={(e) => setThreshold(parseFloat(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div className="space-y-2 pt-4 border-t border-slate-800">
                    <label className="block text-sm font-medium text-slate-300">Laplace Smoothing (Alpha) <span className="text-xs ml-2 text-indigo-400 font-mono">{alpha.toFixed(2)}</span></label>
                    <p className="text-xs text-slate-500 mb-3">Controls the smoothing parameter for zero-frequency words. 1.0 is standard Laplace, values &lt; 1.0 are Lidstone smoothing.</p>
                    <input 
                      type="range" 
                      min="0.1" max="5.0" step="0.1" 
                      value={alpha} 
                      onChange={(e) => setAlpha(parseFloat(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>
                  
                  <div className="space-y-2 pt-4 border-t border-slate-800">
                    <label className="block text-sm font-medium text-slate-300">Confidence Flagging Threshold <span className="text-xs ml-2 text-rose-400 font-mono">{(confidenceThreshold * 100).toFixed(0)}%</span></label>
                    <p className="text-xs text-slate-500 mb-3">Predictions with confidence below this threshold will be flagged for manual review.</p>
                    <input 
                      type="range" 
                      min="0.51" max="0.99" step="0.01" 
                      value={confidenceThreshold} 
                      onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </div>
                  
                  <div className="space-y-4 pt-4 border-t border-slate-800">
                    <h4 className="text-sm font-medium text-slate-300">Preprocessing Engine</h4>
                    
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={prepOptions.removeStopwords} 
                        onChange={(e) => setPrepOptions({...prepOptions, removeStopwords: e.target.checked})}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-slate-900" 
                      />
                      <div>
                        <div className="text-sm font-medium">Remove Stop Words</div>
                        <div className="text-xs text-slate-500">Prune filler words (e.g. 'the', 'is', 'at') before tokenizing.</div>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={prepOptions.useNgrams >= 2} 
                        onChange={(e) => setPrepOptions({...prepOptions, useNgrams: e.target.checked ? 2 : 1})}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-slate-900" 
                      />
                      <div>
                        <div className="text-sm font-medium">Enable Bigrams (N-Grams)</div>
                        <div className="text-xs text-slate-500">Extract 2-word pairs (e.g. 'earn cash') which significantly improves context awareness.</div>
                      </div>
                    </label>
                  </div>

                  <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-xl font-medium transition-colors text-sm w-full md:w-auto">
                    Save & Retrain Model
                  </button>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon }: { title: string, value: string | number, icon: any }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
      <div className="flex items-center gap-2 mb-3 text-slate-400">
        <Icon className="w-4 h-4" />
        <span className="text-sm font-medium">{title}</span>
      </div>
      <span className="text-3xl font-semibold tracking-tight">{value}</span>
    </div>
  );
}

function TabButton({ children, active, onClick, icon: Icon }: { children: React.ReactNode, active: boolean, onClick: () => void, icon: any }) {
  return (
    <button 
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-md flex items-center gap-2 transition-all ${active ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
    >
      <Icon className="w-4 h-4" />
      {children}
    </button>
  );
}

