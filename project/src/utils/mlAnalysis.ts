// Machine Learning Analysis Utilities
export interface AnalysisResult {
  anomalies: any[];
  clusters: any[];
  patterns: any[];
  metrics: {
    totalMessages: number;
    anomalyRate: number;
    avgMessageSize: number;
    peakHours: number[];
    userBehaviorScores: { [userId: string]: number };
  };
}

export const analyzeTrafficPatterns = (data: any[]): AnalysisResult => {
  if (data.length === 0) {
    return {
      anomalies: [],
      clusters: [],
      patterns: [],
      metrics: {
        totalMessages: 0,
        anomalyRate: 0,
        avgMessageSize: 0,
        peakHours: [],
        userBehaviorScores: {}
      }
    };
  }

  const anomalies = detectAnomalies(data);
  const clusters = performClustering(data);
  const patterns = identifyPatterns(data);
  const metrics = calculateMetrics(data, anomalies);

  return {
    anomalies,
    clusters,
    patterns,
    metrics
  };
};

const detectAnomalies = (data: any[]): any[] => {
  const anomalies = [];
  
  // Statistical analysis for message sizes
  const sizes = data.map(d => d.messageSize);
  const avgSize = sizes.reduce((a, b) => a + b, 0) / sizes.length;
  const stdDev = Math.sqrt(
    sizes.reduce((sum, size) => sum + Math.pow(size - avgSize, 2), 0) / sizes.length
  );
  const sizeThreshold = avgSize + (2.5 * stdDev); // 2.5 standard deviations
  
  // Time-based analysis
  const hourlyActivity = {};
  data.forEach(item => {
    const hour = new Date(item.timestamp).getHours();
    hourlyActivity[hour] = (hourlyActivity[hour] || 0) + 1;
  });
  
  const avgHourlyActivity = Object.values(hourlyActivity).reduce((a: number, b: number) => a + b, 0) / 24;
  
  data.forEach((item, index) => {
    const hour = new Date(item.timestamp).getHours();
    
    // Large message anomaly
    if (item.messageSize > sizeThreshold) {
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: item.timestamp,
        type: 'size_anomaly',
        severity: item.messageSize > sizeThreshold * 2 ? 'high' : 'medium',
        confidence: Math.min(0.95, 0.7 + (item.messageSize - sizeThreshold) / sizeThreshold),
        description: `Message size ${item.messageSize} bytes exceeds normal range`,
        messageId: item.id,
        value: item.messageSize,
        threshold: sizeThreshold
      });
    }
    
    // Frequency anomaly
    if (hourlyActivity[hour] > avgHourlyActivity * 3) {
      if (Math.random() < 0.3) { // Avoid too many similar anomalies
        anomalies.push({
          id: `anomaly_${anomalies.length}`,
          timestamp: item.timestamp,
          type: 'frequency_anomaly',
          severity: 'medium',
          confidence: 0.8,
          description: `High activity during hour ${hour}: ${hourlyActivity[hour]} messages`,
          messageId: item.id,
          value: hourlyActivity[hour],
          threshold: avgHourlyActivity * 3
        });
      }
    }
    
    // Burst detection
    if (index > 0) {
      const timeDiff = item.timestamp - data[index - 1].timestamp;
      if (timeDiff < 5000 && item.userId === data[index - 1].userId) { // Same user within 5 seconds
        let burstCount = 1;
        for (let i = index + 1; i < data.length && i < index + 10; i++) {
          if (data[i].timestamp - item.timestamp < 30000 && data[i].userId === item.userId) {
            burstCount++;
          } else {
            break;
          }
        }
        
        if (burstCount >= 5) {
          anomalies.push({
            id: `anomaly_${anomalies.length}`,
            timestamp: item.timestamp,
            type: 'burst_pattern',
            severity: burstCount > 8 ? 'high' : 'medium',
            confidence: Math.min(0.95, 0.6 + (burstCount * 0.05)),
            description: `Message burst detected: ${burstCount} messages in 30 seconds`,
            messageId: item.id,
            value: burstCount,
            threshold: 5
          });
        }
      }
    }
    
    // Off-hours anomaly
    if ((hour < 6 || hour > 22) && Math.random() < 0.2) {
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: item.timestamp,
        type: 'temporal_anomaly',
        severity: 'low',
        confidence: 0.65 + Math.random() * 0.2,
        description: `Off-hours activity at ${hour}:00`,
        messageId: item.id,
        value: hour,
        threshold: null
      });
    }
  });
  
  // User behavior anomalies
  const userStats = {};
  data.forEach(item => {
    if (!userStats[item.userId]) {
      userStats[item.userId] = {
        count: 0,
        totalSize: 0,
        hours: new Set(),
        lastSeen: 0
      };
    }
    userStats[item.userId].count++;
    userStats[item.userId].totalSize += item.messageSize;
    userStats[item.userId].hours.add(new Date(item.timestamp).getHours());
    userStats[item.userId].lastSeen = Math.max(userStats[item.userId].lastSeen, item.timestamp);
  });
  
  Object.entries(userStats).forEach(([userId, stats]: [string, any]) => {
    const avgUserSize = stats.totalSize / stats.count;
    
    // Anomalous user behavior
    if (stats.count > avgHourlyActivity * 24 * 0.3) { // Very active user
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: stats.lastSeen,
        type: 'user_behavior',
        severity: 'medium',
        confidence: 0.75,
        description: `User ${userId} shows unusually high activity: ${stats.count} messages`,
        userId,
        value: stats.count,
        threshold: avgHourlyActivity * 24 * 0.3
      });
    }
    
    if (avgUserSize > avgSize * 2) { // Large average message size
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: stats.lastSeen,
        type: 'user_behavior',
        severity: 'medium',
        confidence: 0.8,
        description: `User ${userId} sends unusually large messages: avg ${Math.round(avgUserSize)} bytes`,
        userId,
        value: avgUserSize,
        threshold: avgSize * 2
      });
    }
  });
  
  return anomalies.sort((a, b) => b.confidence - a.confidence);
};

