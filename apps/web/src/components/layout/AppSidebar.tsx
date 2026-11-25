import { GraduationCap, Settings, Sparkles, X, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { navigationItems } from "./navigation";

interface AppSidebarProps {
  activeItem: string;
  isOpen: boolean;
  onNavigate: (label: string) => void;
  onClose: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function AppSidebar({
  activeItem,
  isOpen,
  onNavigate,
  onClose,
  onLogout,
  isLoggingOut,
}: AppSidebarProps) {
  const navigate = useNavigate();
  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-40
        flex w-65 flex-col
        border-r border-slate-200 bg-white px-5 py-6
        transition-transform duration-200
        lg:static lg:translate-x-0
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      {/* Brand */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <GraduationCap size={23} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              StudySync
            </h1>
            <p className="text-[11px] text-slate-400">Learn better together</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="rounded-lg p-2 text-slate-500 lg:hidden"
        >
          <X size={19} />
        </button>
      </div>

      {/* Navigation */}
      <div className="mt-10">
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[1.5px] text-slate-400">
          Workspace
        </p>

        <nav aria-label="Main navigation" className="space-y-1">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.label;

            return (
              <button
                key={item.label}
                type="button"
                disabled={!item.available}
                onClick={() => {
                  if (item.path) {
                    navigate(item.path);
                  }

                  onNavigate(item.label);
                  onClose();
                }}
                aria-current={isActive ? "page" : undefined}
                title={item.available ? item.label : "Coming soon"}
                className={`
                  flex w-full items-center gap-3 rounded-xl
                  px-3 py-3 text-sm font-medium transition
                  ${
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }
                  disabled:cursor-not-allowed disabled:opacity-45
                `}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Learning message */}
      <div className="mt-auto">
        <div className="mb-5 rounded-2xl bg-blue-50 p-4">
          <div className="mb-2 flex items-center gap-2 text-blue-700">
            <Sparkles size={16} />
            <span className="text-xs font-semibold">Keep learning</span>
          </div>

          <p className="text-xs leading-5 text-slate-500">
            Great ideas happen when students learn together.
          </p>
        </div>

        <button
          type="button"
          disabled
          title="Settings coming soon"
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-500 opacity-60"
        >
          <Settings size={18} />
          Settings
        </button>

        {/* User profile and logout */}
        <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
            ST
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">Student</p>
            <p className="text-xs text-slate-400">My learning space</p>
          </div>

          <button
            type="button"
            onClick={onLogout}
            disabled={isLoggingOut}
            aria-label="Log out"
            title="Log out"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoggingOut ? (
              <span className="block h-4.5 w-4.5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
            ) : (
              <LogOut size={18} />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
