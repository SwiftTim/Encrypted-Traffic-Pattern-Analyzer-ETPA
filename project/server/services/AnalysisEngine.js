const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');

/**
 * Analysis Engine for ETPA
 * Handles machine learning analysis, anomaly detection, and pattern recognition
 */
class AnalysisEngine extends EventEmitter {
  constructor(dbManager) {
    super();
    this.dbManager = dbManager;
    this.isRunning = false;
    this.realTimeAnalyses = new Map();
    this.analysisInterval = null;
  }

  /**
   * Start the analysis engine
   */
  start() {
    if (this.isRunning) return;
    
    console.log('Starting Analysis Engine...');
    this.isRunning = true;
    
    // Start periodic analysis
    this.analysisInterval = setInterval(() => {
      this.runPeriodicAnalysis();
    }, 60000); // Run every minute
    
    this.emit('started');
  }

  /**
   * Stop the analysis engine
   */
  stop() {
    if (!this.isRunning) return;
    
    console.log('Stopping Analysis Engine...');
    this.isRunning = false;
    
    if (this.analysisInterval) {
      clearInterval(this.analysisInterval);
      this.analysisInterval = null;
    }
    
    // Stop all real-time analyses
    this.realTimeAnalyses.clear();
    
    this.emit('stopped');
  }

  /**
   * Run analysis on metadata
   */
  async runAnalysis(analysisType, metadata, parameters = {}) {
    console.log(`Running ${analysisType} analysis on ${metadata.length} data points`);
    
    switch (analysisType) {
      case 'anomaly_detection':
        return this.runAnomalyDetection(metadata, parameters);
      case 'pattern_analysis':
        return this.runPatternAnalysis(metadata, parameters);
      case 'burst_detection':
        return this.runBurstDetection(metadata, parameters);
      case 'behavioral_analysis':
        return this.runBehavioralAnalysis(metadata, parameters);
      default:
        throw new Error(`Unknown analysis type: ${analysisType}`);
    }
  }

  /**
   * Anomaly Detection Analysis
   */
  runAnomalyDetection(metadata, parameters) {
    const {
      threshold = 0.85,
      window_size = 60,
      sensitivity = 'medium'
    } = parameters;
    
    const anomalies = [];
    const windowMs = window_size * 1000; // Convert to milliseconds
    
    // Statistical analysis
    const packetSizes = metadata.map(m => m.packet_size);
    const avgSize = packetSizes.reduce((a, b) => a + b, 0) / packetSizes.length;
    const stdDev = Math.sqrt(
      packetSizes.reduce((sum, size) => sum + Math.pow(size - avgSize, 2), 0) / packetSizes.length
    );
    
    // Sensitivity multipliers
    const sensitivityMultipliers = { low: 3.0, medium: 2.5, high: 2.0 };
    const multiplier = sensitivityMultipliers[sensitivity] || 2.5;
    const sizeThreshold = avgSize + (multiplier * stdDev);
    
    // Time-based analysis
    const timeWindows = this.createTimeWindows(metadata, windowMs);
    const avgWindowActivity = timeWindows.reduce((sum, window) => sum + window.count, 0) / timeWindows.length;
    const activityThreshold = avgWindowActivity * 3;
    
    // Detect anomalies
    metadata.forEach((item, index) => {
      let anomalyScore = 0;
      let anomalyReasons = [];
      
      // Size anomaly
      if (item.packet_size > sizeThreshold) {
        const sizeScore = Math.min(1, (item.packet_size - sizeThreshold) / sizeThreshold);
        anomalyScore = Math.max(anomalyScore, sizeScore);
        anomalyReasons.push(`Large packet size: ${item.packet_size} bytes`);
      }
      
      // Frequency anomaly
      const window = timeWindows.find(w => 
        item.timestamp >= w.startTime && item.timestamp < w.endTime
      );
      if (window && window.count > activityThreshold) {
        const freqScore = Math.min(1, window.count / activityThreshold - 1);
        anomalyScore = Math.max(anomalyScore, freqScore);
        anomalyReasons.push(`High activity window: ${window.count} packets`);
      }
      
      // Temporal anomaly (off-hours)
      const hour = new Date(item.timestamp).getHours();
      if (hour < 6 || hour > 22) {
        anomalyScore = Math.max(anomalyScore, 0.3);
        anomalyReasons.push(`Off-hours activity at ${hour}:00`);
      }
      
      // Protocol anomaly
      if (item.protocol === 'Unknown' && item.packet_size > avgSize * 2) {
        anomalyScore = Math.max(anomalyScore, 0.4);
        anomalyReasons.push('Unknown protocol with large packet');
      }
      
      if (anomalyScore >= threshold) {
        anomalies.push({
          id: uuidv4(),
          metadataId: item.id,
          timestamp: item.timestamp,
          anomalyScore,
          confidence: Math.min(0.95, 0.6 + anomalyScore * 0.35),
          reasons: anomalyReasons
        });
      }
    });
    
    // Determine overall result
    const maxScore = Math.max(...anomalies.map(a => a.anomalyScore), 0);
    const avgConfidence = anomalies.length > 0 
      ? anomalies.reduce((sum, a) => sum + a.confidence, 0) / anomalies.length 
      : 0;
    
    let severity = 'low';
    if (maxScore > 0.9) severity = 'critical';
    else if (maxScore > 0.7) severity = 'high';
    else if (maxScore > 0.5) severity = 'medium';
    
    return {
      anomalyScore: maxScore,
      anomalyType: 'statistical_anomaly',
      confidence: avgConfidence,
      severity,
      description: `Detected ${anomalies.length} anomalies with max score ${maxScore.toFixed(3)}`,
      anomalies,
      metadataIds: anomalies.map(a => a.metadataId),
      parameters: { threshold, window_size, sensitivity }
    };
  }

