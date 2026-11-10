import { Plus, Sparkles } from "lucide-react";

interface WelcomeSectionProps {
  userName: string;
  onCreateRoom: () => void;
}

export function WelcomeSection({
  userName,
  onCreateRoom,
}: WelcomeSectionProps) {
  return (
    <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-blue-600">
          <Sparkles size={15} />
          Your collaborative learning space
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Welcome back, {userName}
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Organize your studies and make progress together.
        </p>
      </div>

      <button
        type="button"
        onClick={onCreateRoom}
        className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700"
      >
        <Plus size={18} />
        Create study room
      </button>
    </section>
  );
}
