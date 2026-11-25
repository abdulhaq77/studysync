import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  User,
  Users,
  Ticket,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  label: string;
  icon: LucideIcon;
  available: boolean;
  path?: string;
}

export const navigationItems: NavigationItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    available: true,
    path: "/dashboard",
  },
  {
    label: "My Tasks",
    icon: ClipboardList,
    available: true,
    path: "/tasks",
  },
  {
    label: "My Study Rooms",
    icon: BookOpen,
    available: true,
    path: "/rooms",
  },
  {
    label: "Join Study Room",
    icon: Ticket,
    available: true,
    path: "/rooms/join",
  },
  {
    label: "Explore Rooms",
    icon: Users,
    available: true,
    path: "/rooms/explore",
  },
  {
    label: "Calendar",
    icon: CalendarDays,
    available: false,
  },
  {
    label: "Profile",
    icon: User,
    available: false,
    path: "/profile",
  },
];
