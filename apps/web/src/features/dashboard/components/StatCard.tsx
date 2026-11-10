import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconStyle: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  iconStyle,
}: StatCardProps) {
  return (
    <article className="rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>

        <div className={`rounded-xl p-2.5 ${iconStyle}`}>
          <Icon size={19} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold text-slate-900">{value}</p>
    </article>
  );
}
