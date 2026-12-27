import React, { useEffect, useState } from "react";
import { Server } from "lucide-react";

export const StatusBar: React.FC = () => {
  const [health, setHealth] = useState({ gateway: false, inference: false });

  useEffect(() => {
    const check = () =>
      fetch("http://localhost:3000/api/v1/inference/stats")
        .then(r => setHealth({ gateway: true, inference: r.ok }))
        .catch(() => setHealth({ gateway: false, inference: false }));
    check();
    const timer = setInterval(check, 10000);
    return () => clearInterval(timer);
  }, []);

  const indicators = [
    { name: "Node Gateway", online: health.gateway },
    { name: "Python Inference Service", online: health.inference }
  ];

  return (
    <footer className="h-10 bg-[#080911] border-t border-[#191D2F] px-8 flex items-center gap-8 text-[10px] uppercase font-bold tracking-wider text-gray-500 z-40 relative">
      <div className="flex items-center gap-2">
        <Server className="w-3.5 h-3.5" />
        <span>Health</span>
      </div>
      {indicators.map(i => (
        <div key={i.name} className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${i.online ? "bg-emerald-500" : "bg-rose-500"}`} />
          <span className="text-gray-400">{i.name}: {i.online ? "online" : "offline"}</span>
        </div>
      ))}
    </footer>
  );
};
export default StatusBar;
