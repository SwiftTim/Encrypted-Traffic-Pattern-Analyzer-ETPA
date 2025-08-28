const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const EventEmitter = require('events');

/**
 * MetadataCapture Service
 * Captures network metadata from mobile devices using various methods
 * Supports iOS and Android metadata extraction
 */
class MetadataCapture extends EventEmitter {
  constructor(dbManager) {
    super();
    this.dbManager = dbManager;
    this.isCapturing = false;
    this.captureProcess = null;
    this.devices = new Map();
    this.captureBuffer = [];
    this.bufferSize = 1000;
  }

  /**
   * Start metadata capture service
   */
  async start() {
    if (this.isCapturing) {
      throw new Error('Metadata capture is already running');
    }

    console.log('Starting metadata capture service...');
    this.isCapturing = true;
    
    // Start device discovery
    await this.startDeviceDiscovery();
    
    // Start network monitoring
    await this.startNetworkMonitoring();
    
    // Start buffer processing
    this.startBufferProcessing();
    
    this.emit('started');
  }

  /**
   * Stop metadata capture service
   */
  async stop() {
    if (!this.isCapturing) return;

    console.log('Stopping metadata capture service...');
    this.isCapturing = false;
    
    if (this.captureProcess) {
      this.captureProcess.kill('SIGTERM');
      this.captureProcess = null;
    }
    
    // Process remaining buffer
    await this.processBuffer();
    
    this.emit('stopped');
  }

  /**
   * Discover connected mobile devices
   */
  async startDeviceDiscovery() {
    // iOS Device Discovery (requires libimobiledevice)
    try {
      const iosDevices = await this.discoverIOSDevices();
      iosDevices.forEach(device => {
        this.devices.set(device.udid, {
          ...device,
          platform: 'ios',
          lastSeen: Date.now()
        });
      });
    } catch (error) {
      console.warn('iOS device discovery failed:', error.message);
    }

    // Android Device Discovery (requires ADB)
    try {
      const androidDevices = await this.discoverAndroidDevices();
      androidDevices.forEach(device => {
        this.devices.set(device.serial, {
          ...device,
          platform: 'android',
          lastSeen: Date.now()
        });
      });
    } catch (error) {
      console.warn('Android device discovery failed:', error.message);
    }

    console.log(`Discovered ${this.devices.size} devices`);
    this.emit('devicesDiscovered', Array.from(this.devices.values()));
  }

  /**
   * Discover iOS devices using libimobiledevice
   */
  async discoverIOSDevices() {
    return new Promise((resolve, reject) => {
      const devices = [];
      const process = spawn('idevice_id', ['-l']);
      
      let output = '';
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.on('close', async (code) => {
        if (code !== 0) {
          reject(new Error('idevice_id command failed'));
          return;
        }
        
        const udids = output.trim().split('\n').filter(line => line.length > 0);
        
        for (const udid of udids) {
          try {
            const deviceInfo = await this.getIOSDeviceInfo(udid);
            devices.push({
              udid,
              name: deviceInfo.DeviceName || 'Unknown iOS Device',
              model: deviceInfo.ProductType || 'Unknown',
              version: deviceInfo.ProductVersion || 'Unknown',
              capabilities: ['network_monitoring', 'app_metadata']
            });
          } catch (error) {
            console.warn(`Failed to get info for iOS device ${udid}:`, error.message);
          }
        }
        
        resolve(devices);
      });
      
      process.on('error', reject);
    });
  }

  /**
   * Get detailed iOS device information
   */
  async getIOSDeviceInfo(udid) {
    return new Promise((resolve, reject) => {
      const process = spawn('ideviceinfo', ['-u', udid]);
      
      let output = '';
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.on('close', (code) => {
        if (code !== 0) {
          reject(new Error('ideviceinfo command failed'));
          return;
        }
        
        const info = {};
        output.split('\n').forEach(line => {
          const [key, value] = line.split(': ');
          if (key && value) {
            info[key.trim()] = value.trim();
          }
        });
        
        resolve(info);
      });
      
      process.on('error', reject);
    });
  }

