'use client';

import { useState, useRef, useEffect } from 'react';

// Types
interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
  reasoning_content?: string;
}

interface HistoryItem {
  id: string;
  prompt: string;
  mode: string;
  textType: string;
  model: string;
  output: string;
  reasoning?: string;
  timestamp: number;
}

interface WritingMode {
  id: string;
  name: string;
  emoji: string;
  systemPrompt: string;
}

interface TextType {
  id: string;
  name: string;
  emoji: string;
}

// Constants
const WRITING_MODES: WritingMode[] = [
  {
    id: 'professional',
    name: 'Professional',
    emoji: '💼',
    systemPrompt: 'Write in a professional, business-appropriate tone. Use clear, concise language. Avoid slang or casual expressions. Focus on clarity, precision, and maintaining a formal yet approachable style.',
  },
  {
    id: 'creative',
    name: 'Creative',
    emoji: '🎨',
    systemPrompt: 'Write with creativity and flair. Use vivid imagery, metaphors, and engaging language. Be imaginative, expressive, and don\'t be afraid to experiment with writing style. Make the content memorable and captivating.',
  },
  {
    id: 'academic',
    name: 'Academic',
    emoji: '📚',
    systemPrompt: 'Write in an academic style with proper structure, citations format, and scholarly language. Use precise terminology, logical flow, and evidence-based arguments. Maintain objectivity and analytical depth.',
  },
  {
    id: 'casual',
    name: 'Casual',
    emoji: '😊',
    systemPrompt: 'Write in a casual, friendly tone like talking to a friend. Use conversational language, contractions, and a relaxed style. Keep it natural and easy to read. Suitable for blogs, social media, and informal communication.',
  },
  {
    id: 'persuasive',
    name: 'Persuasive',
    emoji: '🔥',
    systemPrompt: 'Write persuasively to convince the reader. Use strong arguments, emotional appeals where appropriate, and clear calls to action. Focus on benefits, address counterarguments, and create urgency.',
  },
];

const TEXT_TYPES: TextType[] = [
  { id: 'blog', name: 'Blog Post', emoji: '📝' },
  { id: 'email', name: 'Email', emoji: '📧' },
  { id: 'story', name: 'Story', emoji: '📖' },
  { id: 'essay', name: 'Essay', emoji: '📄' },
  { id: 'marketing', name: 'Marketing Copy', emoji: '📢' },
  { id: 'social', name: 'Social Media', emoji: '💬' },
  { id: 'letter', name: 'Formal Letter', emoji: '✉️' },
  { id: 'summary', name: 'Summary', emoji: '📋' },
];

const MODELS = [
  { id: 'mimo-v2.5-pro', name: 'MiMo v2.5 Pro', desc: 'Most capable' },
  { id: 'mimo-v2.5', name: 'MiMo v2.5', desc: 'Balanced' },
  { id: 'mimo-v2-pro', name: 'MiMo v2 Pro', desc: 'Fast + smart' },
  { id: 'mimo-v2-flash', name: 'MiMo v2 Flash', desc: 'Ultra fast' },
];

