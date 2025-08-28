# ETPA Backend API Documentation

## Overview

The Encrypted Traffic Pattern Analyzer (ETPA) Backend provides a comprehensive REST API and WebSocket interface for capturing, analyzing, and monitoring network metadata from mobile devices.

## Base URL

```
http://localhost:3001/api
```

## Authentication

Most endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## API Endpoints

### Authentication

#### POST /auth/register
Register a new user account.

**Request Body:**
```json
{
  "username": "analyst1",
  "email": "analyst@example.com",
  "password": "securepassword",
  "role": "analyst"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "user": {
    "id": "uuid",
    "username": "analyst1",
    "email": "analyst@example.com",
    "role": "analyst"
  },
  "token": "jwt-token",
  "expiresAt": 1234567890
}
```

#### POST /auth/login
Authenticate user and receive JWT token.

**Request Body:**
```json
{
  "username": "analyst1",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "message": "Login successful",
  "user": {
    "id": "uuid",
    "username": "analyst1",
    "email": "analyst@example.com",
    "role": "analyst"
  },
  "token": "jwt-token",
  "expiresAt": 1234567890
}
```

### Metadata Management

#### GET /metadata
Retrieve metadata by time range.

**Query Parameters:**
- `startTime` (required): Start timestamp in milliseconds
- `endTime` (required): End timestamp in milliseconds
- `deviceId` (optional): Filter by specific device
- `limit` (optional): Maximum number of results (default: 1000)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "data": [
    {
      "id": "meta_123",
      "timestamp": 1234567890,
      "device_id": "device_001",
      "source_ip": "192.168.1.100",
      "source_port": 12345,
      "destination_ip": "142.250.191.46",
      "destination_port": 443,
      "packet_size": 1024,
      "direction": "outbound",
      "protocol": "HTTPS",
      "encrypted": true,
      "application": "messaging_app"
    }
  ],
  "total": 1500,
  "limit": 1000,
  "offset": 0
}
```

#### GET /metadata/stats
Get metadata statistics for a time range.

**Query Parameters:**
- `timeRange` (optional): Time range in milliseconds (default: 24 hours)

**Response:**
```json
{
  "totalMessages": 15000,
  "uniqueDevices": 5,
  "averagePacketSize": 512,
  "encryptionStats": {
    "encrypted": 12000,
    "unencrypted": 3000
  },
  "topApplications": [
    {"application": "messaging_app", "count": 8000},
    {"application": "unknown", "count": 7000}
  ],
  "hourlyDistribution": [
    {"hour": "00", "count": 100},
    {"hour": "01", "count": 50}
  ]
}
```

#### POST /metadata/upload
Upload metadata from file or JSON.

**Request Body:**
```json
{
  "data": [
    {
      "timestamp": 1234567890,
      "deviceId": "device_001",
      "sourceIP": "192.168.1.100",
      "destinationIP": "142.250.191.46",
      "packetSize": 1024,
      "direction": "outbound",
      "encrypted": true
    }
  ],
  "format": "json"
}
```

### Device Management

#### GET /devices
Get all discovered and registered devices.

**Response:**
```json
[
  {
    "id": "device_001",
    "name": "iPhone 14 Pro",
    "platform": "ios",
    "model": "iPhone15,3",
    "version": "17.1",
    "ip_address": "192.168.1.100",
    "capabilities": ["network_monitoring", "app_metadata"],
    "isConnected": true,
    "last_seen": 1234567890
  }
]
```

#### GET /devices/:deviceId
Get specific device information.

#### POST /devices
Register or update a device.

**Request Body:**
```json
{
  "id": "device_001",
  "name": "iPhone 14 Pro",
  "platform": "ios",
  "model": "iPhone15,3",
  "version": "17.1",
  "ipAddress": "192.168.1.100",
  "capabilities": ["network_monitoring", "app_metadata"]
}
```

#### GET /devices/:deviceId/stats
Get statistics for a specific device.

**Response:**
```json
{
  "deviceId": "device_001",
  "timeRange": 86400000,
  "totalMessages": 5000,
  "averagePacketSize": 512,
  "applicationDistribution": [
    {"application": "messaging_app", "count": 3000},
    {"application": "unknown", "count": 2000}
  ],
  "hourlyActivity": [
    {"hour": "00", "count": 50},
    {"hour": "01", "count": 25}
  ],
  "protocolDistribution": [
    {"protocol": "HTTPS", "count": 4000},
    {"protocol": "HTTP", "count": 1000}
  ]
}
```

### Analysis Engine

#### POST /analysis/run
Run analysis on metadata.

**Request Body:**
```json
{
  "deviceId": "device_001",
  "startTime": 1234567890,
  "endTime": 1234567890,
  "analysisType": "anomaly_detection",
  "parameters": {
    "threshold": 0.85,
    "window_size": 60,
    "sensitivity": "medium"
  }
}
```

**Response:**
```json
{
  "analysisId": "analysis_123",
  "anomalyScore": 0.75,
  "anomalyType": "statistical_anomaly",
  "confidence": 0.85,
  "severity": "medium",
  "description": "Detected 5 anomalies with max score 0.750",
  "anomalies": [
    {
      "id": "anomaly_001",
      "timestamp": 1234567890,
      "anomalyScore": 0.75,
      "confidence": 0.85,
      "reasons": ["Large packet size: 5000 bytes"]
    }
  ],
  "metadataIds": ["meta_123", "meta_124"]
}
```

#### GET /analysis/results
Get analysis results.

**Query Parameters:**
- `limit` (optional): Maximum results (default: 50)
- `offset` (optional): Pagination offset (default: 0)
- `deviceId` (optional): Filter by device
- `analysisType` (optional): Filter by analysis type

#### GET /analysis/types
Get available analysis types and their parameters.

**Response:**
```json
[
  {
    "id": "anomaly_detection",
    "name": "Anomaly Detection",
    "description": "Detect unusual patterns in network traffic",
    "parameters": [
      {
        "name": "threshold",
        "type": "number",
        "default": 0.85,
        "min": 0.5,
        "max": 0.99
      }
    ]
  }
]
```

### Alerts Management

#### GET /alerts
Get alerts with optional filtering.

**Query Parameters:**
- `limit` (optional): Maximum results (default: 50)
- `severity` (optional): Filter by severity
- `acknowledged` (optional): Filter by acknowledgment status
- `deviceId` (optional): Filter by device

**Response:**
```json
[
  {
    "id": "alert_123",
    "device_id": "device_001",
    "alert_type": "anomaly_detected",
    "severity": "high",
    "title": "Unusual Traffic Pattern Detected",
    "description": "Large data transfer detected outside normal hours",
    "metadata": {
      "anomalyScore": 0.85,
      "packetCount": 500
    },
    "acknowledged": false,
    "created_at": "2024-01-01T12:00:00Z"
  }
]
```

#### POST /alerts
Create a new alert.

**Request Body:**
```json
{
  "deviceId": "device_001",
  "alertType": "anomaly_detected",
  "severity": "high",
  "title": "Unusual Traffic Pattern",
  "description": "Large data transfer detected",
  "metadata": {
    "anomalyScore": 0.85
  }
}
```

#### POST /alerts/:alertId/acknowledge
Acknowledge an alert.

### Health Check

#### GET /health
Get server health status.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T12:00:00Z",
  "uptime": 3600,
  "memory": {
    "rss": 50000000,
    "heapTotal": 30000000,
    "heapUsed": 20000000
  },
  "version": "1.0.0"
}
```

