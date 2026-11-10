import { Activity, Menu, Search } from "lucide-react";

interface TopbarProps {
  title: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onMenuClick: () => void;
}

export function Topbar({
  title,
  searchQuery,
  onSearchChange,
  onMenuClick,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur-xl md:px-9">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="rounded-lg p-2 text-slate-600 lg:hidden"
        >
          <Menu size={21} />
        </button>

        <div>
          <p className="text-xs text-slate-400">Workspace / {title}</p>

          <h2 className="mt-0.5 text-sm font-semibold text-slate-800">
            {title}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 sm:flex">
          <Search size={16} className="text-slate-400" />

          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search study rooms..."
            aria-label="Search study rooms"
            className="w-36 bg-transparent text-xs outline-none placeholder:text-slate-400 md:w-48"
          />
        </div>

        <div
          className="hidden h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 sm:flex"
          aria-label="Activity"
        >
          <Activity size={17} />
        </div>

        <div
          className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700"
          aria-label="Student profile"
        >
          ST
        </div>
      </div>
    </header>
  );
}
