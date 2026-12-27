import React, { useEffect, useState } from "react";

interface NavbarProps {
  totalRequests: number;
  activeModelsCount: number;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function formatClock(now: Date) {
  const h24 = now.getHours();
  const h12 = h24 % 12 || 12;
  const mins = String(now.getMinutes()).padStart(2, "0");
  const meridiem = h24 >= 12 ? "pm" : "am";
  const date = `${now.getDate()} ${MONTHS[now.getMonth()]}, ${now.getFullYear()}`;
  return { time: `${h12}:${mins}${meridiem}`, date };
}

export const Navbar: React.FC<NavbarProps> = ({ totalRequests }) => {
  const [clock, setClock] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const id = setInterval(() => setClock(formatClock(new Date())), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="h-16 shrink-0 bg-white border-b border-[#3d3d3d] flex items-center justify-between gap-4 px-8 text-sm text-[#c0c0c0]">
      <div className="hidden md:flex items-center gap-3 rounded-[0.875rem] border border-[#3d3d3d] bg-[#2a2a2a]/60 px-3 py-1.5 text-xs">
        <span className="text-[#8d8d8d]">Local time</span>
        <span className="font-medium tabular-nums text-[#c0c0c0] min-w-[3.5rem]">{clock.time}</span>
        <span className="text-[#b6b6b6]">•</span>
        <span className="font-medium text-[#c0c0c0]">{clock.date}</span>
      </div>

      <div className="flex items-center gap-4 ml-auto">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#8d8d8d]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6]" />
          Questions asked: <strong className="text-[#c0c0c0] font-semibold">{totalRequests}</strong>
        </span>
      </div>
    </header>
  );
};

export default Navbar;
