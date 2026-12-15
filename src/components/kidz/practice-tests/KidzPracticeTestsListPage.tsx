import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Target, AlertCircle } from "lucide-react";
import { practiceTestService } from "@/services/practiceTest/practiceTestService";
import { useStudentCourses } from "@/hooks/kidz/useStudentCourses";
import { useAuth } from "@/contexts/AuthContext";
import { useAppState } from "@/lib/kidz/kidz-app-state";
import { useDocumentMeta } from "@/lib/kidz/kidz-meta";
import type { PracticeTestSummary } from "@/types/practiceTest";
import { KidzPracticeTestCard } from "./KidzPracticeTestCard";

const SAMPLE_KIDZ_TESTS: PracticeTestSummary[] = [
  {
    id: "kidz-pt-1",
    courseId: "sample-c-1",
    title: "Algebra Speed Round",
    description: "Sharpen your math skills with fun puzzles, number challenges, and brain-teasing calculations.",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "Math",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
  {
    id: "kidz-pt-2",
    courseId: "sample-c-2",
    title: "Periodic table sprint",
    description: "Discover the elements, decode chemical symbols, and master the periodic table one challenge at a time!",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "Science",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
  {
    id: "kidz-pt-3",
    courseId: "sample-c-3",
    title: "Python Syntax Check",
    description: "Think like a programmer, solve logic puzzles, and discover the exciting world of technology.",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "Coding",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
  {
    id: "kidz-pt-4",
    courseId: "sample-c-4",
    title: "Grammar glow up",
    description: "Level up your vocabulary, grammar, spelling, and reading skills with interactive challenges.",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "English",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
  {
    id: "kidz-pt-5",
    courseId: "sample-c-5",
    title: "Music Theory basics",
    description: "Test your musical knowledge by exploring instruments, rhythms, melodies, and music genres.",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "Music",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
  {
    id: "kidz-pt-6",
    courseId: "sample-c-6",
    title: "World Capitalize Blitz",
    description: "Discover amazing facts about the world, famous personalities, animals, history, and geography.",
    thumbnail: "",
    passPercentage: 50,
    questionCount: 12,
    durationMinutes: 8,
    averageScore: 70,
    maxAttempts: 3,
    category: "Geography",
    difficulty: "Beginner",
    status: "PUBLISHED",
  },
];

export function KidzPracticeTestsListPage() {
  useDocumentMeta(
    "Practice Test - EDVANZ Kidz",
    "Short, fast, and weirdly addictive practice tests for kids.",
  );

  const { user } = useAuth();
  const { quizScores } = useAppState();
  const { enrolledCourses } = useStudentCourses();
  const [tests, setTests] = useState<PracticeTestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchedUserRef = useRef<string | null>(null);

  const fetchTests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await practiceTestService.getPracticeTests(undefined, user?.id);
      if (Array.isArray(data) && data.length > 0) {
        setTests(data);
      } else {
        // Fallback to sample kidz practice tests matching design
        setTests(SAMPLE_KIDZ_TESTS);
      }
    } catch {
      setTests(SAMPLE_KIDZ_TESTS);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    const currentId = user?.id || "anon";
    if (fetchedUserRef.current === currentId && tests.length > 0) return;
    fetchedUserRef.current = currentId;
    fetchTests();
  }, [user?.id, fetchTests, tests.length]);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 pb-12">
      {/* Header matching Screenshot 1 */}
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
          <h2 className="text-lg font-black text-slate-800">Loading practice tests...</h2>
          <p className="text-xs text-slate-400 font-semibold mt-1">
            Fetching the latest fun challenges.
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
          <AlertCircle className="size-8 mx-auto mb-2 text-red-500" />
          <p className="font-bold">{error}</p>
          <button
            onClick={() => fetchTests()}
            className="mt-3 rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tests.map((test) => (
            <KidzPracticeTestCard
              key={test.id}
              test={test}
              bestScore={quizScores[test.title] ?? undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
export default KidzPracticeTestsListPage;