  /**
   * Pattern Analysis
   */
  runPatternAnalysis(metadata, parameters) {
    const { cluster_count = 5, time_window = 3600 } = parameters;
    
    // Group by time windows
    const windowMs = time_window * 1000;
    const timeWindows = this.createTimeWindows(metadata, windowMs);
    
    // Extract features for clustering
    const features = timeWindows.map(window => ({
      timestamp: window.startTime,
      messageCount: window.count,
      avgPacketSize: window.totalSize / window.count || 0,
      uniqueDestinations: window.uniqueDestinations,
      encryptedRatio: window.encryptedCount / window.count || 0
    }));
    
    // Simple K-means clustering simulation
    const clusters = this.performKMeansClustering(features, cluster_count);
    
    // Identify patterns
    const patterns = clusters.map((cluster, index) => ({
      id: index,
      name: `Pattern ${index + 1}`,
      size: cluster.points.length,
      characteristics: this.analyzeClusterCharacteristics(cluster),
      anomalyScore: this.calculateClusterAnomalyScore(cluster, features)
    }));
    
    const maxAnomalyScore = Math.max(...patterns.map(p => p.anomalyScore));
    
    return {
      anomalyScore: maxAnomalyScore,
      anomalyType: 'pattern_anomaly',
      confidence: 0.75,
      severity: maxAnomalyScore > 0.7 ? 'high' : maxAnomalyScore > 0.4 ? 'medium' : 'low',
      description: `Identified ${patterns.length} communication patterns`,
      patterns,
      metadataIds: metadata.map(m => m.id),
      parameters: { cluster_count, time_window }
    };
  }

  /**
   * Burst Detection Analysis
   */
  runBurstDetection(metadata, parameters) {
    const { burst_threshold = 10, time_window = 30 } = parameters;
    
    const windowMs = time_window * 1000;
    const bursts = [];
    
    // Sort metadata by timestamp
    const sortedMetadata = [...metadata].sort((a, b) => a.timestamp - b.timestamp);
    
    // Sliding window burst detection
    for (let i = 0; i < sortedMetadata.length; i++) {
      const windowStart = sortedMetadata[i].timestamp;
      const windowEnd = windowStart + windowMs;
      
      const windowData = sortedMetadata.filter(m => 
        m.timestamp >= windowStart && m.timestamp < windowEnd
      );
      
      if (windowData.length >= burst_threshold) {
        // Check if this is a new burst (not overlapping with previous)
        const isNewBurst = bursts.length === 0 || 
          windowStart > bursts[bursts.length - 1].endTime;
        
        if (isNewBurst) {
          bursts.push({
            id: uuidv4(),
            startTime: windowStart,
            endTime: windowEnd,
            messageCount: windowData.length,
            avgPacketSize: windowData.reduce((sum, m) => sum + m.packet_size, 0) / windowData.length,
            devices: [...new Set(windowData.map(m => m.device_id))],
            metadataIds: windowData.map(m => m.id)
          });
        }
      }
    }
    
    // Calculate burst scores
    bursts.forEach(burst => {
      burst.anomalyScore = Math.min(1, burst.messageCount / (burst_threshold * 3));
      burst.confidence = 0.8 + (burst.anomalyScore * 0.15);
    });
    
    const maxScore = Math.max(...bursts.map(b => b.anomalyScore), 0);
    
    return {
      anomalyScore: maxScore,
      anomalyType: 'burst_anomaly',
      confidence: bursts.length > 0 ? Math.max(...bursts.map(b => b.confidence)) : 0,
      severity: maxScore > 0.8 ? 'high' : maxScore > 0.5 ? 'medium' : 'low',
      description: `Detected ${bursts.length} communication bursts`,
      bursts,
      metadataIds: bursts.flatMap(b => b.metadataIds),
      parameters: { burst_threshold, time_window }
    };
  }

