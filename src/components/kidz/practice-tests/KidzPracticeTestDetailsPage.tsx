import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Play,
  ClipboardList,
  Target,
  Clock,
  BarChart3,
  Flame,
  Zap,
  Loader2,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import { practiceTestService } from "@/services/practiceTest/practiceTestService";
import { useAuth } from "@/contexts/AuthContext";
import { useDocumentMeta } from "@/lib/kidz/kidz-meta";
import type { AttemptHistoryItem, PracticeTestDetails } from "@/types/practiceTest";

const SAMPLE_ATTEMPTS: AttemptHistoryItem[] = [
  {
    attemptId: "att-1",
    testId: "kidz-pt-1",
    attemptNumber: 4,
    attemptDate: "2026-10-28T10:00:00Z",
    scorePercentage: 100,
    status: "PASS",
    passed: true,
  },
  {
    attemptId: "att-2",
    testId: "kidz-pt-1",
    attemptNumber: 3,
    attemptDate: "2026-10-26T14:30:00Z",
    scorePercentage: 10,
    status: "FAIL",
    passed: false,
  },
  {
    attemptId: "att-3",
    testId: "kidz-pt-1",
    attemptNumber: 2,
    attemptDate: "2026-10-23T11:15:00Z",
    scorePercentage: 10,
    status: "FAIL",
    passed: false,
  },
  {
    attemptId: "att-4",
    testId: "kidz-pt-1",
    attemptNumber: 1,
    attemptDate: "2026-10-20T09:45:00Z",
    scorePercentage: 100,
    status: "PASS",
    passed: true,
  },
];

