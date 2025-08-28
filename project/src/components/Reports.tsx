import React, { useState } from 'react';
import { Download, FileText, BarChart, Calendar, Filter, Share2 } from 'lucide-react';

interface ReportsProps {
  trafficData: any[];
  anomalies: any[];
}

const Reports: React.FC<ReportsProps> = ({ trafficData, anomalies }) => {
  const [selectedReport, setSelectedReport] = useState('summary');
  const [dateRange, setDateRange] = useState('7d');
  const [reportFormat, setReportFormat] = useState('pdf');

  const reportTypes = [
    { id: 'summary', name: 'Executive Summary', icon: FileText },
    { id: 'detailed', name: 'Detailed Analysis', icon: BarChart },
    { id: 'anomalies', name: 'Anomaly Report', icon: Filter },
    { id: 'trends', name: 'Trend Analysis', icon: Calendar }
  ];

  const generateReport = (type: string) => {
    const reportData = {
      timestamp: new Date().toISOString(),
      type,
      dateRange,
      format: reportFormat,
      dataPoints: trafficData.length,
      anomaliesDetected: anomalies.length,
      summary: generateSummary()
    };

    const content = formatReportContent(reportData);
    downloadReport(content, type);
  };

  const generateSummary = () => {
    if (trafficData.length === 0) return null;

    const totalMessages = trafficData.length;
    const uniqueUsers = new Set(trafficData.map(d => d.userId)).size;
    const anomalyRate = ((anomalies.length / totalMessages) * 100).toFixed(2);
    
    // Calculate peak hours
    const hourCounts = {};
    trafficData.forEach(d => {
      const hour = new Date(d.timestamp).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    const peakHour = Object.keys(hourCounts).reduce((a, b) => 
      hourCounts[a] > hourCounts[b] ? a : b
    );

    return {
      totalMessages,
      uniqueUsers,
      anomalyRate,
      peakHour: `${String(peakHour).padStart(2, '0')}:00`,
      avgMessageSize: Math.round(trafficData.reduce((sum, d) => sum + d.messageSize, 0) / totalMessages),
      timeSpan: getTimeSpan(trafficData)
    };
  };

  const getTimeSpan = (data: any[]) => {
    if (data.length === 0) return 'N/A';
    const timestamps = data.map(d => new Date(d.timestamp).getTime());
    const start = new Date(Math.min(...timestamps));
    const end = new Date(Math.max(...timestamps));
    const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return `${days} day${days !== 1 ? 's' : ''}`;
  };

  const formatReportContent = (data: any) => {
    const summary = data.summary;
    
    if (data.format === 'json') {
      return JSON.stringify(data, null, 2);
    }

    // Generate markdown content
    const markdown = `# ETPA Analysis Report

**Generated:** ${new Date(data.timestamp).toLocaleString()}
**Report Type:** ${reportTypes.find(r => r.id === data.type)?.name}
**Date Range:** ${data.dateRange}

## Executive Summary

- **Total Messages Analyzed:** ${summary?.totalMessages.toLocaleString() || 'N/A'}
- **Unique Users:** ${summary?.uniqueUsers || 'N/A'}
- **Anomaly Detection Rate:** ${summary?.anomalyRate}%
- **Peak Activity Hour:** ${summary?.peakHour || 'N/A'}
- **Average Message Size:** ${summary?.avgMessageSize || 'N/A'} bytes
- **Analysis Time Span:** ${summary?.timeSpan || 'N/A'}

## Key Findings

### Traffic Patterns
- Peak activity occurs around ${summary?.peakHour || 'N/A'}
- ${summary?.totalMessages || 0} total messages across ${summary?.uniqueUsers || 0} unique users
- Average message size: ${summary?.avgMessageSize || 'N/A'} bytes

### Anomaly Detection
- ${anomalies.length} anomalies detected (${summary?.anomalyRate}% rate)
- Most common anomaly types: ${getTopAnomalyTypes()}

### Security Assessment
- Privacy-safe analysis (metadata only)
- No content decryption attempted
- Behavioral pattern analysis focused

## Methodology

This analysis was performed using the Encrypted Traffic Pattern Analyzer (ETPA) system, which employs:
- Machine learning-based anomaly detection
- Time-series analysis for pattern recognition
- Clustering algorithms for user behavior classification
- Statistical analysis for baseline establishment

## Recommendations

${generateRecommendations()}

---
*This report was generated automatically by ETPA. All analysis is performed on metadata only, ensuring privacy and security.*`;

    return markdown;
  };

  const getTopAnomalyTypes = () => {
    if (anomalies.length === 0) return 'None detected';
    
    const types = {};
    anomalies.forEach(a => {
      types[a.type] = (types[a.type] || 0) + 1;
    });
    
    return Object.entries(types)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([type, count]) => `${type} (${count})`)
      .join(', ');
  };

  const generateRecommendations = () => {
    const summary = generateSummary();
    if (!summary) return 'No data available for recommendations.';

    const recommendations = [];
    
    if (parseFloat(summary.anomalyRate) > 10) {
      recommendations.push('• High anomaly rate detected - consider reviewing security protocols');
    }
    
    if (summary.uniqueUsers < 10 && summary.totalMessages > 1000) {
      recommendations.push('• High message volume from few users - monitor for unusual activity patterns');
    }
    
    const peakHour = parseInt(summary.peakHour.split(':')[0]);
    if (peakHour < 6 || peakHour > 22) {
      recommendations.push('• Unusual peak activity hours detected - investigate off-hours communication patterns');
    }
    
    if (recommendations.length === 0) {
      recommendations.push('• Traffic patterns appear normal - continue regular monitoring');
    }
    
    return recommendations.join('\n');
  };

  const downloadReport = (content: string, type: string) => {
    const filename = `etpa_report_${type}_${Date.now()}.${reportFormat === 'pdf' ? 'md' : reportFormat}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareReport = () => {
    const reportData = generateSummary();
    if (navigator.share) {
      navigator.share({
        title: 'ETPA Analysis Report',
        text: `Traffic Analysis: ${reportData?.totalMessages} messages, ${reportData?.anomalyRate}% anomaly rate`,
        url: window.location.href
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Download className="h-6 w-6 text-blue-400" />
            <div>
              <h2 className="text-xl font-semibold">Reports & Analytics</h2>
              <p className="text-gray-400">Generate comprehensive analysis reports</p>
            </div>
          </div>
          <button
            onClick={shareReport}
            className="flex items-center space-x-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
          >
            <Share2 className="h-4 w-4" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Report Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h3 className="text-lg font-semibold mb-4">Report Type</h3>
          <div className="space-y-2">
            {reportTypes.map((report) => {
              const Icon = report.icon;
              return (
                <button
                  key={report.id}
                  onClick={() => setSelectedReport(report.id)}
                  className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-colors ${
                    selectedReport === report.id
                      ? 'bg-blue-600 text-blue-100'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{report.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h3 className="text-lg font-semibold mb-4">Date Range</h3>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white mb-4"
          >
            <option value="1d">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="custom">Custom Range</option>
          </select>

          <h3 className="text-lg font-semibold mb-4">Format</h3>
          <select
            value={reportFormat}
            onChange={(e) => setReportFormat(e.target.value)}
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
          >
            <option value="pdf">PDF Report</option>
            <option value="json">JSON Data</option>
            <option value="csv">CSV Export</option>
            <option value="md">Markdown</option>
          </select>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h3 className="text-lg font-semibold mb-4">Current Dataset</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-400">Messages:</span>
              <span className="text-white">{trafficData.length.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Anomalies:</span>
              <span className="text-white">{anomalies.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Users:</span>
              <span className="text-white">
                {trafficData.length > 0 ? new Set(trafficData.map(d => d.userId)).size : 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Report Preview */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h3 className="text-lg font-semibold mb-4">Report Preview</h3>
        {trafficData.length > 0 ? (
          <div className="bg-gray-900 rounded-lg p-4 text-sm font-mono max-h-96 overflow-auto">
            <pre className="text-gray-300 whitespace-pre-wrap">
              {formatReportContent({
                timestamp: new Date().toISOString(),
                type: selectedReport,
                dateRange,
                format: reportFormat,
                dataPoints: trafficData.length,
                anomaliesDetected: anomalies.length,
                summary: generateSummary()
              }).substring(0, 1000)}...
            </pre>
          </div>
        ) : (
          <div className="bg-gray-900 rounded-lg p-8 text-center">
            <FileText className="h-12 w-12 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400">No data available for report generation</p>
            <p className="text-gray-500 text-sm mt-2">Upload data or generate sample data first</p>
          </div>
        )}
      </div>

      {/* Generate Button */}
      <div className="flex justify-end">
        <button
          onClick={() => generateReport(selectedReport)}
          disabled={trafficData.length === 0}
          className="flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Generate Report</span>
        </button>
      </div>
    </div>
  );
};

export default Reports;