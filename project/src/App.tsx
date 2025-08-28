import React, { useState, useEffect } from 'react';
import { Shield, Activity, TrendingUp, AlertTriangle, Download, Upload, Settings, Smartphone, Wifi } from 'lucide-react';
import Dashboard from './components/Dashboard';
import DataUpload from './components/DataUpload';
import ModelConfig from './components/ModelConfig';
import Reports from './components/Reports';
import DeviceManager from './components/DeviceManager';
import RealTimeMonitor from './components/RealTimeMonitor';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [trafficData, setTrafficData] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [connectedDevices, setConnectedDevices] = useState([]);
  const [wsConnection, setWsConnection] = useState(null);

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: Activity },
    { id: 'devices', label: 'Devices', icon: Smartphone },
    { id: 'upload', label: 'Data Upload', icon: Upload },
    { id: 'config', label: 'Model Config', icon: Settings },
    { id: 'reports', label: 'Reports', icon: Download },
    { id: 'monitor', label: 'Live Monitor', icon: Wifi },
  ];

  // Initialize WebSocket connection
  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3001');
    
    ws.onopen = () => {
      console.log('WebSocket connected');
      setWsConnection(ws);
      
      // Subscribe to real-time metadata
      ws.send(JSON.stringify({
        type: 'subscribe',
        subscriptionType: 'real_time_metadata'
      }));
    };
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'real_time_metadata':
          setTrafficData(prev => [...prev.slice(-999), message.data]);
          break;
        case 'alert':
          setAnomalies(prev => [...prev, message.data]);
          break;
        case 'devices_updated':
          setConnectedDevices(message.data);
          break;
      }
    };
    
    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setWsConnection(null);
    };
    
    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-500 rounded-xl shadow-sm">
              <Shield className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Encrypted Traffic Pattern Analyzer</h1>
              <p className="text-gray-500 text-sm">Advanced metadata analysis for encrypted communications</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${wsConnection ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm text-gray-600">
                {wsConnection ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
              Privacy-Safe
            </div>
            <div className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
              Metadata Only
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200 px-6">
        <div className="flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-4 px-2 border-b-2 transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600 bg-blue-50 rounded-t-lg'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content */}
      <main className="p-6 bg-gray-50 min-h-screen">
        {activeTab === 'dashboard' && (
          <Dashboard 
            trafficData={trafficData}
            anomalies={anomalies}
            isAnalyzing={isAnalyzing}
            setIsAnalyzing={setIsAnalyzing}
          />
        )}
        {activeTab === 'devices' && (
          <DeviceManager 
            connectedDevices={connectedDevices}
            wsConnection={wsConnection}
          />
        )}
        {activeTab === 'upload' && (
          <DataUpload 
            setTrafficData={setTrafficData}
            setAnomalies={setAnomalies}
            setIsAnalyzing={setIsAnalyzing}
          />
        )}
        {activeTab === 'config' && (
          <ModelConfig />
        )}
        {activeTab === 'reports' && (
          <Reports 
            trafficData={trafficData}
            anomalies={anomalies}
          />
        )}
        {activeTab === 'monitor' && (
          <RealTimeMonitor 
            wsConnection={wsConnection}
            connectedDevices={connectedDevices}
          />
        )}
      </main>
    </div>
  );
}

export default App;