  /**
   * Discover Android devices using ADB
   */
  async discoverAndroidDevices() {
    return new Promise((resolve, reject) => {
      const devices = [];
      const process = spawn('adb', ['devices', '-l']);
      
      let output = '';
      process.stdout.on('data', (data) => {
        output += data.toString();
      });
      
      process.on('close', async (code) => {
        if (code !== 0) {
          reject(new Error('adb devices command failed'));
          return;
        }
        
        const lines = output.split('\n').slice(1); // Skip header
        
        for (const line of lines) {
          if (line.trim() && line.includes('device')) {
            const parts = line.split(/\s+/);
            const serial = parts[0];
            
            try {
              const deviceInfo = await this.getAndroidDeviceInfo(serial);
              devices.push({
                serial,
                name: deviceInfo.model || 'Unknown Android Device',
                model: deviceInfo.model || 'Unknown',
                version: deviceInfo.version || 'Unknown',
                capabilities: ['network_monitoring', 'app_metadata', 'logcat_access']
              });
            } catch (error) {
              console.warn(`Failed to get info for Android device ${serial}:`, error.message);
            }
          }
        }
        
        resolve(devices);
      });
      
      process.on('error', reject);
    });
  }

  /**
   * Get detailed Android device information
   */
  async getAndroidDeviceInfo(serial) {
    return new Promise((resolve, reject) => {
      const info = {};
      const commands = [
        ['ro.product.model', 'model'],
        ['ro.build.version.release', 'version'],
        ['ro.product.manufacturer', 'manufacturer']
      ];
      
      let completed = 0;
      
      commands.forEach(([prop, key]) => {
        const process = spawn('adb', ['-s', serial, 'shell', 'getprop', prop]);
        
        let output = '';
        process.stdout.on('data', (data) => {
          output += data.toString();
        });
        
        process.on('close', () => {
          info[key] = output.trim();
          completed++;
          
          if (completed === commands.length) {
            resolve(info);
          }
        });
        
        process.on('error', () => {
          completed++;
          if (completed === commands.length) {
            resolve(info);
          }
        });
      });
    });
  }

  /**
   * Start network monitoring for metadata capture
   */
  async startNetworkMonitoring() {
    // Use tcpdump or similar tool to capture network metadata
    const captureCommand = this.buildCaptureCommand();
    
    this.captureProcess = spawn(captureCommand.cmd, captureCommand.args);
    
    this.captureProcess.stdout.on('data', (data) => {
      this.processNetworkData(data.toString());
    });
    
    this.captureProcess.stderr.on('data', (data) => {
      console.error('Capture process error:', data.toString());
    });
    
    this.captureProcess.on('close', (code) => {
      console.log(`Capture process exited with code ${code}`);
      if (this.isCapturing && code !== 0) {
        // Restart capture process if it failed unexpectedly
        setTimeout(() => this.startNetworkMonitoring(), 5000);
      }
    });
  }

  /**
   * Build network capture command based on available tools
   */
  buildCaptureCommand() {
    // Priority: tcpdump > tshark > netstat
    const interfaces = this.getNetworkInterfaces();
    
    return {
      cmd: 'tcpdump',
      args: [
        '-i', 'any',
        '-n', // Don't resolve hostnames
        '-t', // Don't print timestamps
        '-l', // Line buffered output
        '-q', // Quiet output
        'tcp or udp', // Capture TCP and UDP traffic
        'and', 'not', 'port', '22' // Exclude SSH traffic
      ]
    };
  }

  /**
   * Get available network interfaces
   */
  getNetworkInterfaces() {
    const os = require('os');
    const interfaces = os.networkInterfaces();
    
    return Object.keys(interfaces).filter(name => {
      const iface = interfaces[name][0];
      return iface && !iface.internal && iface.family === 'IPv4';
    });
  }

  /**
   * Process captured network data
   */
  processNetworkData(data) {
    const lines = data.split('\n').filter(line => line.trim());
    
    lines.forEach(line => {
      try {
        const metadata = this.parseNetworkLine(line);
        if (metadata) {
          this.captureBuffer.push({
            ...metadata,
            timestamp: Date.now(),
            id: this.generateId()
          });
          
          // Emit real-time data
          this.emit('metadataCapture', metadata);
          
          // Process buffer if full
          if (this.captureBuffer.length >= this.bufferSize) {
            this.processBuffer();
          }
        }
      } catch (error) {
        console.error('Error parsing network line:', error);
      }
    });
  }

