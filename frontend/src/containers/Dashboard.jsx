import React, { useState } from 'react';
import FileUploader from '../components/FileUploader';
import SmartErrorCard from '../components/SmartErrorCard';
import MapVisualizer from '../components/MapVisualizer';
import { ShieldCheck, Layers, Download, Sun, Moon } from 'lucide-react';

export default function Dashboard({ darkMode, toggleTheme }) {
    const [results, setResults] = useState([]);
    const [originalGeoJson, setOriginalGeoJson] = useState(null);
    const [errorPoints, setErrorPoints] = useState([]);
    const [fixedGeoJson, setFixedGeoJson] = useState(null);
    const [mapCenter, setMapCenter] = useState(null);
    const [analyzed, setAnalyzed] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(null);
    const [showMapBackground, setShowMapBackground] = useState(true);

    const handleAnalysisComplete = (data) => {
        if (data.results) {
            setResults(data.results);
            setOriginalGeoJson(data.original_geojson);
            setErrorPoints(data.error_points);
        } else {
            setResults(data);
        }
        setAnalyzed(true);
    };

    const focusError = (coord, idx) => {
        setMapCenter(coord);
        setSelectedIndex(idx);
    };

    const handleDownload = () => {
        const dataToDownload = fixedGeoJson || originalGeoJson;
        if (!dataToDownload) return;
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToDownload, null, 2));
        const anchorNode = document.createElement('a');
        anchorNode.setAttribute("href", dataStr);
        anchorNode.setAttribute("download", fixedGeoJson ? "fixed_map.geojson" : "original_map.geojson");
        document.body.appendChild(anchorNode);
        anchorNode.click();
        anchorNode.remove();
    };

    return (
        <div className="flex flex-col h-screen dark:bg-slate-950 bg-[#F8FAFC] dark:text-slate-100 text-slate-800 overflow-hidden font-sans antialiased transition-colors duration-300">
            {/* Fixed Header - 64px */}
            <header className="h-16 min-h-[64px] dark:bg-slate-900/80 bg-white/80 backdrop-blur-md border-b dark:border-slate-800 border-slate-200 flex items-center justify-between px-6 z-20 shrink-0 transition-colors duration-300">
                <div className="flex items-center space-x-4">
                    <div className="bg-gradient-to-tr from-cyan-500 to-purple-500 p-2 rounded-lg shadow-lg shadow-cyan-500/30">
                        <ShieldCheck className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-sm font-bold tracking-tight dark:text-white text-slate-900 leading-tight">ASCQAA</h1>
                        <span className="text-[10px] text-slate-500 uppercase tracking-widest">Visual QA Command Center</span>
                    </div>
                </div>

                <div className="flex items-center space-x-3">
                    <button
                        onClick={toggleTheme}
                        className="p-2.5 rounded-lg dark:hover:bg-slate-800 hover:bg-slate-100 transition-colors text-slate-500 hover:text-cyan-500"
                        title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    >
                        {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>

                    <button
                        onClick={handleDownload}
                        disabled={!originalGeoJson}
                        className="flex items-center space-x-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-all shadow-lg shadow-cyan-500/20 disabled:shadow-none"
                    >
                        <Download className="w-4 h-4" />
                        <span>Export Report</span>
                    </button>
                </div>
            </header>

            {/* Main Container - calc(100vh - 64px) */}
            <div className="flex flex-1 overflow-hidden" style={{ height: 'calc(100vh - 64px)' }}>
                {/* Left Sidebar - 400px */}
                <aside className="w-[400px] flex flex-col border-r dark:border-slate-800 border-slate-200 dark:bg-slate-900/60 bg-white/60 backdrop-blur-xl shrink-0 transition-colors duration-300">
                    <div className="p-4 border-b dark:border-slate-800 border-slate-200 dark:bg-slate-900/50 bg-white/50">
                        <FileUploader onAnalysisComplete={handleAnalysisComplete} compact={true} />
                    </div>

                    <div className="p-3 border-b dark:border-slate-800 border-slate-200 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Detected Issues</span>
                        <span className="bg-red-500/10 text-red-500 text-[10px] px-2 py-0.5 rounded-full font-bold border border-red-500/20">{results.length}</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                        {!analyzed && (
                            <div className="text-center text-slate-400 mt-16 p-6 border-2 border-dashed dark:border-slate-800 border-slate-300 rounded-xl bg-slate-50/50 dark:bg-slate-900/20">
                                <Layers className="w-10 h-10 mx-auto mb-3 opacity-30 text-cyan-900 dark:text-cyan-400" />
                                <p className="text-xs">Upload a .WKT file<br />to begin analysis</p>
                            </div>
                        )}

                        {results.map((err, idx) => (
                            <div
                                key={idx}
                                onClick={() => focusError(err.coordinate, idx)}
                                className="cursor-pointer"
                            >
                                <SmartErrorCard
                                    error={err}
                                    index={idx}
                                    minimal={true}
                                    isActive={selectedIndex === idx}
                                />
                            </div>
                        ))}
                    </div>
                </aside>

                {/* Right Canvas - Map fills remaining space */}
                <main className="flex-1 relative dark:bg-slate-950 bg-slate-100 h-full w-full transition-colors duration-300">
                    {/* Floating Legend */}
                    <div className="absolute top-4 left-4 z-[400] dark:bg-slate-900/90 bg-white/90 backdrop-blur-md border dark:border-slate-700 border-slate-200 p-3 rounded-lg shadow-2xl transition-all duration-300">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest block">Legend</span>
                            <button
                                onClick={() => setShowMapBackground(!showMapBackground)}
                                className={`text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded cursor-pointer transition-colors ${showMapBackground ? 'bg-cyan-500/20 text-cyan-500' : 'bg-slate-200 dark:bg-slate-800 text-slate-400'}`}
                            >
                                {showMapBackground ? 'Map On' : 'Map Off'}
                            </button>
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center space-x-2">
                                <div className="w-2.5 h-2.5 rounded-full dark:bg-slate-600 bg-slate-400"></div>
                                <span className="text-[10px] dark:text-slate-400 text-slate-600">Original Data</span>
                            </div>
                            <div className="flex items-center space-x-2">
                                <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></div>
                                <span className="text-[10px] text-red-500 font-medium">Dangle Error</span>
                            </div>
                            <div className="flex items-center space-x-2">
                                <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div>
                                <span className="text-[10px] text-green-500 font-medium">AI Fix Applied</span>
                            </div>
                        </div>
                    </div>

                    <MapVisualizer
                        originalGeoJson={originalGeoJson}
                        errorPoints={errorPoints}
                        fixedGeoJson={fixedGeoJson}
                        center={mapCenter}
                        darkMode={darkMode}
                        showTiles={showMapBackground}
                    />
                </main>
            </div>
        </div>
    );
}
