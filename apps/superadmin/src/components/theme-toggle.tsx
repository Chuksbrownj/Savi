"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <button
        type="button"
        className="relative flex items-center justify-center rounded-xl p-2 w-9 h-9 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 shadow-xs"
        aria-label="Toggle theme"
      >
        <Sun className="h-4 w-4 opacity-40 text-amber-500" />
      </button>
    )
  }

  const isDark = resolvedTheme === "dark"

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="relative flex items-center justify-center rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-9 h-9 border border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-900 shadow-xs cursor-pointer"
      aria-label="Toggle dark mode"
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-[#0FFFFF] transition-transform rotate-0" />
      ) : (
        <Sun className="h-4 w-4 text-amber-500 transition-transform rotate-0" />
      )}
      <span className="sr-only">Toggle theme</span>
    </button>
  )
}
