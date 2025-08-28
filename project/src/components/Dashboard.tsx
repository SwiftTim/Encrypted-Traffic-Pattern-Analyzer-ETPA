import React, { useEffect, useState } from 'react';
import { Activity, Users, Clock, AlertTriangle, TrendingUp, Zap } from 'lucide-react';
import TrafficChart from './TrafficChart';
import AnomalyHeatmap from './AnomalyHeatmap';
import RealTimeMonitor from './RealTimeMonitor';
import MetricsCard from './MetricsCard';

interface DashboardProps {
  trafficData: any[];
  anomalies: any[];
  isAnalyzing: boolean;
  setIsAnalyzing: (value: boolean) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ 
  trafficData, 
  anomalies, 
  isAnalyzing, 
  setIsAnalyzing 
}) => {
  const [metrics, setMetrics] = useState({
    totalMessages: 0,
    uniqueUsers: 0,
    avgHourlyActivity: 0,
    anomalyRate: 0,
    peakHour: '00:00',
    suspiciousSpikes: 0
  });

  const [liveData, setLiveData] = useState([]);

  useEffect(() => {
    // Calculate metrics from traffic data
    if (trafficData.length > 0) {
      const totalMessages = trafficData.length;
      const uniqueUsers = new Set(trafficData.map(d => d.userId)).size;
      const hours = new Set(trafficData.map(d => new Date(d.timestamp).getHours()));
      const avgHourlyActivity = Math.round(totalMessages / 24);
      const anomalyRate = ((anomalies.length / totalMessages) * 100).toFixed(1);
      
      // Find peak hour
      const hourCounts = {};
      trafficData.forEach(d => {
        const hour = new Date(d.timestamp).getHours();
        hourCounts[hour] = (hourCounts[hour] || 0) + 1;
      });
      const peakHour = Object.keys(hourCounts).reduce((a, b) => 
        hourCounts[a] > hourCounts[b] ? a : b
      );

      setMetrics({
        totalMessages,
        uniqueUsers,
        avgHourlyActivity,
        anomalyRate: parseFloat(anomalyRate),
        peakHour: `${String(peakHour).padStart(2, '0')}:00`,
        suspiciousSpikes: anomalies.filter(a => a.type === 'spike').length
      });
    }

    // Simulate real-time data
    const interval = setInterval(() => {
      const newDataPoint = {
        timestamp: Date.now(),
        value: Math.floor(Math.random() * 100) + 20,
        anomaly: Math.random() > 0.95
      };
      setLiveData(prev => [...prev.slice(-50), newDataPoint]);
    }, 2000);

    return () => clearInterval(interval);
  }, [trafficData, anomalies]);

  const metricsData = [
    {
      title: 'Total Messages',
      value: metrics.totalMessages.toLocaleString(),
      icon: Activity,
      color: 'blue',
      change: '+12.5%'
    },
    {
      title: 'Unique Users',
      value: metrics.uniqueUsers.toString(),
      icon: Users,
      color: 'green',
      change: '+8.2%'
    },
    {
      title: 'Peak Hour',
      value: metrics.peakHour,
      icon: Clock,
      color: 'yellow',
      change: 'Most active'
    },
    {
      title: 'Anomaly Rate',
      value: `${metrics.anomalyRate}%`,
      icon: AlertTriangle,
      color: metrics.anomalyRate > 5 ? 'red' : 'green',
      change: metrics.anomalyRate > 5 ? 'High' : 'Normal'
    },
    {
      title: 'Avg Hourly',
      value: metrics.avgHourlyActivity.toString(),
      icon: TrendingUp,
      color: 'purple',
      change: 'Messages/hour'
    },
    {
      title: 'Suspicious Spikes',
      value: metrics.suspiciousSpikes.toString(),
      icon: Zap,
      color: 'orange',
      change: 'Detected'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {metricsData.map((metric, index) => (
          <MetricsCard key={index} {...metric} />
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Traffic Pattern Chart */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Traffic Patterns</h3>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span className="text-sm text-gray-400">Message Volume</span>
            </div>
          </div>
          <TrafficChart data={trafficData} />
        </div>

        {/* Real-time Monitor */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Real-time Monitor</h3>
            <div className={`px-2 py-1 rounded-full text-xs ${
              isAnalyzing ? 'bg-green-600 text-green-100' : 'bg-gray-600 text-gray-300'
            }`}>
              {isAnalyzing ? 'Live' : 'Paused'}
            </div>
          </div>
          <RealTimeMonitor data={liveData} isActive={isAnalyzing} />
        </div>
      </div>

      {/* Anomaly Heatmap */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Anomaly Detection Heatmap</h3>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-sm text-gray-400">Normal</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <span className="text-sm text-gray-400">Suspicious</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="text-sm text-gray-400">Anomaly</span>
            </div>
          </div>
        </div>
        <AnomalyHeatmap data={trafficData} anomalies={anomalies} />
      </div>

      {/* Recent Anomalies */}
      {anomalies.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h3 className="text-lg font-semibold mb-4">Recent Anomalies</h3>
          <div className="space-y-3">
            {anomalies.slice(0, 5).map((anomaly, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-700 rounded-lg">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  <div>
                    <p className="font-medium">{anomaly.type} Anomaly Detected</p>
                    <p className="text-sm text-gray-400">
                      {new Date(anomaly.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">Confidence: {anomaly.confidence}%</p>
                  <p className="text-xs text-gray-400">Severity: {anomaly.severity}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;