## WebSocket API

### Connection

Connect to WebSocket endpoint:
```
ws://localhost:3001
```

### Message Format

All WebSocket messages follow this format:
```json
{
  "type": "message_type",
  "data": {},
  "timestamp": 1234567890
}
```

### Subscription Types

#### Real-time Metadata
Subscribe to live metadata stream:
```json
{
  "type": "subscribe",
  "subscriptionType": "real_time_metadata",
  "parameters": {
    "deviceId": "device_001"
  }
}
```

#### Alerts
Subscribe to real-time alerts:
```json
{
  "type": "subscribe",
  "subscriptionType": "alerts"
}
```

#### Analysis Results
Subscribe to analysis results:
```json
{
  "type": "subscribe",
  "subscriptionType": "analysis_results"
}
```

### Message Types

- `connection_established`: Sent when connection is established
- `subscription_confirmed`: Sent when subscription is successful
- `real_time_metadata`: Live metadata updates
- `alert`: New alert notifications
- `analysis_result`: Analysis completion notifications
- `ping`/`pong`: Connection health checks

## Error Handling

All API endpoints return errors in this format:
```json
{
  "error": "Error message description",
  "code": "ERROR_CODE",
  "timestamp": "2024-01-01T12:00:00Z"
}
```

### HTTP Status Codes

- `200`: Success
- `201`: Created
- `400`: Bad Request
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Not Found
- `409`: Conflict
- `500`: Internal Server Error

## Rate Limiting

API endpoints are rate limited to 100 requests per 15-minute window per IP address.

## Data Privacy

The ETPA system only captures and analyzes metadata. No message content is ever accessed, stored, or transmitted. All analysis is performed on:

- Packet timestamps
- Packet sizes
- Source/destination information (anonymized)
- Protocol information
- Connection patterns

No encryption is broken and no private content is accessed.