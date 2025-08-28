import React, { useState, useCallback } from 'react';
import { Upload, FileText, Play, Download, Zap } from 'lucide-react';
import { generateSyntheticData } from '../utils/dataGenerator';
import { analyzeTrafficPatterns } from '../utils/mlAnalysis';

interface DataUploadProps {
  setTrafficData: (data: any[]) => void;
  setAnomalies: (anomalies: any[]) => void;
  setIsAnalyzing: (value: boolean) => void;
}

const DataUpload: React.FC<DataUploadProps> = ({ 
  setTrafficData, 
  setAnomalies, 
  setIsAnalyzing 
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      
      // Simulate file processing
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          // In a real application, you would parse CSV/JSON here
          console.log('File uploaded:', file.name, 'Size:', file.size);
          
          // For demo purposes, generate synthetic data based on file
          generateSyntheticData(1000).then(data => {
            setTrafficData(data);
            
            // Run analysis
            const analysis = analyzeTrafficPatterns(data);
            setAnomalies(analysis.anomalies);
          });
        } catch (error) {
          console.error('Error parsing file:', error);
        }
      };
      reader.readAsText(file);
    }
  }, [setTrafficData, setAnomalies]);

  const handleGenerateSampleData = useCallback(async () => {
    setIsGenerating(true);
    setIsAnalyzing(true);
    
    try {
      // Generate synthetic data with various patterns
      const data = await generateSyntheticData(2000);
      setTrafficData(data);
      
      // Simulate analysis delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Run ML analysis
      const analysis = analyzeTrafficPatterns(data);
      setAnomalies(analysis.anomalies);
      
    } catch (error) {
      console.error('Error generating data:', error);
    } finally {
      setIsGenerating(false);
      setIsAnalyzing(false);
    }
  }, [setTrafficData, setAnomalies, setIsAnalyzing]);

  const downloadSampleData = useCallback(() => {
    generateSyntheticData(100).then(data => {
      const csvContent = [
        'timestamp,userId,messageSize,direction,encrypted',
        ...data.map(item => 
          `${item.timestamp},${item.userId},${item.messageSize},${item.direction},${item.encrypted}`
        )
      ].join('\n');
      
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample_traffic_data.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <div className="flex items-center space-x-3 mb-4">
          <Upload className="h-6 w-6 text-blue-400" />
          <h2 className="text-xl font-semibold">Data Upload</h2>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* File Upload */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Upload Traffic Data</h3>
            <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
              <input
                type="file"
                accept=".csv,.json,.pcap"
                onChange={handleFileUpload}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center space-y-2"
              >
                <FileText className="h-12 w-12 text-gray-400" />
                <p className="text-gray-300">Click to upload traffic data</p>
                <p className="text-sm text-gray-500">
                  Supports CSV, JSON, and PCAP files
                </p>
              </label>
            </div>
            
            {uploadedFile && (
              <div className="bg-gray-700 rounded-lg p-3 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <FileText className="h-4 w-4 text-green-400" />
                  <span className="text-sm">{uploadedFile.name}</span>
                </div>
                <span className="text-xs text-gray-400">
                  {(uploadedFile.size / 1024).toFixed(1)} KB
                </span>
              </div>
            )}
          </div>

          {/* Sample Data Generation */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Generate Sample Data</h3>
            <div className="bg-gray-700 rounded-lg p-6 space-y-4">
              <p className="text-gray-300 text-sm">
                Generate synthetic encrypted traffic data for testing and research purposes.
              </p>
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Dataset Size:</span>
                  <span className="text-white">2,000 messages</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Time Range:</span>
                  <span className="text-white">7 days</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Anomaly Rate:</span>
                  <span className="text-white">~5%</span>
                </div>
              </div>

              <button
                onClick={handleGenerateSampleData}
                disabled={isGenerating}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 text-white px-4 py-2 rounded-lg flex items-center justify-center space-x-2 transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Zap className="h-4 w-4 animate-pulse" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>Generate Sample Data</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Data Format Guide */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h3 className="text-lg font-semibold mb-4">Data Format Requirements</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-green-400 mb-2">CSV Format</h4>
            <div className="bg-gray-900 rounded-lg p-4 text-sm font-mono">
              <div className="text-gray-400">timestamp,userId,messageSize,direction</div>
              <div className="text-gray-300">1643723400,user123,245,outbound</div>
              <div className="text-gray-300">1643723401,user456,189,inbound</div>
            </div>
          </div>
          
          <div>
            <h4 className="font-medium text-blue-400 mb-2">JSON Format</h4>
            <div className="bg-gray-900 rounded-lg p-4 text-sm font-mono">
              <div className="text-gray-300">{'{'}</div>
              <div className="text-gray-300 ml-2">"timestamp": 1643723400,</div>
              <div className="text-gray-300 ml-2">"userId": "user123",</div>
              <div className="text-gray-300 ml-2">"messageSize": 245</div>
              <div className="text-gray-300">{'}'}</div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-between items-center">
          <p className="text-gray-400 text-sm">
            Need a sample file to test with? Download our example dataset.
          </p>
          <button
            onClick={downloadSampleData}
            className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Download Sample</span>
          </button>
        </div>
      </div>

      {/* Processing Status */}
      {isGenerating && (
        <div className="bg-gray-800 rounded-lg p-6 border border-blue-500">
          <div className="flex items-center space-x-3 mb-4">
            <Zap className="h-5 w-5 text-blue-400 animate-pulse" />
            <h3 className="text-lg font-medium">Processing Data</h3>
          </div>
          
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span>Generating synthetic traffic patterns...</span>
              <span className="text-blue-400">In Progress</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{ width: '60%' }}></div>
            </div>
            <p className="text-gray-400 text-xs">
              This may take a few moments while we generate realistic metadata patterns and run anomaly detection.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataUpload;