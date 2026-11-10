import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  MessageSquare,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  label: string;
  icon: LucideIcon;
  available: boolean;
}

export const navigationItems: NavigationItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    available: true,
  },
  {
    label: "My Study Rooms",
    icon: BookOpen,
    available: false,
  },
  {
    label: "Explore Rooms",
    icon: Users,
    available: false,
  },
  {
    label: "Messages",
    icon: MessageSquare,
    available: false,
  },
  {
    label: "Calendar",
    icon: CalendarDays,
    available: false,
  },
];
