import React, { useCallback, useState } from 'react';
import { Upload, FileCode, CheckCircle, AlertCircle } from 'lucide-react';
import axios from 'axios';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export default function FileUploader({ onAnalysisComplete, compact }) {
    const [dragActive, setDragActive] = useState(false);
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);

    const handleDrag = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    }, []);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const selectedFile = e.dataTransfer.files[0];
            validateAndAnalyze(selectedFile);
        }
    }, []);

    const handleChange = (e) => {
        e.preventDefault();
        if (e.target.files && e.target.files[0]) {
            validateAndAnalyze(e.target.files[0]);
        }
    };

    const validateAndAnalyze = async (selectedFile) => {
        if (!selectedFile.name.endsWith('.wkt')) {
            setError("Only .wkt files are supported");
            return;
        }
        setFile(selectedFile);
        setError(null);
        setUploading(true);

        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            const response = await axios.post('http://localhost:8000/analyze', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            });
            onAnalysisComplete(response.data);
        } catch (err) {
            console.error(err);
            setError("Analysis failed. Ensure backend is running.");
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className={twMerge("w-full mx-auto", compact ? "mb-0" : "max-w-2xl mb-8")}>
            <div
                className={twMerge(
                    "relative flex flex-col items-center justify-center w-full border-2 border-dashed rounded-lg cursor-pointer transition-all duration-300 dark:bg-slate-900/50 bg-white/50 backdrop-blur-sm group",
                    compact ? "h-32" : "h-64",
                    dragActive ? "border-cyan-400 bg-slate-800/80" : "dark:border-slate-600 border-slate-300 hover:border-slate-400 dark:hover:border-slate-500",
                    uploading && "opacity-50 pointer-events-none"
                )}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => document.getElementById('file-upload').click()}
            >
                <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center">
                    {uploading ? (
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mb-2"></div>
                    ) : file ? (
                        <FileCode className={twMerge("text-cyan-400 mb-2", compact ? "w-8 h-8" : "w-12 h-12")} />
                    ) : (
                        <Upload className={twMerge("dark:text-slate-400 text-slate-500 mb-2 group-hover:text-cyan-500 transition-colors", compact ? "w-8 h-8" : "w-12 h-12")} />
                    )}

                    <p className="mb-2 text-sm dark:text-slate-300 text-slate-600">
                        {uploading ? "Processing..." :
                            file ? <span className="text-cyan-500 font-semibold truncate max-w-[200px] block">{file.name}</span> :
                                compact ? <span className="text-xs">Upload .wkt</span> :
                                    <><span className="font-semibold text-cyan-500">Click to upload</span> or drag and drop</>}
                    </p>
                </div>
                <input
                    id="file-upload"
                    type="file"
                    className="hidden"
                    accept=".wkt"
                    onChange={handleChange}
                />
            </div>
        </div>
    );
}
