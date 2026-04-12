'use client';

import { useState, useEffect } from 'react';

interface Model {
  id: string;
  endpoint: string;
  costPerSec: number;
  maxDuration: number;
  description: string;
}

interface VideoModelSelectorProps {
  selectedModel: string;
  onModelChange: (model: string) => void;
  duration: number;
  className?: string;
}

export default function VideoModelSelector({
  selectedModel,
  onModelChange,
  duration,
  className = '',
}: VideoModelSelectorProps) {
  const [models, setModels] = useState<Model[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchModels = async () => {
      try {
        const res = await fetch('/api/generate-video-fal');
        const data = await res.json();
        if (data.models) {
          setModels(data.models);
        }
      } catch (err) {
        console.error('Failed to load video models:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchModels();
  }, []);

  const currentModel = models.find(m => m.id === selectedModel);
  const estimatedCost = currentModel ? currentModel.costPerSec * duration : 0;

  if (loading) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="h-8 bg-gray-700 rounded animate-pulse flex-1" />
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-gray-300">Video Model</label>

        <div className="relative">
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-left flex items-center justify-between hover:border-gray-600 transition-colors"
            style={{ color: currentModel ? '#06d6a0' : '#9ca3af' }}
          >
            <span>{currentModel?.id || 'Select model...'}</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {isOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-700 rounded shadow-lg z-10">
              {models.map(model => {
                const cost = model.costPerSec * duration;
                const isCheaper = !currentModel || model.costPerSec < currentModel.costPerSec;

                return (
                  <button
                    key={model.id}
                    onClick={() => {
                      onModelChange(model.id);
                      setIsOpen(false);
                    }}
                    className="w-full px-3 py-2.5 text-left hover:bg-gray-700 transition-colors border-b border-gray-700 last:border-b-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div
                          className="text-sm font-semibold flex items-center gap-2"
                          style={{ color: '#06d6a0' }}
                        >
                          {model.id}
                          {isCheaper && model.id !== currentModel?.id && (
                            <span className="text-xs px-1.5 py-0.5 bg-green-900 text-green-400 rounded">
                              Cheaper
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{model.description}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Max {model.maxDuration}s • ${cost.toFixed(2)} for {duration}s
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cost summary */}
        <div className="flex items-center justify-between px-2 py-1.5 bg-gray-900 rounded text-xs">
          <span className="text-gray-400">Estimated cost:</span>
          <span style={{ color: '#00b4d8', fontWeight: 'bold' }}>
            ${estimatedCost.toFixed(2)}
          </span>
        </div>

        {/* Duration warning */}
        {currentModel && duration > currentModel.maxDuration && (
          <div className="px-2 py-1.5 bg-red-900 bg-opacity-30 border border-red-700 border-opacity-50 rounded text-xs text-red-300">
            ⚠ Duration exceeds {currentModel.id} max ({currentModel.maxDuration}s)
          </div>
        )}
      </div>
    </div>
  );
}
