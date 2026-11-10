import { BookOpen, CheckCircle2, Users } from "lucide-react";

import { StatCard } from "./StatCard";

interface DashboardStatsProps {
  totalRooms: number;
  totalMembers: number;
  completedTasks: number | string;
}

export function DashboardStats({
  totalRooms,
  totalMembers,
  completedTasks,
}: DashboardStatsProps) {
  return (
    <section className="mt-9 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StatCard
        label="Study Rooms"
        value={totalRooms}
        icon={BookOpen}
        iconStyle="bg-blue-50 text-blue-600"
      />

      <StatCard
        label="Total Members"
        value={totalMembers}
        icon={Users}
        iconStyle="bg-violet-50 text-violet-600"
      />

      <StatCard
        label="Completed Tasks"
        value={completedTasks}
        icon={CheckCircle2}
        iconStyle="bg-emerald-50 text-emerald-600"
      />
    </section>
  );
}
