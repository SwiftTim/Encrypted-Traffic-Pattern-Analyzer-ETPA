const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

/**
 * WebSocket Manager for real-time communication
 * Handles WebSocket connections, message routing, and real-time data streaming
 */
class WebSocketManager {
  constructor(wss) {
    this.wss = wss;
    this.connections = new Map();
    this.subscriptions = new Map(); // connectionId -> Set of subscription types
  }

  /**
   * Add new WebSocket connection
   */
  addConnection(ws) {
    const connectionId = uuidv4();
    
    this.connections.set(connectionId, {
      id: connectionId,
      ws,
      subscriptions: new Set(),
      lastPing: Date.now(),
      metadata: {}
    });
    
    this.subscriptions.set(connectionId, new Set());
    
    // Send connection confirmation
    this.sendToConnection(connectionId, {
      type: 'connection_established',
      connectionId,
      timestamp: Date.now()
    });
    
    // Set up ping/pong for connection health
    this.setupHeartbeat(connectionId);
    
    console.log(`WebSocket connection added: ${connectionId}`);
    return connectionId;
  }

  /**
   * Remove WebSocket connection
   */
  removeConnection(ws) {
    let connectionId = null;
    
    // Find connection by WebSocket instance
    for (const [id, connection] of this.connections) {
      if (connection.ws === ws) {
        connectionId = id;
        break;
      }
    }
    
    if (connectionId) {
      this.connections.delete(connectionId);
      this.subscriptions.delete(connectionId);
      console.log(`WebSocket connection removed: ${connectionId}`);
    }
  }

  /**
   * Handle incoming WebSocket messages
   */
  async handleMessage(ws, message) {
    const connectionId = this.getConnectionId(ws);
    if (!connectionId) return;
    
    const connection = this.connections.get(connectionId);
    
    try {
      switch (message.type) {
        case 'subscribe':
          await this.handleSubscription(connectionId, message);
          break;
          
        case 'unsubscribe':
          await this.handleUnsubscription(connectionId, message);
          break;
          
        case 'ping':
          this.handlePing(connectionId);
          break;
          
        case 'metadata_stream_request':
          await this.handleMetadataStreamRequest(connectionId, message);
          break;
          
        case 'analysis_request':
          await this.handleAnalysisRequest(connectionId, message);
          break;
          
        default:
          this.sendToConnection(connectionId, {
            type: 'error',
            message: `Unknown message type: ${message.type}`
          });
      }
    } catch (error) {
      console.error('WebSocket message handling error:', error);
      this.sendToConnection(connectionId, {
        type: 'error',
        message: 'Message processing failed'
      });
    }
  }

  /**
   * Handle subscription requests
   */
  async handleSubscription(connectionId, message) {
    const { subscriptionType, parameters = {} } = message;
    const connection = this.connections.get(connectionId);
    
    if (!connection) return;
    
    connection.subscriptions.add(subscriptionType);
    
    // Store subscription parameters
    if (!connection.metadata.subscriptions) {
      connection.metadata.subscriptions = {};
    }
    connection.metadata.subscriptions[subscriptionType] = parameters;
    
    this.sendToConnection(connectionId, {
      type: 'subscription_confirmed',
      subscriptionType,
      parameters
    });
    
    console.log(`Connection ${connectionId} subscribed to ${subscriptionType}`);
    
    // Send initial data based on subscription type
    await this.sendInitialSubscriptionData(connectionId, subscriptionType, parameters);
  }

  /**
   * Handle unsubscription requests
   */
  async handleUnsubscription(connectionId, message) {
    const { subscriptionType } = message;
    const connection = this.connections.get(connectionId);
    
    if (!connection) return;
    
    connection.subscriptions.delete(subscriptionType);
    
    if (connection.metadata.subscriptions) {
      delete connection.metadata.subscriptions[subscriptionType];
    }
    
    this.sendToConnection(connectionId, {
      type: 'unsubscription_confirmed',
      subscriptionType
    });
    
    console.log(`Connection ${connectionId} unsubscribed from ${subscriptionType}`);
  }

  /**
   * Handle ping messages
   */
  handlePing(connectionId) {
    const connection = this.connections.get(connectionId);
    if (connection) {
      connection.lastPing = Date.now();
      this.sendToConnection(connectionId, {
        type: 'pong',
        timestamp: Date.now()
      });
    }
  }

  /**
   * Handle metadata stream requests
   */
  async handleMetadataStreamRequest(connectionId, message) {
    const { deviceId, filters = {} } = message;
    
    // This would typically start streaming metadata for the specified device
    this.sendToConnection(connectionId, {
      type: 'metadata_stream_started',
      deviceId,
      filters
    });
  }

  /**
   * Handle analysis requests
   */
  async handleAnalysisRequest(connectionId, message) {
    const { analysisType, parameters = {} } = message;
    
    // This would trigger an analysis and stream results
    this.sendToConnection(connectionId, {
      type: 'analysis_started',
      analysisType,
      parameters
    });
  }

