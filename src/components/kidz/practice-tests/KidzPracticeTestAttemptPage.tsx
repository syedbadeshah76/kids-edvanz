import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Clock, Flame, Zap, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { practiceTestService } from "@/services/practiceTest/practiceTestService";
import { useDocumentMeta } from "@/lib/kidz/kidz-meta";
import type { AttemptState, PracticeTestQuestion } from "@/types/practiceTest";

const SAMPLE_QUESTIONS: PracticeTestQuestion[] = [
  {
    id: "q-1",
    attemptQuestionId: "aq-1",
    index: 1,
    text: "If y = 2x + 1 and x = 3, y = ?",
    points: 5,
    type: "SINGLE_CHOICE",
    options: [
      { id: "A", text: "5" },
      { id: "B", text: "6" },
      { id: "C", text: "7" },
      { id: "D", text: "8" },
    ],
  },
  {
    id: "q-2",
    attemptQuestionId: "aq-2",
    index: 2,
    text: "Solve for a: 3a - 4 = 11",
    points: 5,
    type: "SINGLE_CHOICE",
    options: [
      { id: "A", text: "3" },
      { id: "B", text: "5" },
      { id: "C", text: "7" },
      { id: "D", text: "9" },
    ],
  },
  {
    id: "q-3",
    attemptQuestionId: "aq-3",
    index: 3,
    text: "Simplify: 2(x + 5)",
    points: 5,
    type: "SINGLE_CHOICE",
    options: [
      { id: "A", text: "2x + 5" },
      { id: "B", text: "2x + 10" },
      { id: "C", text: "x + 10" },
      { id: "D", text: "2x" },
    ],
  },
];