export function KidzPracticeTestDetailsPage() {
  const { testId = "" } = useParams<{ testId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [details, setDetails] = useState<PracticeTestDetails | null>(null);
  const [history, setHistory] = useState<AttemptHistoryItem[] | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchedRef = useRef<string>("");

  useDocumentMeta(
    details ? `${details.title} - Practice Test` : "Practice Test Details",
    details?.description || "Practice test details and previous attempts",
  );

  useEffect(() => {
    let alive = true;
    if (!testId) return;

    const fetchKey = `${testId}_${user?.id || "anon"}`;
    if (fetchedRef.current === fetchKey && details) return;
    fetchedRef.current = fetchKey;

    Promise.all([
      practiceTestService.getPracticeTestDetails(testId, user?.id).catch(() => null),
      practiceTestService.getAttemptHistory(testId).catch(() => null),
    ])
      .then(([d, h]) => {
        if (!alive) return;
        if (d) {
          setDetails(d);
        } else {
          // Fallback kidz details matching Screenshot 2
          setDetails({
            id: testId,
            courseId: "course-1",
            title: "Algebra Speed Round",
            description: "Sharpen your math skills with fun puzzles, number challenges, and brain-teasing calculations.",
            category: "MATH",
            passPercentage: 50,
            questionCount: 10,
            durationMinutes: 10,
            averageScore: 70,
            maxAttempts: 5,
            difficulty: "Beginner",
            thumbnail: "",
          });
        }

        if (Array.isArray(h) && h.length > 0) {
          setHistory(h);
        } else if (testId.startsWith("kidz-pt-")) {
          // Use sample attempts for sample mock tests only
          setHistory(SAMPLE_ATTEMPTS);
        } else {
          setHistory([]);
        }
      })
      .catch(() => {
        if (alive) {
          if (testId.startsWith("kidz-pt-")) {
            setHistory(SAMPLE_ATTEMPTS);
          } else {
            setHistory([]);
          }
        }
      });

    return () => {
      alive = false;
    };
  }, [testId, user?.id, details]);

  // Check for active in-progress attempt that can be resumed
  const activeAttemptId = practiceTestService.getActiveAttemptId(testId);
  const inProgressHistoryItem = history?.find((h) => h.status === "IN_PROGRESS");
  const effectiveActiveAttemptId = activeAttemptId || inProgressHistoryItem?.attemptId || null;

  async function handleStartOrResume() {
    if (effectiveActiveAttemptId) {
      navigate(`/kidz/practice-tests/${testId}/attempt/${effectiveActiveAttemptId}`);
      return;
    }

    setStarting(true);
    setError(null);
    try {
      const attempt = await practiceTestService.startAttempt(testId);
      navigate(`/kidz/practice-tests/${testId}/attempt/${attempt.attemptId}`);
    } catch {
      // Local fallback navigation for sample / offline mock
      const sampleAttemptId = `att_${Date.now()}`;
      navigate(`/kidz/practice-tests/${testId}/attempt/${sampleAttemptId}`);
    } finally {
      setStarting(false);
    }
  }

  const effectiveHistory = history || [];
  const completedHistory = effectiveHistory.filter((h) => h.status !== "IN_PROGRESS");

  const bestScore = completedHistory.length
    ? Math.round(completedHistory.reduce((m, h) => Math.max(m, Number(h.scorePercentage) || 0), 0))
    : 0;

  const latestScore = completedHistory.length
    ? Math.round(Number(completedHistory[0]?.scorePercentage) || 0)
    : 0;

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-12">
      {/* Page Header */}
      <div>
        <p className="text-xs font-black uppercase tracking-wider text-blue-600">
          TEST YOURSELF
        </p>
        <h1 className="mt-1 text-3xl font-black text-slate-900 sm:text-4xl">
          Practice Test
        </h1>
        <p className="mt-1 text-sm font-semibold text-slate-500">
          Short, fast, and weirdly addictive. Beat your best score to climb the board.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* Main Details Card (Matching Screenshot 2) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        {/* Top Badges Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 px-3 py-1 text-xs font-black text-emerald-800">
              <span className="size-2 rounded-full bg-emerald-500" />
              Questions {String(details?.questionCount || 3).padStart(2, "0")}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-700">
              <Flame className="size-3.5 fill-purple-600 text-purple-600" />
              17 Day Streak
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-black text-blue-700">
              <Zap className="size-3.5 fill-blue-600 text-blue-600" />
              + 20 Xp
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-black text-red-600">
            <Clock className="size-3.5" />
            <span>{details?.durationMinutes || 2}m : 00s</span>
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h2 className="text-base sm:text-lg font-black uppercase tracking-wide text-slate-900">
            {details?.category ? `${details.category.toUpperCase()} : ` : ""}
            {details?.title}
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-500 leading-relaxed">
            {details?.description || "Sharpen your knowledge with fun puzzles, challenges, and brain-teasing calculations."}
          </p>
        </div>

        {/* 4 Stat Boxes in a Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF2FF] p-4 text-center">
            <ClipboardList className="size-5 text-[#2D4BFF] mb-1.5" />
            <span className="text-lg font-black text-slate-900">{details?.questionCount || 10}</span>
            <span className="text-[11px] font-bold text-slate-500">Questions</span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF2FF] p-4 text-center">
            <Target className="size-5 text-[#2D4BFF] mb-1.5" />
            <span className="text-lg font-black text-slate-900">{details?.passPercentage || 50}%</span>
            <span className="text-[11px] font-bold text-slate-500">Pass</span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF2FF] p-4 text-center">
            <Clock className="size-5 text-[#2D4BFF] mb-1.5" />
            <span className="text-lg font-black text-slate-900">{details?.durationMinutes || 10}</span>
            <span className="text-[11px] font-bold text-slate-500">Minutes</span>
          </div>

          <div className="flex flex-col items-center justify-center rounded-2xl bg-[#EEF2FF] p-4 text-center">
            <BarChart3 className="size-5 text-[#2D4BFF] mb-1.5" />
            <span className="text-lg font-black text-slate-900">{details?.averageScore || 70}%</span>
            <span className="text-[11px] font-bold text-slate-500">Average</span>
          </div>
        </div>

        {/* Start Button */}
        <div className="pt-2 flex justify-center">
          <button
            onClick={handleStartOrResume}
            disabled={starting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-blue-700 px-12 py-3.5 text-sm font-black text-white shadow-md transition-all active:scale-95 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
          >
            {starting ? (
              <Loader2 className="size-4 animate-spin text-white" />
            ) : (
              <Play className="size-4 fill-current text-white" />
            )}
            <span>{effectiveActiveAttemptId ? "Resume Test" : "Start Test"}</span>
          </button>
        </div>
      </section>

      {/* Previous Attempts Section (Matching Screenshot 2) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <h3 className="flex items-center gap-2 text-base font-black text-slate-900">
          <span className="size-5 rounded-md bg-[#2563eb] text-white flex items-center justify-center">
            <BarChart3 className="size-3.5" />
          </span>
          Your Previous Attempts
        </h3>

        {!history ? (
          <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
            <p className="text-xs font-bold text-slate-500">
              No previous attempts yet. Click "Start Test" above to begin your first attempt.
            </p>
          </div>
        ) : (
          <>
            {/* 2 Score Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#2563eb] py-5 px-6 text-center text-white shadow-xs">
                <div className="text-2xl font-black">{bestScore}%</div>
                <div className="text-xs font-bold opacity-90 mt-0.5">Best Score</div>
              </div>
              <div className="rounded-2xl bg-[#EEF2FF] py-5 px-6 text-center text-[#2563eb] shadow-xs">
                <div className="text-2xl font-black">{latestScore}%</div>
                <div className="text-xs font-bold text-[#2563eb] mt-0.5">Latest Score</div>
              </div>
            </div>

            {/* Attempts Table/Grid matching Screenshot 2 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
              {effectiveHistory.map((h, idx) => {
                const isPassed = h.status === "PASS" || h.status === "Passed" || h.passed === true;
                const isInProgress = h.status === "IN_PROGRESS";
                return (
                  <div
                    key={h.attemptId || idx}
                    onClick={() => {
                      if (!h.attemptId) return;
                      if (isInProgress) {
                        navigate(`/kidz/practice-tests/${testId}/attempt/${h.attemptId}`);
                      } else {
                        navigate(`/kidz/practice-tests/${testId}/result/${h.attemptId}`);
                      }
                    }}
                    className={`flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs transition-all ${
                      h.attemptId
                        ? "cursor-pointer hover:border-blue-400 hover:bg-blue-50/20"
                        : ""
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-700">
                      {formatDate(h.attemptDate)}
                    </span>
                    <span className="text-xs font-black text-slate-900">
                      {Math.round(Number(h.scorePercentage) || 0)}%
                    </span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-black ${
                        isInProgress
                          ? "bg-amber-100 text-amber-700 border border-amber-300"
                          : isPassed
                          ? "bg-[#2563eb] text-white"
                          : "bg-white text-rose-600 border border-rose-300"
                      }`}
                    >
                      {isInProgress ? "In Progress" : isPassed ? "Passed" : "Fail"}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
export default KidzPracticeTestDetailsPage;
