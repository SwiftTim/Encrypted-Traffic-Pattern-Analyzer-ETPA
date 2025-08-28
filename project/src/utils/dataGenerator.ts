// Synthetic data generation for testing and research
export const generateSyntheticData = async (count: number = 1000): Promise<any[]> => {
  const data = [];
  const users = Array.from({ length: 20 }, (_, i) => `user_${String(i + 1).padStart(3, '0')}`);
  
  const now = Date.now();
  const oneWeek = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
  
  for (let i = 0; i < count; i++) {
    // Generate realistic timestamp patterns
    let timestamp;
    
    // 70% normal distribution around peak hours (9-17 and 19-22)
    if (Math.random() < 0.7) {
      const isWorkHours = Math.random() < 0.6;
      const hour = isWorkHours ? 
        9 + Math.floor(Math.random() * 9) : // 9-17
        19 + Math.floor(Math.random() * 4); // 19-22
      
      const dayOffset = Math.floor(Math.random() * 7);
      timestamp = now - (dayOffset * 24 * 60 * 60 * 1000) + 
                  (hour * 60 * 60 * 1000) + 
                  (Math.floor(Math.random() * 60) * 60 * 1000);
    } else {
      // 30% random distribution for variety
      timestamp = now - Math.floor(Math.random() * oneWeek);
    }
    
    // Generate message size with realistic distribution
    let messageSize;
    const sizeType = Math.random();
    if (sizeType < 0.5) {
      // Short messages (50-200 bytes)
      messageSize = 50 + Math.floor(Math.random() * 150);
    } else if (sizeType < 0.8) {
      // Medium messages (200-1000 bytes)
      messageSize = 200 + Math.floor(Math.random() * 800);
    } else {
      // Large messages/media (1000-5000 bytes)
      messageSize = 1000 + Math.floor(Math.random() * 4000);
    }
    
    // Add some anomalous large messages (potential data exfiltration)
    if (Math.random() < 0.02) { // 2% chance
      messageSize = 5000 + Math.floor(Math.random() * 45000); // 5-50KB
    }
    
    const userId = users[Math.floor(Math.random() * users.length)];
    const direction = Math.random() < 0.5 ? 'outbound' : 'inbound';
    
    // Generate burst patterns for some users
    if (Math.random() < 0.05) { // 5% chance of burst
      const burstSize = 3 + Math.floor(Math.random() * 8); // 3-10 messages
      for (let b = 0; b < burstSize; b++) {
        data.push({
          id: `msg_${data.length + b}`,
          timestamp: timestamp + (b * 1000), // 1 second apart
          userId,
          messageSize: 100 + Math.floor(Math.random() * 300),
          direction,
          encrypted: true,
          burst: true
        });
      }
      i += burstSize - 1; // Account for burst messages
    } else {
      data.push({
        id: `msg_${i}`,
        timestamp,
        userId,
        messageSize,
        direction,
        encrypted: true,
        burst: false
      });
    }
  }
  
  // Sort by timestamp
  return data.sort((a, b) => a.timestamp - b.timestamp);
};

export const generateAnomalyPatterns = (baseData: any[]): any[] => {
  const anomalies = [];
  
  baseData.forEach((item, index) => {
    // Detect large message anomalies
    if (item.messageSize > 5000) {
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: item.timestamp,
        type: 'large_message',
        severity: 'medium',
        confidence: 0.8 + Math.random() * 0.15,
        description: 'Unusually large message detected',
        messageId: item.id
      });
    }
    
    // Detect burst patterns
    if (item.burst) {
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: item.timestamp,
        type: 'message_burst',
        severity: 'low',
        confidence: 0.7 + Math.random() * 0.2,
        description: 'Message burst pattern detected',
        messageId: item.id
      });
    }
    
    // Detect off-hours activity
    const hour = new Date(item.timestamp).getHours();
    if (hour < 6 || hour > 23) {
      if (Math.random() < 0.3) { // Only flag some off-hours activity
        anomalies.push({
          id: `anomaly_${anomalies.length}`,
          timestamp: item.timestamp,
          type: 'off_hours',
          severity: 'low',
          confidence: 0.6 + Math.random() * 0.2,
          description: 'Off-hours communication detected',
          messageId: item.id
        });
      }
    }
  });
  
  // Generate some time-based anomalies
  const timeGroups = {};
  baseData.forEach(item => {
    const hourKey = Math.floor(item.timestamp / (60 * 60 * 1000));
    timeGroups[hourKey] = (timeGroups[hourKey] || 0) + 1;
  });
  
  // Flag hours with unusually high activity
  const hourCounts = Object.values(timeGroups) as number[];
  const avgHourly = hourCounts.reduce((a, b) => a + b, 0) / hourCounts.length;
  const threshold = avgHourly * 3; // 3x average
  
  Object.entries(timeGroups).forEach(([hourKey, count]) => {
    if (count > threshold) {
      anomalies.push({
        id: `anomaly_${anomalies.length}`,
        timestamp: parseInt(hourKey) * 60 * 60 * 1000,
        type: 'activity_spike',
        severity: 'high',
        confidence: 0.9,
        description: `Unusual activity spike: ${count} messages in one hour`,
        messageCount: count
      });
    }
  });
  
  return anomalies.sort((a, b) => b.timestamp - a.timestamp);
};