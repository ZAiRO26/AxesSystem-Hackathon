import React, { useState } from 'react';
import axios from 'axios';
import { Upload, Play, FileJson, Check, Download, AlertTriangle, Layers, Type, Eye, EyeOff } from 'lucide-react';
import MapVisualizer from '../components/MapVisualizer';

export default function DashboardLayout({ darkMode, toggleTheme }) {
    // Phase 1: Upload & Data State
    const [file, setFile] = useState(null);
    const [originalWkt, setOriginalWkt] = useState("");
    const [fixedWkt, setFixedWkt] = useState("");
    const [analysisData, setAnalysisData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [fixing, setFixing] = useState(false);

    // Phase 2: Visualization State
    const [showMapBackground, setShowMapBackground] = useState(false);
    const [viewMode, setViewMode] = useState('raw'); // 'raw', 'fixed'

    const [selectedError, setSelectedError] = useState(null);

    const handleUpload = async (event) => {
        const selectedFile = event.target.files[0];
        if (!selectedFile) return;

        setFile(selectedFile);

        // Read file content for "Raw Data" view
        const reader = new FileReader();
        reader.onload = (e) => setOriginalWkt(e.target.result);
        reader.readAsText(selectedFile);

        // Auto-analyze on upload
        setLoading(true);
        const formData = new FormData();
        formData.append("file", selectedFile);

        try {
            const response = await axios.post("http://localhost:8000/analyze", formData);
            setAnalysisData(response.data);
            setFixedWkt(""); // Reset fixed data on new upload
            setViewMode('raw');
            setSelectedError(null);
        } catch (error) {
            console.error("Analysis failed", error);
            alert("Analysis failed. See console.");
        } finally {
            setLoading(false);
        }
    };

    const handleErrorClick = (err) => {
        setSelectedError(err);

        // 1. Scroll to line in Raw View
        const lineElement = document.getElementById(`line-${err.line_number}`);
        if (lineElement) {
            lineElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const handleFix = async () => {
        if (!file || !analysisData) return;
        setFixing(true);

        try {
            // Simulating FIX success for demo
            setTimeout(() => {
                setFixing(false);
                setViewMode('fixed');
            }, 1000);

        } catch (e) {
            console.error(e);
            setFixing(false);
        }
    };

    const downloadWkt = () => {
        const element = document.createElement("a");
        const file = new Blob([fixedWkt || originalWkt], { type: 'text/plain' });
        element.href = URL.createObjectURL(file);
        element.download = "map_data.wkt";
        document.body.appendChild(element);
        element.click();
    };

    const downloadReport = () => {
        if (!analysisData) return;
        let content = `ASCQAA QA Audit Report\n`;
        content += `Date: ${new Date().toLocaleString()}\n`;
        content += `File: ${file?.name}\n`;
        content += `Total Issues Found: ${analysisData.results.length}\n`;
        if (analysisData.summary) content += `Summary: ${analysisData.summary}\n`;
        content += `------------------------------------------------\n\n`;

        analysisData.results.forEach((err, idx) => {
            content += `#${idx + 1} [${err.id}]\n`;
            content += `   Type: Dangle (Unconnected Endpoint)\n`;
            content += `   Location: ${err.coordinate}\n`;
            content += `   Severity: ${err.gap_distance > 0.3 ? 'HIGH' : 'LOW'} (Gap: ${err.gap_distance.toFixed(4)}m)\n`;
            content += `   Diagnostic: ${err.diagnostic_text}\n`;
            if (err.line_number) content += `   Line: ${err.line_number}\n`;
            content += `\n`;
        });

        const element = document.createElement("a");
        const fileBlob = new Blob([content], { type: 'text/plain' });
        element.href = URL.createObjectURL(fileBlob);
        element.download = "qa_audit_report.txt";
        document.body.appendChild(element);
        element.click();
    };

    const downloadJson = () => {
        const dataToDownload = viewMode === 'fixed' ? analysisData?.fixed_geojson : analysisData?.original_geojson;
        if (!dataToDownload) return;
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToDownload, null, 2));
        const anchorNode = document.createElement('a');
        anchorNode.setAttribute("href", dataStr);
        anchorNode.setAttribute("download", "map_data.geojson");
        document.body.appendChild(anchorNode);
        anchorNode.click();
        anchorNode.remove();
    };

    return (
        <div className="flex flex-col h-screen dark:bg-slate-950 bg-slate-900 overflow-hidden font-sans text-slate-100 transition-colors duration-300">
            {/* 1. Top Bar (Control Deck) */}
            <header className="h-16 bg-slate-900 border-b border-slate-700 flex items-center justify-between px-6 shrink-0 z-20 shadow-xl">
                {/* Branding */}
                <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-cyan-500/20">
                        <Layers className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-base font-bold tracking-tight text-white leading-tight">ASCQAA</h1>
                        <p className="text-[10px] text-slate-400 uppercase tracking-widest font-medium">Visual Debugger</p>
                    </div>
                </div>

                {/* Status Indicator - Moved for visibility */}
                <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-2 rounded-full shadow-2xl transition-all duration-300 ${loading ? 'translate-y-0 opacity-100' : '-translate-y-10 opacity-0 pointer-events-none'}`}>
                    <div className="bg-slate-900/90 backdrop-blur-md border border-cyan-500/50 text-cyan-400 font-mono text-sm uppercase tracking-widest flex items-center space-x-3 px-4 py-2 rounded-full shadow-cyan-500/20 shadow-lg">
                        <div className="w-2 h-2 bg-cyan-400 rounded-full animate-ping" />
                        <span>Analyzing Geometry...</span>
                    </div>
                </div>

                {/* Controls */}
                <div className="flex items-center space-x-3">
                    <button onClick={() => document.getElementById('layout-upload').click()} className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md font-semibold text-xs transition-all shadow-lg hover:scale-105 active:scale-95">
                        <Upload className="w-3 h-3" />
                        <span>Upload</span>
                    </button>
                    <input id="layout-upload" type="file" className="hidden" accept=".wkt" onChange={handleUpload} />

                    <button
                        onClick={handleFix}
                        disabled={!analysisData || fixing}
                        className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-md font-semibold text-xs transition-all shadow-lg disabled:opacity-50 disabled:grayscale hover:scale-105 active:scale-95"
                    >
                        {fixing ? <div className="animate-spin w-3 h-3 border-2 border-white border-t-transparent rounded-full" /> : <Check className="w-3 h-3" />}
                        <span>Fix All</span>
                    </button>

                    {/* Export Dropdown */}
                    <div className="relative group">
                        <button disabled={!analysisData} className="flex items-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white rounded-md font-medium text-xs transition-all disabled:opacity-50">
                            <Download className="w-3 h-3" />
                            <span>Export</span>
                        </button>
                        <div className="absolute top-full right-0 mt-2 w-56 bg-slate-800 border border-slate-700 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all transform origin-top-right z-50">
                            <button onClick={downloadReport} className="w-full text-left px-4 py-3 hover:bg-slate-700 text-xs text-slate-300 hover:text-white flex items-center justify-between rounded-t-lg font-bold border-b border-slate-700">
                                <span>📄 Audit Report (.txt)</span>
                                <FileJson className="w-3 h-3 opacity-50" />
                            </button>
                            <button onClick={downloadJson} className="w-full text-left px-4 py-3 hover:bg-slate-700 text-xs text-slate-300 hover:text-white flex items-center justify-between">
                                <span>Map Data (.geojson)</span>
                                <Layers className="w-3 h-3 opacity-50" />
                            </button>
                            <button onClick={downloadWkt} className="w-full text-left px-4 py-3 hover:bg-slate-700 text-xs text-slate-300 hover:text-white flex items-center justify-between rounded-b-lg">
                                <span>Map Data (.wkt)</span>
                                <Type className="w-3 h-3 opacity-50" />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* 3-Column IDE Layout */}
            <div className="flex flex-1 overflow-hidden bg-slate-950">

                {/* 1. Left: Issues Sidebar (20% - approx 250-300px) */}
                <aside className="w-72 flex flex-col border-r border-slate-800 bg-slate-900/50">
                    <div className="h-10 border-b border-slate-800 flex items-center px-4 bg-slate-900">
                        <AlertTriangle className="w-4 h-4 mr-2 text-amber-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest text-slate-400">Issues List</span>
                        <span className="ml-auto bg-slate-800 text-slate-400 text-[10px] px-2 py-0.5 rounded-full">{analysisData?.results?.length || 0}</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
                        {analysisData?.results.map((err, i) => (
                            <div
                                key={i}
                                onClick={() => handleErrorClick(err)}
                                className={`group p-3 rounded-lg border cursor-pointer transition-all ${selectedError?.id === err.id ? 'border-amber-500 bg-slate-800 ring-1 ring-amber-500/50' : 'border-slate-800 hover:border-slate-600 bg-slate-900 hover:bg-slate-800'}`}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <span className="text-[10px] font-mono text-slate-500">Ln {err.line_number || '?'}</span>
                                    <span className="text-[10px] font-bold text-amber-500 uppercase">DANGLE</span>
                                </div>
                                <p className="text-xs text-slate-300 leading-snug truncate">{err.diagnostic_text}</p>
                            </div>
                        ))}
                    </div>
                </aside>

                {/* 2. Middle: Raw Data / Code Editor View (30%) */}
                <div className="flex-1 flex flex-col border-r border-slate-800 bg-[#0d1117] min-w-[300px] max-w-[35%]">
                    <div className="h-10 border-b border-slate-800 flex items-center px-4 bg-slate-900">
                        <Type className="w-4 h-4 mr-2 text-cyan-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest text-slate-400">Source Navigator</span>
                    </div>
                    <div className="flex-1 overflow-auto font-mono text-xs relative custom-scrollbar">
                        <div className="counter-reset-line">
                            {(originalWkt || "").split('\n').map((line, idx) => {
                                const lineNum = idx + 1;
                                const isHighlighted = selectedError?.line_number === lineNum;
                                return (
                                    <div
                                        key={idx}
                                        id={`line-${lineNum}`}
                                        className={`flex hover:bg-slate-800/50 ${isHighlighted ? 'bg-amber-900/30' : ''}`}
                                    >
                                        <span className="w-12 shrink-0 text-right pr-3 select-none text-slate-700 bg-slate-900/30 border-r border-slate-800/50 py-0.5">{lineNum}</span>
                                        <span className={`pl-3 whitespace-pre py-0.5 ${isHighlighted ? 'text-amber-200 font-bold' : 'text-slate-400'}`}>
                                            {line}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* 3. Right: Map Visualizer (Remaining space ~50%) */}
                <main className="flex-1 relative bg-black/20 flex flex-col">
                    <div className="absolute top-4 left-4 z-[400] flex items-center space-x-2 bg-slate-900/90 backdrop-blur-md border border-slate-700 p-1.5 rounded-lg shadow-xl">
                        <button onClick={() => setViewMode('raw')} className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded-md ${viewMode === 'raw' ? 'bg-slate-700 text-white' : 'text-slate-500'}`}>Raw</button>
                        <button onClick={() => setViewMode('fixed')} className={`px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded-md ${viewMode === 'fixed' ? 'text-emerald-400 bg-emerald-900/20' : 'text-slate-500'}`}>Fixed</button>
                        <button onClick={() => setShowMapBackground(!showMapBackground)} className="p-1.5 text-slate-400 hover:text-white"><Eye className="w-4 h-4" /></button>
                    </div>

                    <div className="flex-1 w-full h-full">
                        <MapVisualizer
                            originalGeoJson={viewMode === 'raw' ? analysisData?.original_geojson : null}
                            fixedGeoJson={viewMode === 'fixed' ? analysisData?.fixed_geojson : null}
                            errorPoints={viewMode === 'raw' ? analysisData?.error_points : []}
                            center={selectedError ? [selectedError.coordinate[1], selectedError.coordinate[0]] : null}
                            darkMode={true}
                            showTiles={showMapBackground}
                        />
                    </div>
                </main>
            </div>
        </div>
    );
}
