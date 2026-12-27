import React from "react";

interface MetricsCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const MetricsCard: React.FC<MetricsCardProps> = ({
  label,
  value,
  subtext,
  trend,
  isLoading = false,
  icon
}) => {
  if (isLoading) {
    return (
      <div className="bg-[#151926] border border-[#232B3F] p-4 rounded-lg animate-pulse">
        <div className="flex justify-between items-start mb-4">
          <div className="h-4 bg-[#2D3748] rounded w-2/3"></div>
          <div className="h-5 bg-[#2D3748] rounded-full w-8"></div>
        </div>
        <div className="h-8 bg-[#2D3748] rounded w-1/2 mb-2"></div>
        <div className="h-3 bg-[#2D3748] rounded w-3/4"></div>
      </div>
    );
  }

  return (
    <div className="bg-[#121520] border border-[#1E2335] hover:border-purple-500/40 p-4 rounded-lg transition-all duration-300 relative overflow-hidden group shadow-md shadow-black/20">
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-[#aa3bff]/30 to-transparent group-hover:via-purple-500/60"></div>
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{label}</span>
        {icon && <span className="text-gray-400 group-hover:text-purple-400 transition-colors duration-300">{icon}</span>}
      </div>
      <div className="flex items-baseline space-x-2">
        <span className="text-2xl font-bold text-gray-100 tracking-tight">{value}</span>
        {trend && (
          <span className={`text-xs font-bold ${trend.isPositive ? "text-emerald-400" : "text-rose-400"}`}>
            {trend.value}
          </span>
        )}
      </div>
      {subtext && <p className="text-xs text-gray-400/80 mt-1 font-medium">{subtext}</p>}
    </div>
  );
};
export default MetricsCard;
