import React, { useState, useEffect } from 'react';
import { Smartphone, Wifi, Battery, Signal, Settings, Play, Pause, Trash2, RefreshCw } from 'lucide-react';

interface Device {
  id: string;
  name: string;
  platform: 'ios' | 'android';
  model: string;
  version: string;
  ipAddress?: string;
  isConnected: boolean;
  lastSeen: number;
  capabilities: string[];
  batteryLevel?: number;
  signalStrength?: number;
}

interface DeviceManagerProps {
  connectedDevices: Device[];
  wsConnection: WebSocket | null;
}

const DeviceManager: React.FC<DeviceManagerProps> = ({ connectedDevices, wsConnection }) => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [monitoringDevices, setMonitoringDevices] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Fetch devices from API
    fetchDevices();
  }, []);

  useEffect(() => {
    setDevices(connectedDevices);
  }, [connectedDevices]);

  const fetchDevices = async () => {
    try {
      const response = await fetch('/api/devices');
      const deviceData = await response.json();
      setDevices(deviceData);
    } catch (error) {
      console.error('Failed to fetch devices:', error);
    }
  };

  const startDeviceScan = async () => {
    setIsScanning(true);
    
    // Simulate device discovery
    setTimeout(() => {
      setIsScanning(false);
      fetchDevices();
    }, 3000);
  };

  const startMonitoring = async (deviceId: string) => {
    try {
      const response = await fetch(`/api/devices/${deviceId}/monitor`, {
        method: 'POST'
      });
      
      if (response.ok) {
        setMonitoringDevices(prev => new Set([...prev, deviceId]));
        
        // Send WebSocket message to start real-time monitoring
        if (wsConnection) {
          wsConnection.send(JSON.stringify({
            type: 'start_device_monitoring',
            deviceId
          }));
        }
      }
    } catch (error) {
      console.error('Failed to start monitoring:', error);
    }
  };

  const stopMonitoring = async (deviceId: string) => {
    try {
      const response = await fetch(`/api/devices/${deviceId}/stop-monitor`, {
        method: 'POST'
      });
      
      if (response.ok) {
        setMonitoringDevices(prev => {
          const newSet = new Set(prev);
          newSet.delete(deviceId);
          return newSet;
        });
        
        if (wsConnection) {
          wsConnection.send(JSON.stringify({
            type: 'stop_device_monitoring',
            deviceId
          }));
        }
      }
    } catch (error) {
      console.error('Failed to stop monitoring:', error);
    }
  };

  const removeDevice = async (deviceId: string) => {
    try {
      const response = await fetch(`/api/devices/${deviceId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setDevices(prev => prev.filter(d => d.id !== deviceId));
        setMonitoringDevices(prev => {
          const newSet = new Set(prev);
          newSet.delete(deviceId);
          return newSet;
        });
      }
    } catch (error) {
      console.error('Failed to remove device:', error);
    }
  };

  const getPlatformIcon = (platform: string) => {
    return platform === 'ios' ? '📱' : '🤖';
  };

  const getConnectionStatus = (device: Device) => {
    if (!device.isConnected) return { color: 'text-red-500', text: 'Disconnected' };
    if (monitoringDevices.has(device.id)) return { color: 'text-green-500', text: 'Monitoring' };
    return { color: 'text-yellow-500', text: 'Connected' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-500 rounded-xl">
              <Smartphone className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Device Manager</h2>
              <p className="text-gray-500">Discover and monitor mobile devices for traffic analysis</p>
            </div>
          </div>
          <button
            onClick={startDeviceScan}
            disabled={isScanning}
            className="flex items-center space-x-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white rounded-lg transition-colors"
          >
            <RefreshCw className={`h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning...' : 'Scan Devices'}</span>
          </button>
        </div>
      </div>

      {/* Device Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {devices.map((device) => {
          const status = getConnectionStatus(device);
          const isMonitoring = monitoringDevices.has(device.id);
          
          return (
            <div
              key={device.id}
              className={`bg-white rounded-xl p-6 border-2 transition-all cursor-pointer hover:shadow-md ${
                selectedDevice === device.id 
                  ? 'border-blue-500 shadow-lg' 
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => setSelectedDevice(device.id)}
            >
              {/* Device Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="text-2xl">{getPlatformIcon(device.platform)}</div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{device.name}</h3>
                    <p className="text-sm text-gray-500">{device.model}</p>
                  </div>
                </div>
                <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                  device.isConnected 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {status.text}
                </div>
              </div>

              {/* Device Info */}
              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Platform:</span>
                  <span className="text-gray-900 capitalize">{device.platform} {device.version}</span>
                </div>
                {device.ipAddress && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">IP Address:</span>
                    <span className="text-gray-900 font-mono">{device.ipAddress}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Last Seen:</span>
                  <span className="text-gray-900">
                    {new Date(device.lastSeen).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {/* Capabilities */}
              <div className="mb-4">
                <p className="text-sm text-gray-500 mb-2">Capabilities:</p>
                <div className="flex flex-wrap gap-1">
                  {device.capabilities.map((capability) => (
                    <span
                      key={capability}
                      className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs"
                    >
                      {capability.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              </div>

              {/* Status Indicators */}
              {device.isConnected && (
                <div className="flex items-center space-x-4 mb-4">
                  {device.batteryLevel && (
                    <div className="flex items-center space-x-1">
                      <Battery className="h-4 w-4 text-gray-500" />
                      <span className="text-sm text-gray-600">{device.batteryLevel}%</span>
                    </div>
                  )}
                  {device.signalStrength && (
                    <div className="flex items-center space-x-1">
                      <Signal className="h-4 w-4 text-gray-500" />
                      <span className="text-sm text-gray-600">{device.signalStrength}%</span>
                    </div>
                  )}
                  <div className="flex items-center space-x-1">
                    <Wifi className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Connected</span>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-2">
                {device.isConnected && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      isMonitoring ? stopMonitoring(device.id) : startMonitoring(device.id);
                    }}
                    className={`flex items-center space-x-1 px-3 py-1 rounded-lg text-sm transition-colors ${
                      isMonitoring
                        ? 'bg-red-100 text-red-700 hover:bg-red-200'
                        : 'bg-green-100 text-green-700 hover:bg-green-200'
                    }`}
                  >
                    {isMonitoring ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    <span>{isMonitoring ? 'Stop' : 'Monitor'}</span>
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    // Open device settings
                  }}
                  className="flex items-center space-x-1 px-3 py-1 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-sm transition-colors"
                >
                  <Settings className="h-3 w-3" />
                  <span>Settings</span>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeDevice(device.id);
                  }}
                  className="flex items-center space-x-1 px-3 py-1 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg text-sm transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {devices.length === 0 && !isScanning && (
        <div className="bg-white rounded-xl p-12 border border-gray-200 text-center">
          <Smartphone className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Devices Found</h3>
          <p className="text-gray-500 mb-6">
            Connect your mobile devices via USB and ensure they're trusted to begin monitoring.
          </p>
          <button
            onClick={startDeviceScan}
            className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            Scan for Devices
          </button>
        </div>
      )}

      {/* Device Details Panel */}
      {selectedDevice && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Device Details</h3>
          {/* Add detailed device information and controls here */}
        </div>
      )}
    </div>
  );
};

export default DeviceManager;