  /**
   * Behavioral Analysis
   */
  runBehavioralAnalysis(metadata, parameters) {
    const { baseline_days = 7, deviation_threshold = 2.0 } = parameters;
    
    // Group by device and analyze behavior
    const deviceBehaviors = {};
    
    metadata.forEach(item => {
      if (!deviceBehaviors[item.device_id]) {
        deviceBehaviors[item.device_id] = {
          messages: [],
          hourlyActivity: new Array(24).fill(0),
          dailyActivity: new Array(7).fill(0),
          applicationUsage: {},
          packetSizes: []
        };
      }
      
      const behavior = deviceBehaviors[item.device_id];
      behavior.messages.push(item);
      
      const date = new Date(item.timestamp);
      behavior.hourlyActivity[date.getHours()]++;
      behavior.dailyActivity[date.getDay()]++;
      behavior.packetSizes.push(item.packet_size);
      
      if (item.application) {
        behavior.applicationUsage[item.application] = 
          (behavior.applicationUsage[item.application] || 0) + 1;
      }
    });
    
    // Analyze deviations from baseline
    const behaviorAnomalies = [];
    
    Object.entries(deviceBehaviors).forEach(([deviceId, behavior]) => {
      const anomalies = this.detectBehaviorAnomalies(
        deviceId, 
        behavior, 
        deviation_threshold
      );
      behaviorAnomalies.push(...anomalies);
    });
    
    const maxScore = Math.max(...behaviorAnomalies.map(a => a.anomalyScore), 0);
    
    return {
      anomalyScore: maxScore,
      anomalyType: 'behavioral_anomaly',
      confidence: 0.7,
      severity: maxScore > 0.7 ? 'high' : maxScore > 0.4 ? 'medium' : 'low',
      description: `Analyzed behavior for ${Object.keys(deviceBehaviors).length} devices`,
      behaviorAnomalies,
      deviceBehaviors: Object.keys(deviceBehaviors).map(deviceId => ({
        deviceId,
        messageCount: deviceBehaviors[deviceId].messages.length,
        peakHour: deviceBehaviors[deviceId].hourlyActivity.indexOf(
          Math.max(...deviceBehaviors[deviceId].hourlyActivity)
        ),
        topApplication: Object.entries(deviceBehaviors[deviceId].applicationUsage)
          .sort(([,a], [,b]) => b - a)[0]?.[0] || 'unknown'
      })),
      metadataIds: metadata.map(m => m.id),
      parameters: { baseline_days, deviation_threshold }
    };
  }

  /**
   * Create time windows for analysis
   */
  createTimeWindows(metadata, windowMs) {
    if (metadata.length === 0) return [];
    
    const sortedMetadata = [...metadata].sort((a, b) => a.timestamp - b.timestamp);
    const startTime = sortedMetadata[0].timestamp;
    const endTime = sortedMetadata[sortedMetadata.length - 1].timestamp;
    
    const windows = [];
    
    for (let time = startTime; time < endTime; time += windowMs) {
      const windowEnd = time + windowMs;
      const windowData = sortedMetadata.filter(m => 
        m.timestamp >= time && m.timestamp < windowEnd
      );
      
      if (windowData.length > 0) {
        windows.push({
          startTime: time,
          endTime: windowEnd,
          count: windowData.length,
          totalSize: windowData.reduce((sum, m) => sum + m.packet_size, 0),
          uniqueDestinations: new Set(windowData.map(m => m.destination_ip)).size,
          encryptedCount: windowData.filter(m => m.encrypted).length
        });
      }
    }
    
    return windows;
  }

