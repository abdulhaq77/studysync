import type { PropsWithChildren } from "react";
import { GraduationCap, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

interface AuthLayoutProps extends PropsWithChildren {
  title: string;
  description: string;
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-4 py-10">
      <div className="w-full max-w-[460px]">
        <Link to="/" className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-blue-600 text-white">
            <GraduationCap size={25} />
          </div>

          <span className="text-2xl font-bold tracking-tight text-slate-900">
            StudySync
          </span>
        </Link>

        <div className="rounded-[20px] border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Sparkles size={22} />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {description}
            </p>
          </div>

          {children}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          StudySync · Learn better together
        </p>
      </div>
    </div>
  );
}
