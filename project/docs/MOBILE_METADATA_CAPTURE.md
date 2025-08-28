# Mobile Metadata Capture Guide

## Overview

This guide explains how the ETPA system captures metadata from mobile devices (iOS and Android) for traffic pattern analysis. The system focuses exclusively on metadata collection while respecting privacy and encryption.

## Metadata Types Captured

### Network Metadata
- **Timestamps**: When communication occurs
- **Packet Sizes**: Size of data packets (not content)
- **Source/Destination IPs**: Network endpoints (anonymized)
- **Ports**: Application communication ports
- **Protocol Information**: HTTP/HTTPS, TCP/UDP
- **Connection Duration**: How long connections last
- **Frequency Patterns**: Communication timing patterns

### Application Metadata
- **App Identifiers**: Which apps are communicating (not what they're saying)
- **Connection Patterns**: When apps connect to services
- **Data Volume**: Amount of data transferred (not the data itself)
- **Session Information**: Connection start/end times

## iOS Metadata Capture

### Requirements
- **libimobiledevice**: Open-source library for iOS device communication
- **USB Connection**: Device must be connected via USB
- **Device Trust**: Device must trust the computer
- **Developer Tools**: Xcode command line tools

### Setup Process

1. **Install libimobiledevice**:
   ```bash
   # macOS with Homebrew
   brew install libimobiledevice
   
   # Ubuntu/Debian
   sudo apt-get install libimobiledevice-tools
   
   # Build from source
   git clone https://github.com/libimobiledevice/libimobiledevice.git
   ```

2. **Verify Device Connection**:
   ```bash
   idevice_id -l  # List connected devices
   ideviceinfo -u <UDID>  # Get device information
   ```

3. **Network Monitoring Setup**:
   ```bash
   # Create network capture interface
   idevice_id -l | head -1 | xargs -I {} iproxy 2222:22 -u {}
   ```

### iOS Capture Methods

#### Method 1: Network Interface Monitoring
```javascript
// Monitor network interfaces on iOS device
const iosCapture = {
  deviceUDID: 'detected-device-udid',
  captureInterface: 'rvi0',  // Remote Virtual Interface
  filters: {
    excludePorts: [22, 5223],  // Exclude SSH and system services
    includeApps: ['com.whatsapp.WhatsApp', 'org.telegram.Telegram']
  }
};
```

#### Method 2: Packet Tunnel Provider
```javascript
// Use iOS Network Extension framework (requires app installation)
const packetTunnelConfig = {
  bundleIdentifier: 'com.etpa.network-monitor',
  tunnelProtocol: 'NEPacketTunnelProvider',
  captureLevel: 'metadata-only'
};
```

### iOS Privacy Considerations
- **No Content Access**: Only packet headers and timing
- **App Sandbox Respect**: Cannot access app-internal data
- **System Service Exclusion**: Excludes system-critical communications
- **User Consent**: Requires explicit user permission

## Android Metadata Capture

### Requirements
- **Android Debug Bridge (ADB)**: Android development tools
- **USB Debugging**: Enabled on target device
- **Developer Options**: Enabled on device
- **Root Access**: Optional, for enhanced monitoring

### Setup Process

1. **Install ADB**:
   ```bash
   # Download Android SDK Platform Tools
   # Or install via package manager
   
   # Ubuntu/Debian
   sudo apt-get install android-tools-adb
   
   # macOS with Homebrew
   brew install android-platform-tools
   ```

2. **Enable Developer Options**:
   - Go to Settings > About Phone
   - Tap "Build Number" 7 times
   - Enable "USB Debugging" in Developer Options

3. **Verify Connection**:
   ```bash
   adb devices  # List connected devices
   adb shell getprop ro.product.model  # Get device info
   ```

### Android Capture Methods

#### Method 1: Network Statistics API
```javascript
// Use Android's NetworkStatsManager (API 23+)
const networkStats = {
  packageName: 'com.whatsapp',
  startTime: Date.now() - 3600000,  // 1 hour ago
  endTime: Date.now(),
  networkType: 'MOBILE | WIFI'
};
```

#### Method 2: Traffic Stats Monitoring
```javascript
// Monitor per-app traffic statistics
const trafficMonitor = {
  apps: ['com.whatsapp', 'org.telegram.messenger'],
  metrics: ['rx_bytes', 'tx_bytes', 'rx_packets', 'tx_packets'],
  interval: 1000  // 1 second
};
```

#### Method 3: Logcat Analysis
```bash
# Monitor network-related log entries
adb logcat | grep -E "(NetworkStats|ConnectivityManager|NetworkInfo)"
```

### Android Privacy Considerations
- **Permission-Based**: Requires PACKAGE_USAGE_STATS permission
- **App-Level Granularity**: Can monitor per-application traffic
- **No Root Required**: Most features work without root access
- **System App Exclusion**: Excludes sensitive system communications

## Cross-Platform Capture Architecture

### Unified Metadata Format
```javascript
const metadataSchema = {
  id: 'unique-identifier',
  timestamp: 1234567890,
  deviceId: 'device-identifier',
  platform: 'ios|android',
  
  // Network Information
  sourceIP: '192.168.1.100',
  destinationIP: '142.250.191.46',
  sourcePort: 12345,
  destinationPort: 443,
  protocol: 'TCP|UDP',
  
  // Traffic Information
  packetSize: 1024,
  direction: 'inbound|outbound',
  encrypted: true,
  
  // Application Information
  applicationId: 'com.whatsapp.WhatsApp',
  applicationName: 'WhatsApp',
  category: 'messaging',
  
  // Session Information
  sessionId: 'session-identifier',
  connectionDuration: 30000,  // milliseconds
  
  // Privacy Flags
  contentAccessed: false,
  encryptionBroken: false,
  metadataOnly: true
};
```

### Capture Pipeline
```javascript
class MetadataCapture {
  async startCapture(deviceConfig) {
    // 1. Device Discovery
    const devices = await this.discoverDevices();
    
    // 2. Platform-Specific Setup
    const captureMethod = this.selectCaptureMethod(deviceConfig.platform);
    
    // 3. Privacy Validation
    await this.validatePrivacyCompliance(captureMethod);
    
    // 4. Start Monitoring
    return this.initializeCapture(captureMethod);
  }
  
  async processMetadata(rawData) {
    // 1. Parse Platform-Specific Data
    const parsed = this.parseRawData(rawData);
    
    // 2. Anonymize Sensitive Information
    const anonymized = this.anonymizeData(parsed);
    
    // 3. Validate Metadata-Only
    const validated = this.validateMetadataOnly(anonymized);
    
    // 4. Store for Analysis
    return this.storeMetadata(validated);
  }
}
```

## Network Capture Techniques

### Packet Capture (tcpdump/Wireshark)
```bash
# Capture network traffic metadata
tcpdump -i any -n -q -t \
  'tcp or udp' \
  and not port 22 \
  and not port 53 \
  -w metadata.pcap
```

### Application-Level Monitoring
```javascript
// Monitor specific application traffic
const appMonitor = {
  targetApps: [
    'com.whatsapp.WhatsApp',
    'org.telegram.Telegram',
    'org.signal.Signal'
  ],
  captureLevel: 'metadata-headers-only',
  excludeContent: true,
  anonymizeIPs: true
};
```

### Real-Time Stream Processing
```javascript
class RealTimeProcessor {
  processPacket(packet) {
    // Extract only metadata
    const metadata = {
      timestamp: packet.timestamp,
      size: packet.length,
      protocol: packet.protocol,
      encrypted: this.isEncrypted(packet),
      application: this.identifyApplication(packet)
    };
    
    // Ensure no content is captured
    delete packet.payload;
    delete packet.data;
    
    return metadata;
  }
}
```

## Privacy and Security Measures

### Data Minimization
- **Metadata Only**: Never capture message content
- **Anonymization**: Remove or hash identifying information
- **Temporal Limits**: Automatic data expiration
- **Selective Capture**: Only capture relevant metadata

### Encryption Respect
- **No Decryption**: Never attempt to break encryption
- **Header Analysis**: Only analyze unencrypted headers
- **Pattern Recognition**: Focus on timing and size patterns
- **Protocol Respect**: Honor application-level encryption

### Compliance Framework
```javascript
const privacyCompliance = {
  // GDPR Compliance
  dataMinimization: true,
  purposeLimitation: 'traffic-analysis-only',
  storageMinimization: '30-days-max',
  
  // Technical Safeguards
  encryptionRespect: true,
  contentExclusion: true,
  anonymization: true,
  
  // Audit Trail
  captureLogging: true,
  accessLogging: true,
  deletionLogging: true
};
```

## Troubleshooting

### iOS Issues
- **Device Not Detected**: Check USB connection and trust settings
- **Permission Denied**: Ensure proper certificates and provisioning
- **Network Interface Missing**: Restart device and reconnect

### Android Issues
- **ADB Not Authorized**: Check USB debugging authorization
- **Permission Denied**: Grant PACKAGE_USAGE_STATS permission
- **Root Required**: Some features need root access

### General Issues
- **High CPU Usage**: Adjust capture frequency and filters
- **Storage Issues**: Implement automatic cleanup policies
- **Network Impact**: Monitor and limit capture overhead

## Best Practices

### Performance Optimization
- **Efficient Filtering**: Capture only relevant traffic
- **Batch Processing**: Process metadata in batches
- **Resource Monitoring**: Monitor CPU and memory usage
- **Network Overhead**: Minimize impact on device performance

### Security Practices
- **Secure Storage**: Encrypt captured metadata
- **Access Control**: Implement proper authentication
- **Audit Logging**: Log all access and modifications
- **Regular Cleanup**: Automatically delete old data

### Ethical Guidelines
- **Informed Consent**: Always obtain user permission
- **Transparency**: Clearly explain what is captured
- **Purpose Limitation**: Use data only for stated purposes
- **Data Subject Rights**: Provide access and deletion options