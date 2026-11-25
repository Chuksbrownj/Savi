import React from "react";

export function WashingMachineIllustration({ className = "w-full h-auto" }: { className?: string }) {
  return (
    <div className={`relative flex items-end justify-center select-none ${className}`}>
      {/* Background Soft Glow */}
      <div className="absolute -inset-4 rounded-full bg-cyan-400/20 blur-2xl dark:bg-[#0FFFFF]/15 pointer-events-none" />

      <svg
        viewBox="0 0 340 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full max-w-[340px] drop-shadow-xl"
      >
        {/* Detergent Bottle Left */}
        <g transform="translate(18, 90)">
          {/* Bottle Body */}
          <path
            d="M20 30 C12 30 8 36 8 46 L8 120 C8 132 16 140 28 140 L44 140 C56 140 64 132 64 120 L64 46 C64 36 60 30 52 30 Z"
            fill="url(#detergent-grad)"
          />
          {/* Bottle Handle */}
          <path
            d="M12 55 C4 65 4 100 12 110"
            stroke="#38BDF8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Bottle Cap */}
          <rect x="26" y="16" width="20" height="14" rx="4" fill="#0284C7" />
          {/* Eco Leaf Badge */}
          <circle cx="36" cy="78" r="14" fill="#FFFFFF" fillOpacity="0.9" />
          <path
            d="M32 82 C32 74 40 72 42 72 C42 80 34 82 32 82 Z"
            fill="#10B981"
          />
        </g>

        {/* Laundry Basket with Folded Towels (Center-Left) */}
        <g transform="translate(80, 110)">
          {/* Basket Base */}
          <path
            d="M10 65 L20 125 C22 135 30 142 40 142 L130 142 C140 142 148 135 150 125 L160 65 Z"
            fill="#FFFFFF"
            className="dark:fill-[#1E293B]"
            stroke="#CBD5E1"
            strokeWidth="2.5"
          />
          {/* Basket Lattice Holes */}
          <g stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" opacity="0.6">
            <line x1="38" y1="80" x2="38" y2="120" />
            <line x1="58" y1="80" x2="58" y2="125" />
            <line x1="78" y1="80" x2="78" y2="128" />
            <line x1="98" y1="80" x2="98" y2="128" />
            <line x1="118" y1="80" x2="118" y2="125" />
            <line x1="138" y1="80" x2="138" y2="120" />
          </g>

          {/* Folded Towel 3 (Bottom Purple/Lavender) */}
          <rect x="18" y="42" width="134" height="26" rx="10" fill="url(#towel-lavender)" />
          {/* Folded Towel 2 (Middle Ice Blue) */}
          <rect x="24" y="20" width="122" height="24" rx="9" fill="url(#towel-cyan)" />
          {/* Folded Towel 1 (Top Clean White) */}
          <rect x="32" y="2" width="106" height="20" rx="8" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
        </g>

        {/* Washing Machine (Center-Right) */}
        <g transform="translate(190, 20)">
          {/* Outer Cabinet */}
          <rect
            x="0"
            y="0"
            width="145"
            height="225"
            rx="20"
            fill="url(#washer-body)"
            stroke="#CBD5E1"
            className="dark:stroke-[#334155]"
            strokeWidth="3"
          />
          {/* Top Control Panel */}
          <rect x="12" y="14" width="121" height="32" rx="8" fill="#F1F5F9" className="dark:fill-[#0F172A]" />
          {/* Digital Screen */}
          <rect x="22" y="21" width="46" height="18" rx="4" fill="#07131F" />
          <text x="28" y="34" fill="#0FFFFF" fontSize="10" fontFamily="monospace" fontWeight="bold">
            28′
          </text>
          {/* Dial Knob */}
          <circle cx="86" cy="30" r="9" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="2" className="dark:fill-[#1E293B]" />
          <circle cx="86" cy="30" r="3" fill="#0284C7" />
          {/* Start Button */}
          <circle cx="116" cy="30" r="5" fill="#10B981" />

          {/* Drum Door Outer Ring */}
          <circle cx="72" cy="132" r="58" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="3" className="dark:fill-[#1E293B] dark:stroke-[#334155]" />
          {/* Drum Door Glass (Glowing Cyan) */}
          <circle cx="72" cy="132" r="46" fill="url(#drum-glow)" stroke="#38BDF8" strokeWidth="2.5" />
          {/* Inner Drum Texture */}
          <circle cx="72" cy="132" r="34" fill="none" stroke="#0284C7" strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
          {/* Door Handle */}
          <path d="M120 122 C124 126 124 138 120 142" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
        </g>

        {/* Gradients */}
        <defs>
          <linearGradient id="washer-body" x1="0" y1="0" x2="145" y2="225" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#F1F5F9" />
          </linearGradient>
          <linearGradient id="drum-glow" x1="40" y1="100" x2="105" y2="165" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0284C7" stopOpacity="0.9" />
            <stop offset="0.6" stopColor="#0369A1" />
            <stop offset="1" stopColor="#07131F" />
          </linearGradient>
          <linearGradient id="towel-lavender" x1="0" y1="0" x2="134" y2="26" gradientUnits="userSpaceOnUse">
            <stop stopColor="#C084FC" />
            <stop offset="1" stopColor="#A855F7" />
          </linearGradient>
          <linearGradient id="towel-cyan" x1="0" y1="0" x2="122" y2="24" gradientUnits="userSpaceOnUse">
            <stop stopColor="#67E8F9" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id="detergent-grad" x1="8" y1="30" x2="64" y2="140" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#0284C7" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export function OrdersDonutChart({
  totalOrders = 128,
  pending = 18,
  inLaundry = 34,
  ready = 26,
  outForDelivery = 20,
  completed = 30,
}: {
  totalOrders?: number;
  pending?: number;
  inLaundry?: number;
  ready?: number;
  outForDelivery?: number;
  completed?: number;
}) {
  const sum = pending + inLaundry + ready + outForDelivery + completed || 1;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  // Arc lengths
  const pLen = (pending / sum) * circumference;
  const iLen = (inLaundry / sum) * circumference;
  const rLen = (ready / sum) * circumference;
  const oLen = (outForDelivery / sum) * circumference;
  const cLen = (completed / sum) * circumference;

  // Offsets
  const pOff = 0;
  const iOff = -(pLen);
  const rOff = -(pLen + iLen);
  const oOff = -(pLen + iLen + rLen);
  const cOff = -(pLen + iLen + rLen + oLen);

  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-40 h-40 transform -rotate-90" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="currentColor" strokeWidth="16" className="text-slate-100 dark:text-[#1E2D3D]" />
        {/* Pending (Amber) */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="16"
          strokeDasharray={`${pLen} ${circumference - pLen}`}
          strokeDashoffset={pOff}
        />
        {/* In Laundry (Blue) */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#0284C7"
          strokeWidth="16"
          strokeDasharray={`${iLen} ${circumference - iLen}`}
          strokeDashoffset={iOff}
        />
        {/* Ready (Teal) */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#0D9488"
          strokeWidth="16"
          strokeDasharray={`${rLen} ${circumference - rLen}`}
          strokeDashoffset={rOff}
        />
        {/* Out for Delivery (Purple) */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#8B5CF6"
          strokeWidth="16"
          strokeDasharray={`${oLen} ${circumference - oLen}`}
          strokeDashoffset={oOff}
        />
        {/* Completed (Green) */}
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#10B981"
          strokeWidth="16"
          strokeDasharray={`${cLen} ${circumference - cLen}`}
          strokeDashoffset={cOff}
        />
      </svg>
      {/* Center Label */}
      <div className="absolute text-center flex flex-col items-center justify-center pointer-events-none">
        <span className="text-2xl font-black tracking-tight text-[#102235] dark:text-[#F4FBFF]">{totalOrders}</span>
        <span className="text-[11px] font-semibold text-slate-400 dark:text-[#A8BBC9] -mt-1">Orders</span>
      </div>
    </div>
  );
}

export function SparklineWave({ className = "w-full h-8" }: { className?: string }) {
  return (
    <div className={`overflow-hidden pointer-events-none ${className}`}>
      <svg viewBox="0 0 160 40" fill="none" className="w-full h-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="wave-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0FFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0FFFFF" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path
          d="M0 30 Q 30 10, 60 22 T 120 12 T 160 5 L 160 40 L 0 40 Z"
          fill="url(#wave-grad)"
        />
        <path
          d="M0 30 Q 30 10, 60 22 T 120 12 T 160 5"
          stroke="#0FFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function TotalCustomersDonutChart({
  totalCustomers = 1248,
  returningCustomers = 1039,
  newCustomers = 209,
}: {
  totalCustomers?: number;
  returningCustomers?: number;
  newCustomers?: number;
}) {
  const sum = returningCustomers + newCustomers || 1;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const retLen = (returningCustomers / sum) * circumference;
  const newLen = (newCustomers / sum) * circumference;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
      <div className="relative flex items-center justify-center shrink-0">
        <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="16"
            className="text-slate-100 dark:text-[#1E2C3F]"
          />
          {/* Returning (Deep cyan/teal) */}
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#0284C7"
            strokeWidth="16"
            strokeDasharray={`${retLen} ${circumference - retLen}`}
            strokeDashoffset={0}
          />
          {/* New (Light Cyan / Sky Blue) */}
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="16"
            strokeDasharray={`${newLen} ${circumference - newLen}`}
            strokeDashoffset={-retLen}
          />
        </svg>
        <div className="absolute text-center flex flex-col items-center justify-center pointer-events-none">
          <span className="text-xl font-black text-[#102235] dark:text-[#F4FBFF]">
            {totalCustomers.toLocaleString()}
          </span>
          <span className="text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] -mt-0.5">
            Customers
          </span>
        </div>
      </div>

      <div className="space-y-3 text-xs w-full">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
            <span className="text-slate-600 dark:text-[#94A3B8] font-medium">Returning</span>
          </div>
          <span className="font-bold text-[#102235] dark:text-[#F4FBFF]">
            {returningCustomers.toLocaleString()} ({Math.round((returningCustomers / sum) * 100)}%)
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
            <span className="text-slate-600 dark:text-[#94A3B8] font-medium">New</span>
          </div>
          <span className="font-bold text-[#102235] dark:text-[#F4FBFF]">
            {newCustomers.toLocaleString()} ({Math.round((newCustomers / sum) * 100)}%)
          </span>
        </div>
      </div>
    </div>
  );
}

export function RevenueTrendChart({
  activeView = "Revenue",
  onToggleView,
  revenueData,
}: {
  activeView?: "Revenue" | "Orders";
  onToggleView?: (view: "Revenue" | "Orders") => void;
  revenueData?: number[];
}) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(7);
  const labels = ["Mar 5", "Mar 6", "Mar 7", "Mar 8", "Mar 9", "Mar 10", "Mar 11", "Mar 12"];
  
  const defaultRev = [180, 240, 260, 310, 340, 410, 440, 482];
  const points = revenueData || defaultRev;
  const maxVal = 600;
  
  const width = 640;
  const height = 160;
  const paddingX = 20;
  const paddingY = 15;
  const innerW = width - paddingX * 2;
  const innerH = height - paddingY * 2;

  const coords = points.map((val, i) => {
    const x = paddingX + (i / (points.length - 1)) * innerW;
    const y = height - paddingY - (val / maxVal) * innerH;
    return { x, y, val, label: labels[i] };
  });

  let pathD = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cpX = (p0.x + p1.x) / 2;
    pathD += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
  }

  const areaD = `${pathD} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;

  return (
    <div className="w-full space-y-3">
      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Revenue Trend</h3>
        <div className="flex items-center rounded-xl border border-slate-200/80 dark:border-[#243247] bg-slate-100/70 dark:bg-[#0B1422] p-0.5 gap-1">
          <button
            type="button"
            onClick={() => onToggleView && onToggleView("Revenue")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
              activeView === "Revenue"
                ? "bg-[#0FFFFF] text-[#07131F] font-black shadow-xs"
                : "text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => onToggleView && onToggleView("Orders")}
            className={`rounded-lg px-3 py-1 text-xs font-bold transition-all cursor-pointer ${
              activeView === "Orders"
                ? "bg-[#0FFFFF] text-[#07131F] font-black shadow-xs"
                : "text-slate-500 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Orders
          </button>
        </div>
      </div>

      {/* SVG Chart with Y-Axis */}
      <div className="relative flex">
        {/* Y-Axis scale */}
        <div className="flex flex-col justify-between text-[10px] font-bold text-slate-400 dark:text-[#94A3B8] pr-2 select-none h-[160px] -mt-1">
          <span>₦600K</span>
          <span>₦500K</span>
          <span>₦400K</span>
          <span>₦300K</span>
          <span>₦200K</span>
          <span>₦100K</span>
          <span>₦0</span>
        </div>

        {/* Chart Canvas */}
        <div className="relative flex-1">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-[160px] overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="rev-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0FFFFF" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#0FFFFF" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#0FFFFF" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal guide lines */}
            {[0, 1, 2, 3, 4, 5, 6].map((i) => {
              const y = paddingY + (i / 6) * innerH;
              return (
                <line
                  key={i}
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  className="text-slate-100 dark:text-[#1B2A3E]"
                  strokeWidth="1"
                />
              );
            })}

            {/* Gradient Area Fill */}
            <path d={areaD} fill="url(#rev-area-grad)" />

            {/* Cyan Stroke Line */}
            <path
              d={pathD}
              fill="none"
              stroke="#0FFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Points & Interactive Nodes */}
            {coords.map((c, i) => (
              <g key={i} className="cursor-pointer" onClick={() => setHoveredIdx(i)}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="4.5"
                  fill="#0FFFFF"
                  stroke="#080F1D"
                  strokeWidth="2"
                  className="transition-transform hover:scale-150"
                />
                {hoveredIdx === i && (
                  <line
                    x1={c.x}
                    y1={c.y}
                    x2={c.x}
                    y2={height}
                    stroke="#0FFFFF"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                )}
              </g>
            ))}
          </svg>

          {/* Peak Tooltip Pill */}
          <div
            className="absolute top-2 right-4 rounded-lg bg-[#07131F] text-[#0FFFFF] border border-[#0FFFFF]/40 px-2.5 py-1 text-[11px] font-black shadow-lg pointer-events-none flex items-center gap-1"
          >
            <span>₦482,600</span>
          </div>

          {/* X-Axis Labels */}
          <div className="flex justify-between text-[11px] font-bold text-slate-400 dark:text-[#94A3B8] pt-2 px-2 select-none">
            {labels.map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