  /**
   * Send initial data for new subscriptions
   */
  async sendInitialSubscriptionData(connectionId, subscriptionType, parameters) {
    switch (subscriptionType) {
      case 'real_time_metadata':
        // Send recent metadata
        this.sendToConnection(connectionId, {
          type: 'real_time_metadata',
          data: [],
          timestamp: Date.now()
        });
        break;
        
      case 'alerts':
        // Send recent alerts
        this.sendToConnection(connectionId, {
          type: 'alerts',
          data: [],
          timestamp: Date.now()
        });
        break;
        
      case 'analysis_results':
        // Send recent analysis results
        this.sendToConnection(connectionId, {
          type: 'analysis_results',
          data: [],
          timestamp: Date.now()
        });
        break;
    }
  }

  /**
   * Send message to specific connection
   */
  sendToConnection(connectionId, message) {
    const connection = this.connections.get(connectionId);
    if (connection && connection.ws.readyState === WebSocket.OPEN) {
      try {
        connection.ws.send(JSON.stringify(message));
      } catch (error) {
        console.error(`Error sending message to connection ${connectionId}:`, error);
        this.removeConnection(connection.ws);
      }
    }
  }

  /**
   * Broadcast message to all connections with specific subscription
   */
  broadcast(message, subscriptionType = null) {
    this.connections.forEach((connection, connectionId) => {
      if (!subscriptionType || connection.subscriptions.has(subscriptionType)) {
        this.sendToConnection(connectionId, message);
      }
    });
  }

  /**
   * Broadcast to connections matching criteria
   */
  broadcastToMatching(message, criteria) {
    this.connections.forEach((connection, connectionId) => {
      let matches = true;
      
      // Check device filter
      if (criteria.deviceId) {
        const deviceSubscription = connection.metadata.subscriptions?.real_time_metadata;
        if (!deviceSubscription || deviceSubscription.deviceId !== criteria.deviceId) {
          matches = false;
        }
      }
      
      // Check subscription type
      if (criteria.subscriptionType && !connection.subscriptions.has(criteria.subscriptionType)) {
        matches = false;
      }
      
      if (matches) {
        this.sendToConnection(connectionId, message);
      }
    });
  }

  /**
   * Get connection ID by WebSocket instance
   */
  getConnectionId(ws) {
    for (const [id, connection] of this.connections) {
      if (connection.ws === ws) {
        return id;
      }
    }
    return null;
  }

  /**
   * Set up heartbeat for connection health monitoring
   */
  setupHeartbeat(connectionId) {
    const connection = this.connections.get(connectionId);
    if (!connection) return;
    
    const heartbeatInterval = setInterval(() => {
      if (!this.connections.has(connectionId)) {
        clearInterval(heartbeatInterval);
        return;
      }
      
      const conn = this.connections.get(connectionId);
      const now = Date.now();
      
      // Check if connection is stale (no ping in 60 seconds)
      if (now - conn.lastPing > 60000) {
        console.log(`Connection ${connectionId} is stale, removing...`);
        this.removeConnection(conn.ws);
        clearInterval(heartbeatInterval);
        return;
      }
      
      // Send ping
      this.sendToConnection(connectionId, {
        type: 'ping',
        timestamp: now
      });
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Stream metadata to subscribed connections
   */
  streamMetadata(metadata) {
    const message = {
      type: 'real_time_metadata',
      data: metadata,
      timestamp: Date.now()
    };
    
    this.broadcast(message, 'real_time_metadata');
  }

  /**
   * Stream analysis results to subscribed connections
   */
  streamAnalysisResult(result) {
    const message = {
      type: 'analysis_result',
      data: result,
      timestamp: Date.now()
    };
    
    this.broadcast(message, 'analysis_results');
  }

  /**
   * Stream alerts to subscribed connections
   */
  streamAlert(alert) {
    const message = {
      type: 'alert',
      data: alert,
      timestamp: Date.now()
    };
    
    this.broadcast(message, 'alerts');
  }

  /**
   * Get connection statistics
   */
  getStats() {
    const subscriptionCounts = {};
    
    this.connections.forEach(connection => {
      connection.subscriptions.forEach(sub => {
        subscriptionCounts[sub] = (subscriptionCounts[sub] || 0) + 1;
      });
    });
    
    return {
      totalConnections: this.connections.size,
      subscriptionCounts,
      activeConnections: Array.from(this.connections.values()).filter(
        conn => Date.now() - conn.lastPing < 60000
      ).length
    };
  }

  /**
   * Close all connections
   */
  closeAll() {
    this.connections.forEach((connection, connectionId) => {
      this.sendToConnection(connectionId, {
        type: 'server_shutdown',
        message: 'Server is shutting down'
      });
      
      setTimeout(() => {
        if (connection.ws.readyState === WebSocket.OPEN) {
          connection.ws.close();
        }
      }, 1000);
    });
    
    this.connections.clear();
    this.subscriptions.clear();
  }
}

module.exports = WebSocketManager;