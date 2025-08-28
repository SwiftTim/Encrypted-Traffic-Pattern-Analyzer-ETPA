import React from 'react';
import { DivideIcon as LucideIcon } from 'lucide-react';

interface MetricsCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  color: string;
  change: string;
}

const MetricsCard: React.FC<MetricsCardProps> = ({ 
  title, 
  value, 
  icon: Icon, 
  color, 
  change 
}) => {
  const colorClasses = {
    blue: 'bg-blue-600 text-blue-100',
    green: 'bg-green-600 text-green-100',
    yellow: 'bg-yellow-600 text-yellow-100',
    red: 'bg-red-600 text-red-100',
    purple: 'bg-purple-600 text-purple-100',
    orange: 'bg-orange-600 text-orange-100'
  };

  const borderColors = {
    blue: 'border-blue-500',
    green: 'border-green-500',
    yellow: 'border-yellow-500',
    red: 'border-red-500',
    purple: 'border-purple-500',
    orange: 'border-orange-500'
  };

  return (
    <div className={`bg-gray-800 rounded-lg p-4 border ${borderColors[color]} hover:shadow-lg transition-shadow`}>
      <div className="flex items-center justify-between mb-2">
        <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
          <Icon className="h-4 w-4" />
        </div>
        <span className={`text-xs px-2 py-1 rounded-full ${ 
          change.includes('+') || change === 'Normal' 
            ? 'bg-green-900 text-green-300' 
            : change.includes('High') 
            ? 'bg-red-900 text-red-300' 
            : 'bg-gray-700 text-gray-300'
        }`}>
          {change}
        </span>
      </div>
      <div>
        <h3 className="text-2xl font-bold text-white">{value}</h3>
        <p className="text-gray-400 text-sm">{title}</p>
      </div>
    </div>
  );
};

export default MetricsCard;