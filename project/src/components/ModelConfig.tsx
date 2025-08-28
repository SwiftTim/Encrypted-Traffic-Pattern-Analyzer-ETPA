import React, { useState } from 'react';
import { Settings, Brain, Target, Layers, Save } from 'lucide-react';

const ModelConfig: React.FC = () => {
  const [config, setConfig] = useState({
    // Anomaly Detection Settings
    anomalyThreshold: 0.85,
    sensitivityLevel: 'medium',
    lookbackWindow: 24,
    minAnomalyDuration: 5,
    
    // Clustering Settings
    clusteringAlgorithm: 'kmeans',
    numClusters: 5,
    maxIterations: 100,
    
    // Feature Engineering
    enableTimeFeatures: true,
    enableFrequencyFeatures: true,
    enableBurstDetection: true,
    windowSize: 60,
    
    // Real-time Settings
    samplingInterval: 10,
    bufferSize: 1000,
    alertCooldown: 300
  });

  const handleConfigChange = (key: string, value: any) => {
    setConfig(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const saveConfiguration = () => {
    // Save configuration to local storage or API
    localStorage.setItem('etpa_config', JSON.stringify(config));
    console.log('Configuration saved:', config);
  };

  const resetToDefaults = () => {
    // Reset to default values
    setConfig({
      anomalyThreshold: 0.85,
      sensitivityLevel: 'medium',
      lookbackWindow: 24,
      minAnomalyDuration: 5,
      clusteringAlgorithm: 'kmeans',
      numClusters: 5,
      maxIterations: 100,
      enableTimeFeatures: true,
      enableFrequencyFeatures: true,
      enableBurstDetection: true,
      windowSize: 60,
      samplingInterval: 10,
      bufferSize: 1000,
      alertCooldown: 300
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <div className="flex items-center space-x-3 mb-4">
          <Settings className="h-6 w-6 text-blue-400" />
          <h2 className="text-xl font-semibold">Model Configuration</h2>
        </div>
        <p className="text-gray-400">
          Fine-tune the machine learning models and detection parameters for optimal performance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Anomaly Detection Settings */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center space-x-2 mb-4">
            <Target className="h-5 w-5 text-red-400" />
            <h3 className="text-lg font-semibold">Anomaly Detection</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Anomaly Threshold
              </label>
              <div className="flex items-center space-x-4">
                <input
                  type="range"
                  min="0.5"
                  max="0.99"
                  step="0.01"
                  value={config.anomalyThreshold}
                  onChange={(e) => handleConfigChange('anomalyThreshold', parseFloat(e.target.value))}
                  className="flex-1"
                />
                <span className="text-sm text-gray-400 w-12">
                  {(config.anomalyThreshold * 100).toFixed(0)}%
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Higher values = fewer false positives, but may miss subtle anomalies
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Sensitivity Level
              </label>
              <select
                value={config.sensitivityLevel}
                onChange={(e) => handleConfigChange('sensitivityLevel', e.target.value)}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              >
                <option value="low">Low - Detect only major anomalies</option>
                <option value="medium">Medium - Balanced detection</option>
                <option value="high">High - Detect subtle patterns</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Lookback Window (hours)
              </label>
              <input
                type="number"
                min="1"
                max="168"
                value={config.lookbackWindow}
                onChange={(e) => handleConfigChange('lookbackWindow', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Minimum Anomaly Duration (minutes)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={config.minAnomalyDuration}
                onChange={(e) => handleConfigChange('minAnomalyDuration', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>
        </div>

        {/* Clustering Settings */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center space-x-2 mb-4">
            <Layers className="h-5 w-5 text-green-400" />
            <h3 className="text-lg font-semibold">Clustering Analysis</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Clustering Algorithm
              </label>
              <select
                value={config.clusteringAlgorithm}
                onChange={(e) => handleConfigChange('clusteringAlgorithm', e.target.value)}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              >
                <option value="kmeans">K-Means</option>
                <option value="dbscan">DBSCAN</option>
                <option value="hierarchical">Hierarchical</option>
                <option value="isolation_forest">Isolation Forest</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Number of Clusters
              </label>
              <div className="flex items-center space-x-4">
                <input
                  type="range"
                  min="2"
                  max="20"
                  value={config.numClusters}
                  onChange={(e) => handleConfigChange('numClusters', parseInt(e.target.value))}
                  className="flex-1"
                />
                <span className="text-sm text-gray-400 w-8">{config.numClusters}</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Max Iterations
              </label>
              <input
                type="number"
                min="50"
                max="500"
                step="50"
                value={config.maxIterations}
                onChange={(e) => handleConfigChange('maxIterations', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>
        </div>

        {/* Feature Engineering */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center space-x-2 mb-4">
            <Brain className="h-5 w-5 text-purple-400" />
            <h3 className="text-lg font-semibold">Feature Engineering</h3>
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-300">
                Enable Time-based Features
              </label>
              <input
                type="checkbox"
                checked={config.enableTimeFeatures}
                onChange={(e) => handleConfigChange('enableTimeFeatures', e.target.checked)}
                className="rounded"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-300">
                Enable Frequency Analysis
              </label>
              <input
                type="checkbox"
                checked={config.enableFrequencyFeatures}
                onChange={(e) => handleConfigChange('enableFrequencyFeatures', e.target.checked)}
                className="rounded"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-300">
                Enable Burst Detection
              </label>
              <input
                type="checkbox"
                checked={config.enableBurstDetection}
                onChange={(e) => handleConfigChange('enableBurstDetection', e.target.checked)}
                className="rounded"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Analysis Window Size (minutes)
              </label>
              <select
                value={config.windowSize}
                onChange={(e) => handleConfigChange('windowSize', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
                <option value={120}>2 hours</option>
                <option value={240}>4 hours</option>
              </select>
            </div>
          </div>
        </div>

        {/* Real-time Settings */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center space-x-2 mb-4">
            <Activity className="h-5 w-5 text-yellow-400" />
            <h3 className="text-lg font-semibold">Real-time Monitoring</h3>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Sampling Interval (seconds)
              </label>
              <select
                value={config.samplingInterval}
                onChange={(e) => handleConfigChange('samplingInterval', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              >
                <option value={1}>1 second</option>
                <option value={5}>5 seconds</option>
                <option value={10}>10 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>1 minute</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Buffer Size (messages)
              </label>
              <input
                type="number"
                min="100"
                max="10000"
                step="100"
                value={config.bufferSize}
                onChange={(e) => handleConfigChange('bufferSize', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Alert Cooldown (seconds)
              </label>
              <input
                type="number"
                min="60"
                max="3600"
                value={config.alertCooldown}
                onChange={(e) => handleConfigChange('alertCooldown', parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center bg-gray-800 rounded-lg p-6 border border-gray-700">
        <div className="text-sm text-gray-400">
          Configuration changes will be applied to new analysis runs.
        </div>
        <div className="flex space-x-3">
          <button
            onClick={resetToDefaults}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
          >
            Reset to Defaults
          </button>
          <button
            onClick={saveConfiguration}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center space-x-2 transition-colors"
          >
            <Save className="h-4 w-4" />
            <span>Save Configuration</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ModelConfig;