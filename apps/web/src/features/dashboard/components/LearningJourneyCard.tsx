import { CalendarDays } from "lucide-react";

export function LearningJourneyCard() {
  return (
    <section className="mt-9 rounded-[20px] border border-slate-200/80 bg-white p-6 shadow-sm shadow-slate-200/30">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
          <CalendarDays size={21} />
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-800">
            Your learning journey
          </h3>

          <p className="mt-1 text-xs text-slate-400">
            Study sessions and learning activity will appear here.
          </p>
        </div>
      </div>
    </section>
  );
}
