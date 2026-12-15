import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Target,
  HelpCircle,
  X,
  Clock,
  Eye,
  ChevronLeft,
  RotateCw,
  Award,
  CheckCircle2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { practiceTestService } from "@/services/practiceTest/practiceTestService";
import { ScoreMeter } from "@/components/practice-tests/ScoreMeter";
import { MetricRing } from "@/components/practice-tests/MetricRing";
import { DetailedReview } from "@/components/practice-tests/DetailedReview";
import { useDocumentMeta } from "@/lib/kidz/kidz-meta";
import type { PracticeTestResult, PracticeTestDetails } from "@/types/practiceTest";

export function KidzPracticeTestResultPage() {
  const { testId = "", attemptId = "" } = useParams<{
    testId: string;
    attemptId: string;
  }>();
  const navigate = useNavigate();

  const [result, setResult] = useState<PracticeTestResult | null>(null);
  const [details, setDetails] = useState<PracticeTestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [showReview, setShowReview] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta("Practice Test Result - EDVANZ Kidz", "View your test score and performance insights");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    Promise.all([
      practiceTestService.getResult(attemptId).catch(() => null),
      practiceTestService.getPracticeTestDetails(testId).catch(() => null),
    ])
      .then(([r, d]) => {
        if (!alive) return;
        if (r) {
          setResult(r);
        } else {
          // Check localStorage cache
          let stored: PracticeTestResult | null = null;
          try {
            const raw = window.localStorage.getItem(`edvanz.pt.result.${attemptId}`);
            if (raw) stored = JSON.parse(raw);
          } catch {}

          if (stored) {
            setResult(stored);
          } else {
            setError("Could not load your assessment results.");
          }
        }

        if (d) setDetails(d);
      })
      .catch((err) => {
        if (alive) {
          console.error("Failed to load result:", err);
          setError("Failed to load your test result.");
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [attemptId, testId]);

  const handleRetake = async () => {
    if (retaking) return;
    setRetaking(true);
    try {
      const newAttempt = await practiceTestService.startAttempt(testId);
      navigate(`/kidz/practice-tests/${testId}/attempt/${newAttempt.attemptId}`);
    } catch (err) {
      console.error("Retake attempt failed:", err);
      toast.error("Could not start a new attempt. Please try again.");
    } finally {
      setRetaking(false);
    }
  };

  const finalScore = result ? Math.round(Number(result.scorePercentage) || 0) : 0;
  const totalQuestions = result
    ? Number(result.totalQuestions) || (result.review?.length ?? 10)
    : 10;
  const correctCount = result ? Number(result.correctCount) || 0 : 0;
  const wrongCount = result ? Number(result.wrongCount) || 0 : 0;
  const unansweredCount = result ? Number(result.unansweredCount) || 0 : 0;

  // Format time taken display
  const timeTakenDisplay = () => {
    const sec = Number(result?.timeTakenSeconds ?? result?.timeSpentSeconds ?? 0);
    if (sec >= 3600) {
      const hrs = Math.round(sec / 3600);
      return { val: String(hrs), unit: hrs > 1 ? "Hours" : "Hour" };
    }
    const mins = Math.max(1, Math.round(sec / 60));
    return { val: String(mins), unit: mins > 1 ? "Mins" : "Min" };
  };

  const timeInfo = timeTakenDisplay();
  const passingScore = Math.round(Number(result?.passPercentage ?? details?.passPercentage ?? 50));
  const isPassed = result?.passed ?? (finalScore >= passingScore);

  const getScoreHeadline = () => {
    if (finalScore >= 80) return "Your Score is Awesome";
    if (isPassed) return "Good Job! You Passed";
    if (finalScore >= 40) return "Great Effort!";
    return "Keep Practicing!";
  };

  const resolvedCourseId = result?.courseId || details?.courseId || "";

  const handleBackToCourse = () => {
    if (resolvedCourseId) {
      navigate(`/kidz/courses/${resolvedCourseId}`);
    } else {
      navigate(`/kidz/practice-tests/${testId}`);
    }
  };

  const performanceInsightText =
    result?.performanceInsight ||
    (isPassed
      ? "Your results show excellent progress and a high level of subject mastery. You successfully answered most questions while maintaining a strong accuracy rate. Continue practicing advanced concepts to improve retention and move closer to a perfect score."
      : "Your attempt indicates room for improvement. Revisit the course lessons, focus on the questions you missed, and retake the assessment to strengthen your understanding.");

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

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="size-10 animate-spin text-blue-600 mb-4" />
          <h2 className="text-lg font-black text-slate-800">Calculating your results...</h2>
        </div>
      ) : error && !result ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center text-red-700 space-y-4">
          <AlertCircle className="size-10 mx-auto text-red-500" />
          <h2 className="text-lg font-black">{error}</h2>
          <button
            onClick={() => navigate(`/kidz/practice-tests/${testId}`)}
            className="rounded-full bg-red-600 px-6 py-2.5 text-xs font-black text-white hover:bg-red-700 cursor-pointer"
          >
            Back to Practice Test Details
          </button>
        </div>
      ) : (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-10 shadow-sm space-y-8">
          {/* Top Header matching Screenshot 5 */}
          <h2 className="text-2xl sm:text-3xl font-black text-[#1E52D6] text-center">
            {getScoreHeadline()}
          </h2>

          {/* 2-Column Result Layout matching Screenshot 5 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            {/* Left Column: Big Circular Score Meter */}
            <div className="flex flex-col items-center justify-center p-2">
              <ScoreMeter score={finalScore} outOf={totalQuestions} />
            </div>

            {/* Right Column: 4 Metric Cards + Performance Insight */}
            <div className="space-y-4">
              {/* 2x2 Metric Cards Grid */}
              <div className="grid grid-cols-2 gap-3">
                <MetricRing
                  label="Correct Answers"
                  icon={<Target className="size-3.5 text-[#2D4BFF]" />}
                  value={totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0}
                  centerText={String(correctCount)}
                  subtext={`out of ${totalQuestions}`}
                  color="#2D4BFF"
                />

                <MetricRing
                  label="Unanswered"
                  icon={<HelpCircle className="size-3.5 text-amber-500" />}
                  value={totalQuestions > 0 ? (unansweredCount / totalQuestions) * 100 : 0}
                  centerText={String(unansweredCount)}
                  subtext={unansweredCount === 1 ? "Question" : "Questions"}
                  color="#F59E0B"
                />

                <MetricRing
                  label="Wrong Answers"
                  icon={<X className="size-3.5 text-rose-500" />}
                  value={totalQuestions > 0 ? (wrongCount / totalQuestions) * 100 : 0}
                  centerText={String(wrongCount)}
                  subtext={`out of ${totalQuestions}`}
                  color="#EF4444"
                />

                <MetricRing
                  label="Time Taken"
                  icon={<Clock className="size-3.5 text-[#2D4BFF]" />}
                  value={75}
                  centerText={timeInfo.val}
                  subtext={timeInfo.unit}
                  color="#2D4BFF"
                />
              </div>

              {/* Performance Insight Card matching Screenshot 5 */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-1.5">
                <h4 className="text-sm font-black text-slate-900">
                  Performance Insight
                </h4>
                <p className="text-xs font-medium text-slate-500 leading-relaxed">
                  {performanceInsightText}
                </p>
              </div>

              {/* Action Links */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReview(!showReview)}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-black text-slate-700 hover:text-blue-600 transition-colors py-1 cursor-pointer"
                >
                  <Eye className="size-3.5" />
                  <span>{showReview ? "Hide Detailed View" : "Show Detailed View"}</span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleBackToCourse}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="size-4" />
                    <span>Back to course</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRetake}
                    disabled={retaking}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2563eb] hover:bg-blue-700 px-6 py-2.5 text-xs font-black text-white shadow-md transition-all active:scale-95 disabled:opacity-75 cursor-pointer"
                  >
                    {retaking ? (
                      <Loader2 className="size-3.5 animate-spin text-white" />
                    ) : (
                      <RotateCw className="size-3.5" />
                    )}
                    <span>Retake Test</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Review Section when expanded */}
          {showReview && (
            <div className="pt-6 border-t border-slate-200/80 animate-in fade-in duration-300">
              <DetailedReview review={result?.review || []} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
export default KidzPracticeTestResultPage;
