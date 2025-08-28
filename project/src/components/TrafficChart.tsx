import React, { useEffect, useRef } from 'react';

interface TrafficChartProps {
  data: any[];
}

const TrafficChart: React.FC<TrafficChartProps> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || data.length === 0) return;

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

    // Process data into hourly buckets
    const hourlyData = new Array(24).fill(0);
    data.forEach(item => {
      const hour = new Date(item.timestamp).getHours();
      hourlyData[hour]++;
    });

    const maxValue = Math.max(...hourlyData, 1);
    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    const barWidth = chartWidth / 24;

    // Draw grid lines
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    
    // Horizontal grid lines
    for (let i = 0; i <= 5; i++) {
      const y = padding + (chartHeight / 5) * i;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }

    // Vertical grid lines (every 4 hours)
    for (let i = 0; i <= 6; i++) {
      const x = padding + (chartWidth / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, height - padding);
      ctx.stroke();
    }

    // Draw bars
    hourlyData.forEach((value, hour) => {
      const barHeight = (value / maxValue) * chartHeight;
      const x = padding + hour * barWidth + barWidth * 0.1;
      const y = height - padding - barHeight;
      const actualBarWidth = barWidth * 0.8;

      // Create gradient
      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, '#3B82F6');
      gradient.addColorStop(1, '#1E40AF');

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, actualBarWidth, barHeight);

      // Add glow effect for high values
      if (value > maxValue * 0.7) {
        ctx.shadowColor = '#3B82F6';
        ctx.shadowBlur = 10;
        ctx.fillRect(x, y, actualBarWidth, barHeight);
        ctx.shadowBlur = 0;
      }
    });

    // Draw labels
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';

    // Hour labels
    for (let i = 0; i < 24; i += 4) {
      const x = padding + i * barWidth + barWidth / 2;
      ctx.fillText(`${i.toString().padStart(2, '0')}:00`, x, height - 10);
    }

    // Value labels
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const y = padding + (chartHeight / 5) * i + 4;
      const value = Math.round((maxValue * (5 - i)) / 5);
      ctx.fillText(value.toString(), padding - 10, y);
    }

  }, [data]);

  return (
    <div className="h-64 w-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
};

export default TrafficChart;