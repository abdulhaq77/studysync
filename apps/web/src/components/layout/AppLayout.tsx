import { useState, type ReactNode } from "react";

import { AppSidebar } from "./AppSidebar";
import { Topbar } from "./Topbar";

interface AppLayoutProps {
  children: ReactNode;
  activeItem: string;
  onNavigate: (label: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onLogout: () => Promise<void>;
}

export function AppLayout({
  children,
  activeItem,
  onNavigate,
  searchQuery,
  onSearchChange,
  onLogout,
}: AppLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await onLogout();
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <div className="flex min-h-screen">
        <AppSidebar
          activeItem={activeItem}
          isOpen={isSidebarOpen}
          onNavigate={onNavigate}
          onClose={() => setIsSidebarOpen(false)}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />

        {isSidebarOpen && (
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden"
          />
        )}

        <main className="min-w-0 flex-1">
          <Topbar
            title={activeItem}
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            onMenuClick={() => setIsSidebarOpen(true)}
          />

          {children}
        </main>
      </div>
    </div>
  );
}