  /**
   * Simple K-means clustering implementation
   */
  performKMeansClustering(features, k) {
    if (features.length === 0) return [];
    
    // Initialize centroids randomly
    const centroids = [];
    for (let i = 0; i < k; i++) {
      const randomFeature = features[Math.floor(Math.random() * features.length)];
      centroids.push({ ...randomFeature });
    }
    
    let clusters = [];
    let iterations = 0;
    const maxIterations = 100;
    
    while (iterations < maxIterations) {
      // Assign points to clusters
      clusters = centroids.map(() => ({ points: [], centroid: null }));
      
      features.forEach(feature => {
        let minDistance = Infinity;
        let closestCluster = 0;
        
        centroids.forEach((centroid, index) => {
          const distance = this.calculateEuclideanDistance(feature, centroid);
          if (distance < minDistance) {
            minDistance = distance;
            closestCluster = index;
          }
        });
        
        clusters[closestCluster].points.push(feature);
      });
      
      // Update centroids
      let centroidsChanged = false;
      clusters.forEach((cluster, index) => {
        if (cluster.points.length > 0) {
          const newCentroid = this.calculateCentroid(cluster.points);
          if (this.calculateEuclideanDistance(centroids[index], newCentroid) > 0.001) {
            centroidsChanged = true;
          }
          centroids[index] = newCentroid;
          cluster.centroid = newCentroid;
        }
      });
      
      if (!centroidsChanged) break;
      iterations++;
    }
    
    return clusters.filter(cluster => cluster.points.length > 0);
  }

  /**
   * Calculate Euclidean distance between two feature vectors
   */
  calculateEuclideanDistance(a, b) {
    const keys = ['messageCount', 'avgPacketSize', 'uniqueDestinations', 'encryptedRatio'];
    return Math.sqrt(
      keys.reduce((sum, key) => sum + Math.pow((a[key] || 0) - (b[key] || 0), 2), 0)
    );
  }

  /**
   * Calculate centroid of a cluster
   */
  calculateCentroid(points) {
    const keys = ['messageCount', 'avgPacketSize', 'uniqueDestinations', 'encryptedRatio'];
    const centroid = {};
    
    keys.forEach(key => {
      centroid[key] = points.reduce((sum, point) => sum + (point[key] || 0), 0) / points.length;
    });
    
    return centroid;
  }

  /**
   * Analyze cluster characteristics
   */
  analyzeClusterCharacteristics(cluster) {
    const points = cluster.points;
    if (points.length === 0) return {};
    
    return {
      avgMessageCount: points.reduce((sum, p) => sum + p.messageCount, 0) / points.length,
      avgPacketSize: points.reduce((sum, p) => sum + p.avgPacketSize, 0) / points.length,
      avgUniqueDestinations: points.reduce((sum, p) => sum + p.uniqueDestinations, 0) / points.length,
      avgEncryptedRatio: points.reduce((sum, p) => sum + p.encryptedRatio, 0) / points.length
    };
  }

  /**
   * Calculate cluster anomaly score
   */
  calculateClusterAnomalyScore(cluster, allFeatures) {
    const characteristics = this.analyzeClusterCharacteristics(cluster);
    const globalAvg = this.analyzeClusterCharacteristics({ points: allFeatures });
    
    // Calculate deviation from global average
    let deviationScore = 0;
    const keys = ['avgMessageCount', 'avgPacketSize', 'avgUniqueDestinations'];
    
    keys.forEach(key => {
      const deviation = Math.abs(characteristics[key] - globalAvg[key]) / (globalAvg[key] || 1);
      deviationScore = Math.max(deviationScore, Math.min(1, deviation));
    });
    
    return deviationScore;
  }

