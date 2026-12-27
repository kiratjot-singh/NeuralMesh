import React from "react";
import type { SystemServiceMetrics } from "../types";

export const Performance: React.FC<{ systemMetrics: SystemServiceMetrics[] }> = () => (
  <div className="space-y-4">
    <h1 className="text-xl font-bold text-white tracking-wider">SYSTEM PERFORMANCE</h1>
    <p className="bg-[#121520] border border-[#1E2335] rounded-lg p-5 text-sm text-gray-400">
      Host and service metrics aren’t collected yet. Service health is shown in the bar below.
    </p>
  </div>
);
export default Performance;