export default function Home() {
  // State
  const [darkMode, setDarkMode] = useState(true);
  const [selectedMode, setSelectedMode] = useState(WRITING_MODES[0]);
  const [selectedTextType, setSelectedTextType] = useState(TEXT_TYPES[0]);
  const [selectedModel, setSelectedModel] = useState(MODELS[0]);
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [showReasoning, setShowReasoning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);

  const outputRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Theme toggle
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Load history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('mimo-write-history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch {}
    }
  }, []);

  // Save history
  useEffect(() => {
    localStorage.setItem('mimo-write-history', JSON.stringify(history));
  }, [history]);

  // Auto scroll output
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  // Word count
  const wordCount = output.trim() ? output.trim().split(/\s+/).length : 0;
  const charCount = output.length;

  // Generate
  const handleGenerate = async () => {
    if (!prompt.trim() || isLoading) return;

    setIsLoading(true);
    setOutput('');
    setReasoning('');

    const systemPrompt = `You are MiMo Write, an AI writing assistant developed by Xiaomi. You are currently in ${selectedMode.name} mode, writing a ${selectedTextType.name}.

${selectedMode.systemPrompt}

Write the requested content directly. Do not include meta-commentary about the writing process. Just write the content itself.`;

    try {
      const response = await fetch('/api/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          model: selectedModel.id,
          max_completion_tokens: 2000,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader');

      const decoder = new TextDecoder();
      let fullOutput = '';
      let fullReasoning = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') break;

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content || '';
              const reasoningContent = parsed.choices?.[0]?.delta?.reasoning_content || '';

              if (content) {
                fullOutput += content;
                setOutput(fullOutput);
              }
              if (reasoningContent) {
                fullReasoning += reasoningContent;
                setReasoning(fullReasoning);
              }
            } catch {}
          }
        }
      }

      // Save to history
      const historyItem: HistoryItem = {
        id: Date.now().toString(),
        prompt,
        mode: selectedMode.id,
        textType: selectedTextType.id,
        model: selectedModel.id,
        output: fullOutput,
        reasoning: fullReasoning || undefined,
        timestamp: Date.now(),
      };
      setHistory(prev => [historyItem, ...prev.slice(0, 49)]);

    } catch (err: any) {
      setOutput(`Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Copy to clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  // Load from history
  const loadHistory = (item: HistoryItem) => {
    setPrompt(item.prompt);
    setOutput(item.output);
    setReasoning(item.reasoning || '');
    setSelectedMode(WRITING_MODES.find(m => m.id === item.mode) || WRITING_MODES[0]);
    setSelectedTextType(TEXT_TYPES.find(t => t.id === item.textType) || TEXT_TYPES[0]);
    setSelectedModel(MODELS.find(m => m.id === item.model) || MODELS[0]);
    setShowHistory(false);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 transition-colors duration-300">
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">✍️</span>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">MiMo Write</h1>
            <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">AI Writing</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
              title="History"
            >
              📜
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Model & Mode Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Model */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">🤖 AI Model</label>
            <div className="flex flex-wrap gap-2">
              {MODELS.map(m => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                    selectedModel.id === m.id
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          {/* Writing Mode */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">✨ Writing Mode</label>
            <div className="flex flex-wrap gap-2">
              {WRITING_MODES.map(m => (
                <button
                  key={m.id}
                  onClick={() => setSelectedMode(m)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-all ${
                    selectedMode.id === m.id
                      ? 'bg-green-500 text-white shadow-lg shadow-green-500/30'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {m.emoji} {m.name}
                </button>
              ))}
            </div>
          </div>

          {/* Text Type */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">📄 Text Type</label>
            <select
              value={selectedTextType.id}
              onChange={e => setSelectedTextType(TEXT_TYPES.find(t => t.id === e.target.value) || TEXT_TYPES[0])}
              className="w-full px-3 py-1.5 rounded-lg text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-0 focus:ring-2 focus:ring-blue-500"
            >
              {TEXT_TYPES.map(t => (
                <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Main Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">💬 Your Prompt</label>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {prompt.length} chars
              </span>
            </div>
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder={`Write a ${selectedTextType.name.toLowerCase()} about...\n\nExample: Write a ${selectedTextType.name.toLowerCase()} about the future of AI in education`}
              className="w-full h-64 p-4 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
            <button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isLoading}
              className={`w-full py-3 rounded-xl font-medium transition-all ${
                isLoading || !prompt.trim()
                  ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30 hover:shadow-xl'
              }`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin">🌀</span>
                  Generating with {selectedModel.name}...
                </span>
              ) : (
                `✨ Generate ${selectedTextType.name}`
              )}
            </button>
          </div>

          {/* Output */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                📝 Output
                {isLoading && <span className="ml-2 animate-pulse">●</span>}
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {wordCount} words • {charCount} chars
                </span>
                {reasoning && (
                  <button
                    onClick={() => setShowReasoning(!showReasoning)}
                    className={`text-xs px-2 py-0.5 rounded transition-colors ${
                      showReasoning
                        ? 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    🧠 Reasoning
                  </button>
                )}
                {output && (
                  <button
                    onClick={handleCopy}
                    className={`text-xs px-2 py-0.5 rounded transition-colors ${
                      copied
                        ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    {copied ? '✓ Copied' : '📋 Copy'}
                  </button>
                )}
              </div>
            </div>

            {/* Reasoning Panel */}
            {showReasoning && reasoning && (
              <div className="p-4 rounded-xl bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-800">
                <div className="text-xs font-medium text-purple-700 dark:text-purple-300 mb-2">
                  🧠 MiMo's Reasoning
                </div>
                <div className="text-sm text-purple-800 dark:text-purple-200 whitespace-pre-wrap">
                  {reasoning}
                </div>
              </div>
            )}

            {/* Output Box */}
            <div
              ref={outputRef}
              className="h-64 p-4 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white overflow-y-auto"
            >
              {output ? (
                <div className="whitespace-pre-wrap leading-relaxed">
                  {output}
                  {isLoading && <span className="cursor-blink ml-0.5">▎</span>}
                </div>
              ) : (
                <div className="text-gray-400 dark:text-gray-500 text-center py-12">
                  <div className="text-4xl mb-2">✍️</div>
                  <p>Generated text will appear here</p>
                  <p className="text-sm mt-1">Powered by Xiaomi MiMo</p>
                </div>
              )}
            </div>

            {/* Word Stats */}
            {output && (
              <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                <span>📝 {wordCount} words</span>
                <span>🔤 {charCount} characters</span>
                <span>📄 {Math.ceil(wordCount / 250)} pages (est.)</span>
                <span>⏱️ ~{Math.ceil(wordCount / 200)} min read</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History Panel */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white">📜 Prompt History</h3>
              <button
                onClick={() => setShowHistory(false)}
                className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto max-h-96 p-4 space-y-3">
              {history.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-8">No history yet</p>
              ) : (
                history.map(item => (
                  <button
                    key={item.id}
                    onClick={() => loadHistory(item)}
                    className="w-full p-3 rounded-xl border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 text-left transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded">
                        {WRITING_MODES.find(m => m.id === item.mode)?.emoji} {item.mode}
                      </span>
                      <span className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-0.5 rounded">
                        {TEXT_TYPES.find(t => t.id === item.textType)?.emoji} {item.textType}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300 truncate">
                      {item.prompt}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-gray-700 mt-12 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>Powered by Xiaomi MiMo • Built for MiMo 100T</p>
      </footer>
    </main>
  );
}
