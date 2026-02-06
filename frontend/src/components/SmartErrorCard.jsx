import axios from 'axios';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { AlertTriangle, Terminal, Copy, Check, ThumbsUp, Zap } from 'lucide-react';
import { useState } from 'react';

export default function SmartErrorCard({ error, index, minimal, isActive }) {
    const [copied, setCopied] = useState(false);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);

    const copyToClipboard = (e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(error.suggested_fix_code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleTrain = async (e) => {
        e.stopPropagation();
        if (!error.suggested_fix_code) return;
        setSaving(true);
        try {
            await axios.post('http://localhost:8000/train_model', {
                error_description: error.diagnostic_text,
                fix_code: error.suggested_fix_code
            });
            setSaved(true);
        } catch (err) {
            console.error("Failed to save training example", err);
        } finally {
            setSaving(false);
        }
    };

    // Compact "Minimal" Mode for Sidebar
    if (minimal) {
        return (
            <div className={`
                p-3 rounded-lg border transition-all duration-200 group
                ${isActive
                    ? 'bg-cyan-500/10 border-cyan-500 shadow-lg shadow-cyan-500/10'
                    : 'dark:bg-slate-800/50 bg-white/50 dark:border-slate-700 border-slate-200 hover:border-cyan-400 dark:hover:border-slate-600 dark:hover:bg-slate-800 hover:bg-white'}
            `}>
                <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                            <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-cyan-400' : 'bg-red-500'} animate-pulse`}></span>
                            <span className="text-[10px] font-mono text-slate-500">{error.id}</span>
                        </div>
                        <p className="text-xs dark:text-slate-300 text-slate-700 truncate pr-2">{error.diagnostic_text}</p>
                        <div className="flex items-center space-x-3 mt-2 text-[10px] text-slate-500">
                            <span className="font-mono">Gap: <span className="text-red-500 dark:text-red-400 font-semibold">{error.gap_distance.toFixed(3)}m</span></span>
                        </div>
                    </div>

                    {/* Icon-only Action Buttons */}
                    <div className="flex items-center space-x-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                            onClick={handleTrain}
                            disabled={saved || saving}
                            className={`p-1.5 rounded transition-colors ${saved ? 'text-green-500 dark:text-green-400' : 'text-slate-400 dark:text-slate-500 hover:text-cyan-500 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-white/5'}`}
                            title={saved ? "Learned!" : "Teach AI"}
                        >
                            {saved ? <Check className="w-3.5 h-3.5" /> : <ThumbsUp className="w-3.5 h-3.5" />}
                        </button>
                        <button
                            onClick={copyToClipboard}
                            className="p-1.5 rounded text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                            title="Copy Fix Code"
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-green-500 dark:text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Full Mode
    return (
        <div className="flex flex-col md:flex-row dark:bg-slate-900 bg-white border dark:border-slate-700 border-slate-200 rounded-xl overflow-hidden hover:border-cyan-500 transition-colors duration-300 w-full shadow-sm animate-in fade-in slide-in-from-bottom-4" style={{ animationDelay: `${index * 100}ms` }}>
            <div className="flex-1 p-6 border-b md:border-b-0 md:border-r dark:border-slate-700 border-slate-100 flex flex-col justify-between relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 dark:opacity-10 group-hover:opacity-10 dark:group-hover:opacity-20 transition-opacity">
                    <AlertTriangle className="w-24 h-24 text-red-500" />
                </div>

                <div>
                    <div className="flex items-center space-x-2 mb-4">
                        <span className="px-3 py-1 bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-mono font-bold rounded-full border border-red-500/20 uppercase tracking-wide">
                            Dangle DETECTED
                        </span>
                        <span className="text-slate-400 text-xs font-mono">{error.id}</span>
                    </div>

                    <h3 className="text-xl font-bold dark:text-slate-100 text-slate-800 mb-2">Connectivity Gap</h3>
                    <p className="dark:text-slate-400 text-slate-600 text-sm mb-4 leading-relaxed">
                        {error.diagnostic_text}
                    </p>

                    <div className="space-y-2 mt-4 mb-6">
                        <div className="flex justify-between items-center text-xs text-slate-500 border-b dark:border-slate-800 border-slate-100 pb-2">
                            <span>Coordinates</span>
                            <span className="font-mono text-cyan-600 dark:text-cyan-400">[{error.coordinate[0].toFixed(6)}, {error.coordinate[1].toFixed(6)}]</span>
                        </div>
                        <div className="flex justify-between items-center text-xs text-slate-500 border-b dark:border-slate-800 border-slate-100 pb-2">
                            <span>Gap Distance</span>
                            <span className="font-mono text-red-500 dark:text-red-400 font-bold">{error.gap_distance.toFixed(4)}m</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex-1 dark:bg-[#1e1e1e] bg-slate-900 relative flex flex-col">
                <div className="flex items-center justify-between px-4 py-2 dark:bg-slate-800 bg-slate-800 border-b border-slate-700">
                    <div className="flex items-center space-x-2">
                        <Terminal className="w-4 h-4 text-purple-400" />
                        <span className="text-xs font-mono text-slate-300">AI_GENERATED_FIX.py</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <button
                            onClick={handleTrain}
                            disabled={saved || saving || !error.suggested_fix_code}
                            className={`flex items-center space-x-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${saved ? 'text-green-400 bg-green-400/10' : 'text-slate-400 hover:text-cyan-400 hover:bg-white/5'}`}
                            title="Save as Training Example"
                        >
                            {saved ? <Check className="w-3.5 h-3.5" /> : <ThumbsUp className="w-3.5 h-3.5" />}
                            <span>{saved ? 'Learned' : 'Teach AI'}</span>
                        </button>
                        <div className="h-4 w-px bg-slate-700 mx-1"></div>
                        <button
                            onClick={copyToClipboard}
                            className="p-1.5 hover:bg-slate-700 rounded-md transition-colors text-slate-400 hover:text-white"
                            title="Copy Code"
                        >
                            {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-auto max-h-64 md:max-h-full text-sm">
                    <SyntaxHighlighter
                        language="python"
                        style={vscDarkPlus}
                        customStyle={{ margin: 0, padding: '1rem', background: 'transparent', fontSize: '0.85rem' }}
                        showLineNumbers={true}
                        wrapLines={true}
                    >
                        {error.suggested_fix_code || "# No fix generated"}
                    </SyntaxHighlighter>
                </div>

                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 opacity-50"></div>
            </div>
        </div>
    );
}
