"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center rounded-full border border-slate-200/90 dark:border-[#243247] bg-slate-100/80 dark:bg-[#0B1422] p-1 gap-1">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-amber-500 shadow-2xs">
          <Sun size={14} strokeWidth={2.2} />
        </div>
        <div className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400">
          <Moon size={14} strokeWidth={2.2} />
        </div>
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <div
      className="flex items-center rounded-full border border-slate-200/90 dark:border-[#243247] bg-slate-100/90 dark:bg-[#0B1422] p-1 gap-1 shadow-2xs"
      role="group"
      aria-label="Theme switcher"
    >
      <button
        type="button"
        onClick={() => setTheme("light")}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
          !isDark
            ? "bg-white text-amber-500 shadow-xs"
            : "text-slate-400 hover:text-slate-200"
        }`}
        title="Light Mode"
        aria-label="Switch to light mode"
      >
        <Sun size={14} strokeWidth={2.2} />
      </button>

      <button
        type="button"
        onClick={() => setTheme("dark")}
        className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
          isDark
            ? "bg-[#16253B] text-[#0FFFFF] shadow-xs ring-1 ring-[#0FFFFF]/30"
            : "text-slate-400 hover:text-slate-600"
        }`}
        title="Dark Mode"
        aria-label="Switch to dark mode"
      >
        <Moon size={14} strokeWidth={2.2} />
      </button>
    </div>
  );
}
