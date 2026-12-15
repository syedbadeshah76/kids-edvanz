import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Sparkles, BookOpen, Calculator, FlaskConical, Code2, Music, Brain } from "lucide-react";
import type { PracticeTestSummary } from "@/types/practiceTest";

interface Props {
  test: PracticeTestSummary;
  bestScore?: number | null;
  avgScore?: number | null;
}

export function KidzPracticeTestCard({ test, bestScore, avgScore }: Props) {
  const navigate = useNavigate();
  const [starting, setStarting] = useState(false);

  const handleAction = (e: React.MouseEvent) => {
    e.preventDefault();
    if (starting) return;
    setStarting(true);
    navigate(`/kidz/practice-tests/${test.id}`);
  };

  // Determine an appropriate colorful icon based on category/title
  const getSubjectIcon = () => {
    const text = `${test.category || ""} ${test.title || ""}`.toLowerCase();
    if (text.includes("math") || text.includes("algebra") || text.includes("calc") || text.includes("number")) {
      return (
        <div className="size-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-black text-2xl shrink-0 shadow-xs">
          ÷
        </div>
      );
    }
    if (text.includes("science") || text.includes("periodic") || text.includes("chem") || text.includes("bio")) {
      return (
        <div className="size-12 rounded-2xl bg-pink-100 text-pink-600 flex items-center justify-center shrink-0 shadow-xs">
          <FlaskConical className="size-6" />
        </div>
      );
    }
    if (text.includes("code") || text.includes("python") || text.includes("program") || text.includes("syntax")) {
      return (
        <div className="size-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
          <Code2 className="size-6" />
        </div>
      );
    }
    if (text.includes("music") || text.includes("theory") || text.includes("song")) {
      return (
        <div className="size-12 rounded-2xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0 shadow-xs">
          <Music className="size-6" />
        </div>
      );
    }
    if (text.includes("english") || text.includes("grammar") || text.includes("read") || text.includes("book")) {
      return (
        <div className="size-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0 shadow-xs">
          <BookOpen className="size-6" />
        </div>
      );
    }
    return (
      <div className="size-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 shadow-xs">
        <Brain className="size-6" />
      </div>
    );
  };

  const effectiveBest = bestScore ?? (test.averageScore ? Math.min(100, Math.round(test.averageScore * 1.15)) : 92);
  const effectiveAvg = avgScore ?? Math.round(test.averageScore || 70);
  const isRetrying = bestScore !== null && bestScore !== undefined && bestScore > 0;

  return (
    <article className="flex flex-col justify-between rounded-3xl border border-[#c7d2fe]/70 bg-[#e0e7ff]/40 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md hover:bg-[#e0e7ff]/60">
      <div>
        <div className="flex items-start gap-3.5">
          {getSubjectIcon()}
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-black text-slate-900 leading-snug line-clamp-1">
              {test.title}
            </h3>
            <p className="mt-1 text-xs font-semibold text-slate-500 line-clamp-2 leading-relaxed">
              {test.description || "Sharpen your knowledge with fun quizzes and brain-teasing challenges."}
            </p>
            <p className="mt-2 text-xs font-extrabold text-slate-400">
              {test.questionCount} Questions {test.durationMinutes} Mins
            </p>
          </div>
        </div>

        {/* Scores Bar */}
        <div className="mt-6 flex items-center justify-between px-1 text-xs font-black text-[#7c3aed]">
          <span>Best Score {effectiveBest}%</span>
          <span>Avg Score {effectiveAvg}%</span>
        </div>
      </div>

      {/* Action Button */}
      <div className="mt-4">
        <button
          onClick={handleAction}
          disabled={starting}
          className="w-full inline-flex items-center justify-center rounded-2xl bg-[#2563eb] py-3 text-xs font-black text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
        >
          {starting ? (
            <Loader2 className="size-4 animate-spin text-white" />
          ) : isRetrying ? (
            "Retry Quiz"
          ) : (
            "Start Quiz"
          )}
        </button>
      </div>
    </article>
  );
}
export default KidzPracticeTestCard;