  /**
   * Detect behavior anomalies for a device
   */
  detectBehaviorAnomalies(deviceId, behavior, threshold) {
    const anomalies = [];
    
    // Analyze hourly activity patterns
    const avgHourlyActivity = behavior.hourlyActivity.reduce((a, b) => a + b, 0) / 24;
    const hourlyStdDev = Math.sqrt(
      behavior.hourlyActivity.reduce((sum, count) => sum + Math.pow(count - avgHourlyActivity, 2), 0) / 24
    );
    
    behavior.hourlyActivity.forEach((count, hour) => {
      if (count > avgHourlyActivity + (threshold * hourlyStdDev)) {
        anomalies.push({
          id: uuidv4(),
          deviceId,
          type: 'unusual_hourly_activity',
          hour,
          count,
          expected: avgHourlyActivity,
          anomalyScore: Math.min(1, (count - avgHourlyActivity) / (threshold * hourlyStdDev)),
          confidence: 0.7
        });
      }
    });
    
    // Analyze packet size patterns
    const avgPacketSize = behavior.packetSizes.reduce((a, b) => a + b, 0) / behavior.packetSizes.length;
    const packetSizeStdDev = Math.sqrt(
      behavior.packetSizes.reduce((sum, size) => sum + Math.pow(size - avgPacketSize, 2), 0) / behavior.packetSizes.length
    );
    
    const largeSizes = behavior.packetSizes.filter(size => 
      size > avgPacketSize + (threshold * packetSizeStdDev)
    );
    
    if (largeSizes.length > behavior.packetSizes.length * 0.1) {
      anomalies.push({
        id: uuidv4(),
        deviceId,
        type: 'unusual_packet_sizes',
        count: largeSizes.length,
        percentage: (largeSizes.length / behavior.packetSizes.length) * 100,
        anomalyScore: Math.min(1, largeSizes.length / (behavior.packetSizes.length * 0.1)),
        confidence: 0.8
      });
    }
    
    return anomalies;
  }

  /**
   * Start real-time analysis
   */
  startRealTimeAnalysis(analysisId, config) {
    this.realTimeAnalyses.set(analysisId, {
      ...config,
      startTime: Date.now(),
      buffer: [],
      lastAnalysis: Date.now()
    });
    
    console.log(`Started real-time analysis: ${analysisId}`);
  }

  /**
   * Stop real-time analysis
   */
  stopRealTimeAnalysis(analysisId) {
    this.realTimeAnalyses.delete(analysisId);
    console.log(`Stopped real-time analysis: ${analysisId}`);
  }

  /**
   * Process real-time metadata
   */
  processRealTimeMetadata(metadata) {
    this.realTimeAnalyses.forEach((analysis, analysisId) => {
      if (!analysis.deviceId || metadata.device_id === analysis.deviceId) {
        analysis.buffer.push(metadata);
        
        // Run analysis if buffer is full or enough time has passed
        const now = Date.now();
        if (analysis.buffer.length >= 100 || now - analysis.lastAnalysis > 30000) {
          this.runRealTimeAnalysisStep(analysisId, analysis);
        }
      }
    });
  }

  /**
   * Run a step of real-time analysis
   */
  async runRealTimeAnalysisStep(analysisId, analysis) {
    if (analysis.buffer.length === 0) return;
    
    try {
      const result = await this.runAnalysis(
        analysis.analysisType,
        analysis.buffer,
        analysis.parameters
      );
      
      // Emit real-time result
      this.emit('realTimeResult', {
        analysisId,
        result,
        timestamp: Date.now()
      });
      
      // Clear buffer and update timestamp
      analysis.buffer = [];
      analysis.lastAnalysis = Date.now();
      
    } catch (error) {
      console.error(`Real-time analysis error for ${analysisId}:`, error);
    }
  }

  /**
   * Run periodic analysis on recent data
   */
  async runPeriodicAnalysis() {
    if (!this.isRunning) return;
    
    try {
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      
      // Get recent metadata
      const recentMetadata = await this.dbManager.getMetadataByTimeRange(oneHourAgo, now);
      
      if (recentMetadata.length > 0) {
        // Run basic anomaly detection
        const result = await this.runAnalysis('anomaly_detection', recentMetadata);
        
        // Create alerts for high-severity anomalies
        if (result.severity === 'high' || result.severity === 'critical') {
          // This would trigger alert creation
          this.emit('anomalyDetected', {
            severity: result.severity,
            description: result.description,
            anomalyScore: result.anomalyScore,
            timestamp: now
          });
        }
      }
    } catch (error) {
      console.error('Periodic analysis error:', error);
    }
  }
}

module.exports = AnalysisEngine;