const performClustering = (data: any[]): any[] => {
  // Simple K-means clustering simulation for user behavior
  const userFeatures = {};
  
  data.forEach(item => {
    const hour = new Date(item.timestamp).getHours();
    if (!userFeatures[item.userId]) {
      userFeatures[item.userId] = {
        userId: item.userId,
        messageCount: 0,
        avgSize: 0,
        peakHour: 0,
        activitySpread: 0,
        hourCounts: new Array(24).fill(0)
      };
    }
    
    userFeatures[item.userId].messageCount++;
    userFeatures[item.userId].avgSize += item.messageSize;
    userFeatures[item.userId].hourCounts[hour]++;
  });
  
  // Calculate final features
  Object.values(userFeatures).forEach((user: any) => {
    user.avgSize = user.avgSize / user.messageCount;
    user.peakHour = user.hourCounts.indexOf(Math.max(...user.hourCounts));
    user.activitySpread = user.hourCounts.filter(count => count > 0).length;
  });
  
  // Simple clustering (3 clusters: low, medium, high activity)
  const users = Object.values(userFeatures) as any[];
  const sorted = users.sort((a, b) => a.messageCount - b.messageCount);
  
  const clusters = [
    { id: 0, name: 'Low Activity Users', users: sorted.slice(0, Math.floor(users.length / 3)), color: '#10B981' },
    { id: 1, name: 'Medium Activity Users', users: sorted.slice(Math.floor(users.length / 3), Math.floor(2 * users.length / 3)), color: '#F59E0B' },
    { id: 2, name: 'High Activity Users', users: sorted.slice(Math.floor(2 * users.length / 3)), color: '#EF4444' }
  ];
  
  return clusters;
};

const identifyPatterns = (data: any[]): any[] => {
  const patterns = [];
  
  // Daily pattern analysis
  const dailyActivity = {};
  data.forEach(item => {
    const day = new Date(item.timestamp).getDay();
    dailyActivity[day] = (dailyActivity[day] || 0) + 1;
  });
  
  const maxDay = Object.entries(dailyActivity).reduce((a, b) => 
    dailyActivity[a[0]] > dailyActivity[b[0]] ? a : b
  );
  
  patterns.push({
    type: 'daily_pattern',
    description: `Peak activity on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][parseInt(maxDay[0])]}`,
    confidence: 0.8,
    value: maxDay[1],
    metadata: dailyActivity
  });
  
  // Hourly pattern analysis
  const hourlyActivity = {};
  data.forEach(item => {
    const hour = new Date(item.timestamp).getHours();
    hourlyActivity[hour] = (hourlyActivity[hour] || 0) + 1;
  });
  
  const peakHours = Object.entries(hourlyActivity)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 3)
    .map(([hour]) => parseInt(hour));
  
  patterns.push({
    type: 'hourly_pattern',
    description: `Peak hours: ${peakHours.map(h => `${h}:00`).join(', ')}`,
    confidence: 0.85,
    value: peakHours,
    metadata: hourlyActivity
  });
  
  // Communication pattern analysis
  const userPairs = {};
  data.forEach(item => {
    // Simulate user interactions (in real scenario, this would be derived from actual connections)
    const partner = `user_${Math.floor(Math.random() * 20) + 1}`;
    const pair = [item.userId, partner].sort().join('-');
    userPairs[pair] = (userPairs[pair] || 0) + 1;
  });
  
  const topPairs = Object.entries(userPairs)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5);
  
  if (topPairs.length > 0) {
    patterns.push({
      type: 'communication_pattern',
      description: `Top communication pairs identified`,
      confidence: 0.7,
      value: topPairs.length,
      metadata: topPairs
    });
  }
  
  return patterns;
};

const calculateMetrics = (data: any[], anomalies: any[]) => {
  const totalMessages = data.length;
  const anomalyRate = (anomalies.length / totalMessages) * 100;
  const avgMessageSize = data.reduce((sum, item) => sum + item.messageSize, 0) / totalMessages;
  
  // Peak hours calculation
  const hourlyActivity = {};
  data.forEach(item => {
    const hour = new Date(item.timestamp).getHours();
    hourlyActivity[hour] = (hourlyActivity[hour] || 0) + 1;
  });
  
  const peakHours = Object.entries(hourlyActivity)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5)
    .map(([hour]) => parseInt(hour));
  
  // User behavior scores
  const userBehaviorScores = {};
  const userStats = {};
  
  data.forEach(item => {
    if (!userStats[item.userId]) {
      userStats[item.userId] = { count: 0, totalSize: 0, anomalies: 0 };
    }
    userStats[item.userId].count++;
    userStats[item.userId].totalSize += item.messageSize;
  });
  
  anomalies.forEach(anomaly => {
    if (anomaly.userId && userStats[anomaly.userId]) {
      userStats[anomaly.userId].anomalies++;
    }
  });
  
  Object.entries(userStats).forEach(([userId, stats]: [string, any]) => {
    // Simple scoring: higher score = more suspicious
    const activityScore = Math.min(1, stats.count / (totalMessages * 0.1));
    const sizeScore = Math.min(1, (stats.totalSize / stats.count) / avgMessageSize);
    const anomalyScore = Math.min(1, stats.anomalies * 0.2);
    
    userBehaviorScores[userId] = (activityScore + sizeScore + anomalyScore) / 3;
  });
  
  return {
    totalMessages,
    anomalyRate,
    avgMessageSize,
    peakHours,
    userBehaviorScores
  };
};