  /**
   * Parse network capture line into metadata
   */
  parseNetworkLine(line) {
    // Parse tcpdump output format
    // Example: "IP 192.168.1.100.12345 > 142.250.191.46.443: Flags [P.], seq 1:100, ack 1, win 65535, length 99"
    
    const ipRegex = /IP\s+(\d+\.\d+\.\d+\.\d+)\.(\d+)\s+>\s+(\d+\.\d+\.\d+\.\d+)\.(\d+).*length\s+(\d+)/;
    const match = line.match(ipRegex);
    
    if (!match) return null;
    
    const [, srcIP, srcPort, dstIP, dstPort, length] = match;
    
    // Determine if this is mobile device traffic
    const deviceInfo = this.identifyDevice(srcIP, dstIP);
    
    return {
      sourceIP: srcIP,
      sourcePort: parseInt(srcPort),
      destinationIP: dstIP,
      destinationPort: parseInt(dstPort),
      packetSize: parseInt(length),
      direction: deviceInfo.isSource ? 'outbound' : 'inbound',
      deviceId: deviceInfo.deviceId,
      protocol: this.identifyProtocol(parseInt(dstPort)),
      encrypted: this.isEncryptedTraffic(parseInt(dstPort)),
      application: this.identifyApplication(parseInt(dstPort), dstIP)
    };
  }

  /**
   * Identify which device the traffic belongs to
   */
  identifyDevice(srcIP, dstIP) {
    // Check if source or destination matches known device IPs
    for (const [deviceId, device] of this.devices) {
      if (device.ip === srcIP) {
        return { isSource: true, deviceId };
      }
      if (device.ip === dstIP) {
        return { isSource: false, deviceId };
      }
    }
    
    // Default to unknown device
    return { isSource: this.isLocalIP(srcIP), deviceId: 'unknown' };
  }

  /**
   * Check if IP is in local network range
   */
  isLocalIP(ip) {
    const localRanges = [
      /^192\.168\./,
      /^10\./,
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./
    ];
    
    return localRanges.some(range => range.test(ip));
  }

  /**
   * Identify protocol based on port
   */
  identifyProtocol(port) {
    const protocols = {
      80: 'HTTP',
      443: 'HTTPS',
      993: 'IMAPS',
      995: 'POP3S',
      587: 'SMTP',
      5222: 'XMPP',
      5223: 'XMPP-SSL'
    };
    
    return protocols[port] || 'Unknown';
  }

  /**
   * Check if traffic is encrypted based on port
   */
  isEncryptedTraffic(port) {
    const encryptedPorts = [443, 993, 995, 465, 5223, 8443];
    return encryptedPorts.includes(port);
  }

  /**
   * Identify application based on destination
   */
  identifyApplication(port, ip) {
    // Known service IP ranges and ports
    const services = {
      'whatsapp': { ports: [443, 5222], domains: ['whatsapp.com', 'whatsapp.net'] },
      'telegram': { ports: [443, 80], domains: ['telegram.org', 't.me'] },
      'signal': { ports: [443], domains: ['signal.org'] },
      'facebook': { ports: [443, 80], domains: ['facebook.com', 'fbcdn.net'] },
      'instagram': { ports: [443, 80], domains: ['instagram.com', 'cdninstagram.com'] }
    };
    
    // This would require reverse DNS lookup or IP-to-service mapping
    // For now, return generic classification
    if (port === 443 || port === 80) {
      return 'messaging_app';
    }
    
    return 'unknown';
  }

  /**
   * Process buffer of captured metadata
   */
  async processBuffer() {
    if (this.captureBuffer.length === 0) return;
    
    const batch = this.captureBuffer.splice(0);
    
    try {
      await this.dbManager.insertMetadataBatch(batch);
      console.log(`Processed ${batch.length} metadata entries`);
      
      // Emit batch processed event
      this.emit('batchProcessed', batch);
    } catch (error) {
      console.error('Error processing metadata batch:', error);
      // Re-add to buffer for retry
      this.captureBuffer.unshift(...batch);
    }
  }

  /**
   * Start buffer processing interval
   */
  startBufferProcessing() {
    this.bufferInterval = setInterval(() => {
      if (this.captureBuffer.length > 0) {
        this.processBuffer();
      }
    }, 5000); // Process every 5 seconds
  }

  /**
   * Generate unique ID for metadata entry
   */
  generateId() {
    return `meta_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get current capture statistics
   */
  getStats() {
    return {
      isCapturing: this.isCapturing,
      devicesConnected: this.devices.size,
      bufferSize: this.captureBuffer.length,
      totalCaptured: this.totalCaptured || 0
    };
  }

  /**
   * Get connected devices
   */
  getDevices() {
    return Array.from(this.devices.values());
  }
}

module.exports = MetadataCapture;