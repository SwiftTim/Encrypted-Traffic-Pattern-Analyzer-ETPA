import React, { useEffect, useRef } from 'react';

interface AnomalyHeatmapProps {
  data: any[];
  anomalies: any[];
}

const AnomalyHeatmap: React.FC<AnomalyHeatmapProps> = ({ data, anomalies }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);

    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;

    // Clear canvas
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(0, 0, width, height);

    // Create heatmap grid (24 hours x 7 days)
    const cellWidth = (width - 80) / 24;
    const cellHeight = (height - 60) / 7;
    const padding = 40;

    // Generate sample heatmap data
    const heatmapData = [];
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const baseActivity = Math.sin((hour - 6) * Math.PI / 12) * 0.5 + 0.5;
        const weekendFactor = day >= 5 ? 0.8 : 1.0;
        let intensity = baseActivity * weekendFactor;
        
        // Add some anomalies
        if (Math.random() > 0.95) {
          intensity += Math.random() * 0.5;
        }
        
        heatmapData.push({
          day,
          hour,
          intensity: Math.max(0, Math.min(1, intensity)),
          isAnomaly: intensity > 1.2 || (Math.random() > 0.98)
        });
      }
    }

    // Draw heatmap cells
    heatmapData.forEach(cell => {
      const x = padding + cell.hour * cellWidth;
      const y = padding + cell.day * cellHeight;

      let color;
      if (cell.isAnomaly) {
        color = '#EF4444'; // Red for anomalies
      } else if (cell.intensity > 0.7) {
        color = '#F59E0B'; // Yellow for suspicious
      } else if (cell.intensity > 0.3) {
        color = '#10B981'; // Green for normal high
      } else {
        color = '#374151'; // Gray for low activity
      }

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.3 + cell.intensity * 0.7;
      ctx.fillRect(x, y, cellWidth - 1, cellHeight - 1);
      ctx.globalAlpha = 1;

      // Add border for anomalies
      if (cell.isAnomaly) {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cellWidth - 1, cellHeight - 1);
      }
    });

    // Draw grid lines
    ctx.strokeStyle = '#4B5563';
    ctx.lineWidth = 1;

    // Vertical lines (hours)
    for (let i = 0; i <= 24; i++) {
      const x = padding + i * cellWidth;
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, padding + 7 * cellHeight);
      ctx.stroke();
    }

    // Horizontal lines (days)
    for (let i = 0; i <= 7; i++) {
      const y = padding + i * cellHeight;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(padding + 24 * cellWidth, y);
      ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';

    // Hour labels
    for (let i = 0; i < 24; i += 3) {
      const x = padding + i * cellWidth + cellWidth / 2;
      ctx.fillText(`${i.toString().padStart(2, '0')}h`, x, height - 10);
    }

    // Day labels
    ctx.textAlign = 'right';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    days.forEach((day, i) => {
      const y = padding + i * cellHeight + cellHeight / 2 + 4;
      ctx.fillText(day, padding - 10, y);
    });

  }, [data, anomalies]);

  return (
    <div className="h-80 w-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
};

export default AnomalyHeatmap;