export function KidzPracticeTestAttemptPage() {
  const { testId = "", attemptId = "" } = useParams<{
    testId: string;
    attemptId: string;
  }>();
  const navigate = useNavigate();

  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [questions, setQuestions] = useState<PracticeTestQuestion[]>(SAMPLE_QUESTIONS);
  const [currentIdx, setCurrentIdx] = useState(1); // 1-based index
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(45 * 60);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);

  useDocumentMeta("Attempt Practice Test - EDVANZ Kidz", "Answer quiz questions and submit your attempt");

  // Load attempt questions
  useEffect(() => {
    let alive = true;
    setLoading(true);

    practiceTestService
      .getAttempt(attemptId)
      .then((a) => {
        if (!alive) return;
        if (a.status === "COMPLETED" || a.status === "SUBMITTED") {
          navigate(`/kidz/practice-tests/${testId}/result/${attemptId}`, { replace: true });
          return;
        }
        setAttempt(a);
        if (Array.isArray(a.questions) && a.questions.length > 0) {
          setQuestions(a.questions);
        } else {
          setQuestions(SAMPLE_QUESTIONS);
        }

        // Restore previously selected answers if any
        const restored: Record<string, string> = {};
        (a.answers || []).forEach((ans) => {
          const key = String(ans.attemptQuestionId || ans.questionId);
          const val = ans.selectedAnswers?.[0] || ans.selectedOptionId || "";
          if (val) restored[key] = val;
        });
        setSelectedAnswers(restored);

        const startMs = new Date(a.startedAt).getTime();
        const serverMs = new Date(a.serverNow || Date.now()).getTime();
        const elapsed = Math.floor((serverMs - startMs) / 1000);
        const total = (a.durationMinutes || 45) * 60;
        setRemainingSeconds(Math.max(10, total - elapsed));
      })
      .catch(() => {
        if (alive) {
          // Use sample questions for kidz preview
          setQuestions(SAMPLE_QUESTIONS);
          setRemainingSeconds(10 * 60);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [attemptId, testId, navigate]);

  // Timer countdown
  useEffect(() => {
    if (remainingSeconds <= 0 || submitting) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void handleSubmit("timeout");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [remainingSeconds, submitting]);

  const currentQuestion = questions[currentIdx - 1] || questions[0];
  const totalQuestions = questions.length;
  const progressPercent = totalQuestions > 0 ? Math.round((currentIdx / totalQuestions) * 100) : 0;

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}m : ${secs.toString().padStart(2, "0")}s`;
  };

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return;
    const qKey = String(currentQuestion.attemptQuestionId || currentQuestion.id);
    setSelectedAnswers((prev) => ({
      ...prev,
      [qKey]: optionId,
    }));

    // Update locally in attempt state so submitAssessment has immediate answers
    if (attempt) {
      setAttempt((prevAttempt) => {
        if (!prevAttempt) return null;
        return {
          ...prevAttempt,
          answers: prevAttempt.answers.map((a) =>
            String(a.questionId) === String(currentQuestion.id) ||
            a.attemptQuestionId === currentQuestion.attemptQuestionId
              ? {
                  ...a,
                  selectedOptionId: optionId,
                  selectedAnswers: [optionId],
                }
              : a
          ),
        };
      });
    }

    // Save answer to service with correct signature:
    // saveAnswer(attemptId, questionId, selectedOptionId, selectedAnswers)
    practiceTestService.saveAnswer(attemptId, currentQuestion.id, optionId, [optionId]);
  };

  const handleNext = () => {
    if (currentIdx < totalQuestions) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 1) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const handleCancel = () => {
    if (window.confirm("Are you sure you want to exit? Your progress may be lost.")) {
      navigate(`/kidz/practice-tests/${testId}`);
    }
  };

  const handleSubmit = useCallback(
    async (reason: "user" | "timeout" = "user") => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);

      try {
        await practiceTestService.submitAssessment(attemptId);
        if (reason === "timeout") {
          toast.info("Time is up! Your practice test has been submitted.");
        } else {
          toast.success("Practice test submitted successfully!");
        }
        navigate(`/kidz/practice-tests/${testId}/result/${attemptId}`, { replace: true });
      } catch (err) {
        console.error("Submission failed:", err);
        submittedRef.current = false;
        setSubmitting(false);
        toast.error("Submission failed. Please check your connection and try again.");
      }
    },
    [attemptId, testId, navigate]
  );

  const letters = ["A", "B", "C", "D", "E", "F"];
  const currentKey = currentQuestion ? String(currentQuestion.attemptQuestionId || currentQuestion.id) : "";
  const currentAnswer = selectedAnswers[currentKey];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-12">
      {/* Page Header matching screenshots 3 & 4 */}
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
          <h2 className="text-lg font-black text-slate-800">Preparing your questions...</h2>
        </div>
      ) : (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          {/* Top Badges Row matching screenshots 3 & 4 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/60 px-3 py-1 text-xs font-black text-emerald-800">
                <span className="size-2 rounded-full bg-emerald-500" />
                Question {currentIdx} of {totalQuestions}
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
              <span>{formatTimer(remainingSeconds)}</span>
            </div>
          </div>

          {/* Question Box */}
          <div className="space-y-4">
            <p className="text-xs font-black uppercase tracking-wider text-slate-500">
              {attempt?.testTitle ? `${attempt.testTitle}` : "MATH : Algebra Speed Round"}
            </p>

            <div className="flex items-center justify-between">
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                {currentIdx}. {currentQuestion?.text}
              </h3>
              <span className="text-xs font-black text-slate-600 shrink-0 ml-4">
                {progressPercent}%
              </span>
            </div>

            {/* Blue Progress Bar matching screenshot */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* 2x2 Options Grid matching screenshots 3 & 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            {(currentQuestion?.options || []).map((opt, oIdx) => {
              const letter = letters[oIdx] || "A";
              const isSelected =
                currentAnswer === opt.id ||
                currentAnswer === letter ||
                (currentAnswer != null && String(currentAnswer) === String(opt.id));

              return (
                <button
                  type="button"
                  key={opt.id || oIdx}
                  onClick={() => handleSelectOption(opt.id || letter)}
                  className={`flex items-center gap-4 rounded-2xl p-4 text-left transition-all cursor-pointer border-2 ${
                    isSelected
                      ? "border-[#2563eb] bg-[#e0e7ff]/80 shadow-xs"
                      : "border-transparent bg-[#EEF2FF] hover:bg-[#e0e7ff]/60"
                  }`}
                >
                  <div
                    className={`size-9 rounded-full font-black text-sm flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? "bg-[#2563eb] text-white"
                        : "bg-[#2563eb] text-white"
                    }`}
                  >
                    {letter}
                  </div>
                  <span className="text-base font-bold text-slate-900 truncate">
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Navigation Buttons matching Screenshots 3 & 4 */}
          <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100">
            {currentIdx === 1 ? (
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-full border border-slate-300 bg-white px-7 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePrev}
                className="rounded-full border border-slate-300 bg-white px-7 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
              >
                Previous
              </button>
            )}

            {currentIdx < totalQuestions ? (
              <button
                type="button"
                onClick={handleNext}
                className="rounded-full border border-[#2563eb] bg-white px-8 py-2.5 text-xs font-black text-[#2563eb] hover:bg-blue-50 transition-all cursor-pointer"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit("user")}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#2563eb] px-9 py-2.5 text-xs font-black text-white hover:bg-blue-700 shadow-md transition-all active:scale-95 disabled:opacity-75 cursor-pointer"
              >
                {submitting && <Loader2 className="size-3.5 animate-spin text-white" />}
                <span>Submit</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
export default KidzPracticeTestAttemptPage;
