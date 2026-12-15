import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Check,
  Play,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Circle,
  AlertCircle,
  RefreshCw,
  BookOpen,
  Trophy,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentMeta } from "@/lib/kidz/kidz-meta";
import { coursesService, type StudentCourseXpDTO } from "@/services/kidz/courses.service";
import { KidzQuizDialog } from "@/components/kidz/KidzQuizDialog";
import type {
  StudentCourseItemDTO,
  StudentCourseDetailDTO,
  StudentCourseDetailModuleDTO,
  StudentCourseDetailLessonDTO,
  StudentCourseDetailModuleQuizDTO,
} from "@/types/kidz/api.types";

/**
 * Format minutes/seconds or raw duration into clean label like "5 Mins" or "08 Mins"
 */
function formatDuration(
  minutes?: number | null,
  seconds?: number | null,
  rawDuration?: string,
): string {
  if (rawDuration && rawDuration.trim()) {
    const trimmed = rawDuration.trim();
    if (trimmed.toLowerCase().includes("min")) return trimmed;
    return `${trimmed} Mins`;
  }
  if (minutes != null && minutes > 0) {
    const pad = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${pad} Mins`;
  }
  if (seconds != null && seconds > 0) {
    const mins = Math.ceil(seconds / 60);
    const pad = mins < 10 ? `0${mins}` : `${mins}`;
    return `${pad} Mins`;
  }
  return "05 Mins";
}

/**
 * Winner badge with yellow crown and red ribbon matching the Figma design
 */
function WinnerBadge({ className = "size-11" }: { className?: string }) {
  return (
    <div className={`relative flex flex-col items-center justify-center shrink-0 ${className}`}>
      {/* Yellow Crown */}
      <svg viewBox="0 0 48 34" className="w-9 h-6 drop-shadow-xs" fill="none">
        <path
          d="M6 28L2 10L14 17L24 4L34 17L46 10L42 28H6Z"
          fill="#FBBF24"
          stroke="#F59E0B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="2" cy="10" r="2.5" fill="#FDE68A" stroke="#F59E0B" />
        <circle cx="24" cy="4" r="2.5" fill="#FDE68A" stroke="#F59E0B" />
        <circle cx="46" cy="10" r="2.5" fill="#FDE68A" stroke="#F59E0B" />
        <circle cx="14" cy="17" r="1.5" fill="#FDE68A" />
        <circle cx="34" cy="17" r="1.5" fill="#FDE68A" />
      </svg>
      {/* Winner Ribbon */}
      <div className="relative -mt-1 px-1.5 py-0.5 rounded-[3px] bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#E11D48] shadow-xs flex items-center justify-center">
        <span className="text-[8px] font-black tracking-wider text-white uppercase leading-none">
          WINNER
        </span>
      </div>
    </div>
  );
}

export function LearningPathPage() {
  useDocumentMeta(
    "Learning Path - EDVANZ",
    "Clear one milestone at a time. Finish the track to unlock your certificate.",
  );

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryCourseId = searchParams.get("courseId");

  // State: courses list & selected course
  const [coursesList, setCoursesList] = useState<StudentCourseItemDTO[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(queryCourseId || "ALL");
  const [activeCourseId, setActiveCourseId] = useState<string | null>(null);

  // State: course details & modules
  const [courseDetail, setCourseDetail] = useState<StudentCourseDetailDTO | null>(null);
  const [courseXp, setCourseXp] = useState<StudentCourseXpDTO | null>(null);
  const [modulesList, setModulesList] = useState<StudentCourseDetailModuleDTO[]>([]);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});

  // Loading & error states
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dropdown open state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Quiz dialog modal state
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<{ quizId?: string; title: string }>({
    quizId: undefined,
    title: "Quiz Challenge",
  });

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 1. Fetch Student Enrolled Courses (GET /student/courses?filter=ALL&page=0&size=50)
  const loadCourses = useCallback(async () => {
    setIsLoadingCourses(true);
    setError(null);
    try {
      const data = await coursesService.getStudentCoursesData("ALL", 0, 50);
      const list = data.courses.content || [];
      setCoursesList(list);

      // Determine initial active course
      if (list.length > 0) {
        let initialId = queryCourseId;
        const exists = list.some((c) => c.courseId === initialId || c.id === initialId);

        if (!exists) {
          // Prefer course in progress, otherwise first course
          const inProgressCourse = list.find((c) => c.status === "IN_PROGRESS");
          initialId = inProgressCourse?.courseId || inProgressCourse?.id || list[0].courseId || list[0].id;
        }

        if (initialId) {
          setActiveCourseId(initialId);
          if (queryCourseId) {
            setSelectedCourseId(queryCourseId);
          } else if (selectedCourseId !== "ALL") {
            setSelectedCourseId(initialId);
          }
        }
      } else {
        setActiveCourseId(null);
      }
    } catch (err: any) {
      console.warn("Failed to load student courses for learning path:", err);
      setError("Unable to load enrolled courses. Please check your connection and try again.");
    } finally {
      setIsLoadingCourses(false);
    }
  }, [queryCourseId, selectedCourseId]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // 2. Fetch Selected Course Details (GET /student/courses/{courseId} and GET /courses/{courseId})
  const loadCourseDetail = useCallback(async (courseId: string) => {
    if (!courseId) return;
    setIsLoadingDetails(true);
    setError(null);

    try {
      const [detailData, publicCourseData, progressData, xpData] = await Promise.all([
        coursesService.getStudentCourseDetails(courseId).catch(() => null),
        coursesService.getCourseById(courseId).catch(() => null),
        coursesService.getCourseProgress(courseId).catch(() => null),
        coursesService.getStudentCourseXp(courseId).catch(() => null),
      ]);

      setCourseDetail(detailData || (publicCourseData as any));
      setCourseXp(xpData);

      const compIds = progressData?.completedLessonIds || [];
      setCompletedLessonIds(compIds);

      // Student modules containing student quiz & progress info
      const studentModules = Array.isArray(detailData?.modules) ? detailData.modules : [];
      // Public modules containing the complete course curriculum structure and video lessons
      const publicModules = Array.isArray(publicCourseData?.modules) ? publicCourseData.modules : [];

      // Determine the base modules list: start with public modules (to preserve full structure & ordering),
      // then append any extra student modules that might not be in the public list
      const baseModules: any[] = [...publicModules];
      for (const sm of studentModules) {
        const smId = sm.moduleId || sm.id;
        const alreadyInBase = baseModules.some((pm: any) => {
          const pmId = pm.id || pm.moduleId;
          return (
            (pmId && smId && pmId === smId) ||
            (pm.title && sm.title && pm.title.trim().toLowerCase() === sm.title.trim().toLowerCase())
          );
        });
        if (!alreadyInBase) {
          baseModules.push(sm);
        }
      }

      // If both are empty, fallback to getModulesByCourse
      if (baseModules.length === 0) {
        try {
          const fetchedMods = await coursesService.getModulesByCourse(courseId);
          if (Array.isArray(fetchedMods) && fetchedMods.length > 0) {
            baseModules.push(...fetchedMods);
          }
        } catch {
          // Non-fatal
        }
      }

      // Enrich and merge modules with lessons and quiz data
      const enrichedModules: StudentCourseDetailModuleDTO[] = await Promise.all(
        baseModules.map(async (m: any, idx: number) => {
          const modId = String(m.id || m.moduleId || `mod-${idx}`);
          const studMod =
            studentModules.find(
              (sm: any) =>
                String(sm.moduleId || sm.id) === modId ||
                (sm.title && m.title && sm.title.trim().toLowerCase() === m.title.trim().toLowerCase()),
            ) || studentModules[idx];

          // Gather raw lessons: prefer public module lessons if available, fallback to student module
          let rawLessons =
            Array.isArray(m.lessons) && m.lessons.length > 0
              ? m.lessons
              : Array.isArray(studMod?.lessons) && studMod.lessons.length > 0
              ? studMod.lessons
              : [];

          // If still empty and modId is a genuine UUID, attempt fallback /lessons/modules/{modId}
          if (rawLessons.length === 0 && modId && !modId.startsWith("mod-")) {
            try {
              const fetched = await coursesService.getLessonsByModule(modId);
              if (Array.isArray(fetched) && fetched.length > 0) {
                rawLessons = fetched;
              }
            } catch {
              // Non-fatal
            }
          }

          const normalizedLessons: StudentCourseDetailLessonDTO[] = rawLessons.map(
            (l: any, lIdx: number) => {
              const lId = String(l.id || l.lessonId || `lesson-${idx}-${lIdx}`);
              const isDone = compIds.includes(lId) || Boolean(l.completed || l.isCompleted);
              return {
                id: lId,
                lessonId: lId,
                title: l.title || `Lesson ${lIdx + 1}`,
                duration: l.duration,
                durationMinutes:
                  l.durationMinutes ||
                  (l.videoDurationSeconds ? Math.ceil(l.videoDurationSeconds / 60) : undefined),
                durationSeconds: l.videoDurationSeconds || l.durationSeconds,
                videoUrl: l.videoUrl || l.streamUrl || l.playbackUrl,
                completed: isDone,
                isCompleted: isDone,
                inProgress: false,
                orderIndex: l.sortOrder ?? l.orderIndex ?? lIdx,
                description: l.description,
              };
            },
          );

          // Determine quiz: prefer student module quiz (contains attempted/score status), fallback to module quiz
          const rawQuiz = studMod?.quiz || m.quiz || null;
          const normalizedQuiz: StudentCourseDetailModuleQuizDTO | null = rawQuiz
            ? {
                quizId: String(rawQuiz.quizId || rawQuiz.id || ""),
                title: rawQuiz.title || "Quiz Challenge",
                durationMinutes: Number(rawQuiz.durationMinutes ?? 10),
                questionCount: Number(rawQuiz.questionCount ?? 5),
                passingPercentage: Number(rawQuiz.passingPercentage ?? 70),
                attempted: Boolean(rawQuiz.attempted),
                passed: Boolean(rawQuiz.passed),
                score: rawQuiz.score,
                remainingAttempts: rawQuiz.remainingAttempts,
                available: rawQuiz.available ?? true,
              }
            : null;

          return {
            moduleId: modId,
            id: modId,
            title: m.title || studMod?.title || `Module ${idx + 1}`,
            description: m.description || studMod?.description || null,
            durationMinutes: Number(m.durationMinutes ?? studMod?.durationMinutes ?? 0),
            progressPercentage: Number(studMod?.progressPercentage ?? 0),
            completed: Boolean(studMod?.completed),
            optional: Boolean(m.isOptional ?? studMod?.optional),
            lessons: normalizedLessons,
            quiz: normalizedQuiz,
          };
        }),
      );

      setModulesList(enrichedModules);

      // Open the first in-progress or first module by default
      if (enrichedModules.length > 0) {
        const firstIncompleteMod =
          enrichedModules.find((m) => !m.completed) || enrichedModules[0];
        setOpenModules({ [firstIncompleteMod.moduleId]: true });
      } else {
        setOpenModules({});
      }
    } catch (err: any) {
      console.warn("Failed to load course details for learning path:", err);
      setError("Unable to load course modules. Please try again.");
    } finally {
      setIsLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    if (activeCourseId) {
      loadCourseDetail(activeCourseId);
    }
  }, [activeCourseId, loadCourseDetail]);

  // Handle course dropdown change
  const handleSelectCourse = (courseId: string) => {
    if (courseId === "ALL") {
      setSelectedCourseId("ALL");
      if (coursesList.length > 0) {
        const firstId = coursesList[0].courseId || coursesList[0].id;
        setActiveCourseId(firstId);
        setSearchParams({ courseId: firstId });
      }
    } else {
      setSelectedCourseId(courseId);
      setActiveCourseId(courseId);
      setSearchParams({ courseId });
    }
    setDropdownOpen(false);
  };

  // Toggle module accordion expand/collapse
  const toggleModule = (moduleId: string) => {
    setOpenModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  // Navigate to player with selected lesson
  const handleLessonClick = (lessonId?: string) => {
    if (!activeCourseId) return;
    if (lessonId) {
      navigate(`/kidz/courses/${activeCourseId}/learn?lesson=${encodeURIComponent(lessonId)}`);
    } else {
      navigate(`/kidz/courses/${activeCourseId}/learn`);
    }
  };

  // Launch Quiz Modal or Quizzes Page
  const handleStartQuiz = (quizItem?: StudentCourseDetailModuleQuizDTO | null) => {
    if (quizItem?.quizId) {
      setActiveQuiz({
        quizId: quizItem.quizId,
        title: quizItem.title || "Quiz Challenge",
      });
      setQuizModalOpen(true);
      return;
    }

    // Check if any module in course has a quiz
    const foundQuiz = modulesList.find((m) => m.quiz?.quizId)?.quiz;
    if (foundQuiz?.quizId) {
      setActiveQuiz({
        quizId: foundQuiz.quizId,
        title: foundQuiz.title || "Quiz Challenge",
      });
      setQuizModalOpen(true);
      return;
    }

    // Default: navigate to Kidz quizzes
    navigate("/kidz/quizzes");
  };

  // Handle quiz modal close to refresh progress if attempted
  const handleQuizOpenChange = (isOpen: boolean) => {
    setQuizModalOpen(isOpen);
    if (!isOpen && activeCourseId) {
      loadCourseDetail(activeCourseId);
    }
  };

  // Compute Active In-Progress Lesson across the course
  // The first uncompleted lesson is considered "In Progress"
  let hasFoundInProgress = false;

  const currentCourseItem = coursesList.find(
    (c) => c.courseId === activeCourseId || c.id === activeCourseId,
  );

  const displayCourseTitle =
    courseDetail?.title ||
    currentCourseItem?.title ||
    "Python Quest: Code Your First Game";

  const dropdownLabel =
    selectedCourseId === "ALL"
      ? "All Courses"
      : currentCourseItem?.title || "All Courses";

  // First quiz available in the active course modules for the bottom banner
  const activeCourseQuiz = modulesList.find((m) => m.quiz?.quizId)?.quiz;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-16 px-4 sm:px-6">
      {/* ─── Header matching Figma ────────────────────────────────────────── */}
      <div>
        <p className="text-xs sm:text-sm font-bold text-blue-600 tracking-wide">
          Your Next Step
        </p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900 sm:text-4xl tracking-tight">
          Your Learning Path
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-500">
          Clear one milestone at a time. Finish the track to unlock your certificate.
        </p>
      </div>

      {/* ─── Loading State ────────────────────────────────────────────────── */}
      {isLoadingCourses && (
        <div className="rounded-3xl border border-slate-100 bg-white p-8 sm:p-10 shadow-sm animate-pulse space-y-6">
          <div className="flex items-center justify-between">
            <div className="h-7 w-64 bg-slate-200 rounded-lg" />
            <div className="h-10 w-36 bg-slate-200 rounded-full" />
          </div>
          <div className="space-y-4 pt-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 bg-slate-100 rounded-2xl" />
            ))}
          </div>
        </div>
      )}

      {/* ─── Error Alert ─────────────────────────────────────────────────── */}
      {!isLoadingCourses && error && (
        <div className="rounded-2xl border border-red-200 bg-red-50/80 p-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-5 text-red-600 shrink-0" />
            <p className="text-sm font-semibold text-red-700">{error}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (!coursesList.length) loadCourses();
              else if (activeCourseId) loadCourseDetail(activeCourseId);
            }}
            className="rounded-full bg-white text-xs font-bold hover:bg-red-50 text-red-700 border-red-200 shrink-0"
          >
            <RefreshCw className="size-3.5 mr-1.5" />
            Retry
          </Button>
        </div>
      )}

      {/* ─── Empty State: No Enrolled Courses ─────────────────────────────── */}
      {!isLoadingCourses && !error && coursesList.length === 0 && (
        <div className="rounded-3xl border border-slate-100 bg-white p-10 sm:p-14 text-center shadow-sm">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
            <BookOpen className="size-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No Enrolled Courses Found</h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            You haven't enrolled in any courses yet. Explore our fun courses and start your learning path today!
          </p>
          <div className="mt-6">
            <Button
              asChild
              className="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700"
            >
              <Link to="/kidz/explore">Explore Courses</Link>
            </Button>
          </div>
        </div>
      )}

      {/* ─── Main Learning Path Card ──────────────────────────────────────── */}
      {!isLoadingCourses && coursesList.length > 0 && (
        <div className="rounded-3xl border border-slate-100 bg-white p-6 sm:p-8 shadow-[0_4px_25px_-5px_rgba(0,0,0,0.05)]">
          {/* Top row: Course Title + XP Pill + Dropdown Selector */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {displayCourseTitle}
              </h2>
              {courseXp && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-extrabold text-blue-700">
                  <Zap className="size-3.5 fill-amber-400 text-amber-500" />
                  {courseXp.earnedXp} XP
                </span>
              )}
            </div>

            {/* Course Selector Dropdown matching Image 2 */}
            <div className="relative shrink-0" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border border-purple-200/90 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-purple-300 hover:bg-slate-50/80 active:scale-98 transition shadow-2xs"
                aria-expanded={dropdownOpen}
              >
                <span className="truncate max-w-[150px] sm:max-w-[200px]">
                  {dropdownLabel}
                </span>
                <ChevronDown
                  className={`size-4 text-slate-600 transition-transform duration-200 ${
                    dropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-100 bg-white py-2 shadow-xl ring-1 ring-black/5 z-30 animate-in fade-in-80 zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => handleSelectCourse("ALL")}
                    className={`w-full px-4 py-2.5 text-left text-sm font-medium transition hover:bg-purple-50/60 flex items-center justify-between ${
                      selectedCourseId === "ALL"
                        ? "text-blue-600 font-bold bg-blue-50/50"
                        : "text-slate-800"
                    }`}
                  >
                    <span>All Courses</span>
                    {selectedCourseId === "ALL" && <Check className="size-4 text-blue-600" />}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  {coursesList.map((course) => {
                    const isSelected =
                      selectedCourseId !== "ALL" &&
                      (course.courseId === activeCourseId || course.id === activeCourseId);
                    return (
                      <button
                        key={course.courseId || course.id}
                        type="button"
                        onClick={() => handleSelectCourse(course.courseId || course.id)}
                        className={`w-full px-4 py-2.5 text-left text-sm transition hover:bg-purple-50/60 flex items-center justify-between gap-2 ${
                          isSelected
                            ? "text-blue-600 font-bold bg-blue-50/50"
                            : "text-slate-800 font-medium"
                        }`}
                      >
                        <span className="truncate">{course.title}</span>
                        {isSelected && <Check className="size-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Module Content Container */}
          <div className="rounded-2xl border border-slate-200/80 p-4 sm:p-6 bg-white space-y-4">
            {isLoadingDetails ? (
              <div className="space-y-4 py-4 animate-pulse">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-[#ECE8FE]/50 rounded-2xl" />
                ))}
              </div>
            ) : modulesList.length === 0 ? (
              <div className="py-12 text-center text-sm font-semibold text-slate-500">
                No modules found for this course yet.
              </div>
            ) : (
              modulesList.map((module, mIdx) => {
                const isExpanded = Boolean(openModules[module.moduleId]);
                const lessons = module.lessons || [];

                // Calculate completed count for this module (lessons + quiz if passed)
                const completedLessonsCount = lessons.filter(
                  (l) =>
                    completedLessonIds.includes(l.id || l.lessonId || "") ||
                    l.completed ||
                    l.isCompleted,
                ).length;
                const completedQuizCount = module.quiz?.passed ? 1 : 0;
                const completedCount = completedLessonsCount + completedQuizCount;

                // Total items count = lessons + quiz (if present)
                const totalCount =
                  lessons.length + (module.quiz ? 1 : 0) > 0
                    ? lessons.length + (module.quiz ? 1 : 0)
                    : module.durationMinutes
                    ? 1
                    : 0;

                // Subtitle: module.description or auto summary of lessons/quiz
                const moduleSubtitle =
                  module.description && module.description.trim()
                    ? module.description
                    : [
                        ...lessons.map((l) => l.title),
                        ...(module.quiz ? [module.quiz.title] : []),
                      ]
                        .slice(0, 3)
                        .join(", ") || "Foundational interactive concepts";

                return (
                  <div key={module.moduleId || `module-${mIdx}`} className="overflow-hidden">
                    {/* Module Accordion Header */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleModule(module.moduleId)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleModule(module.moduleId);
                        }
                      }}
                      className={`flex items-center justify-between p-4 sm:p-5 cursor-pointer transition select-none ${
                        isExpanded
                          ? "bg-[#ECE8FE] rounded-t-2xl"
                          : "bg-[#ECE8FE] rounded-2xl hover:bg-[#E4DEFE]"
                      }`}
                    >
                      <div className="min-w-0 pr-4">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                          {module.title || `Module ${mIdx + 1}`}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5 truncate max-w-md">
                          {moduleSubtitle}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs sm:text-sm font-bold text-slate-700 tracking-wider">
                          {completedCount} / {totalCount}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="size-5 text-slate-700" />
                        ) : (
                          <ChevronDown className="size-5 text-slate-700" />
                        )}
                      </div>
                    </div>

                    {/* Expanded Module Content: Lessons & Quiz */}
                    {isExpanded && (
                      <div className="rounded-b-2xl border-x border-b border-[#ECE8FE] bg-white p-3 sm:p-4 space-y-2">
                        {lessons.length === 0 && !module.quiz ? (
                          <div className="py-4 text-center text-xs font-medium text-slate-400">
                            No lessons listed inside this module yet.
                          </div>
                        ) : (
                          <>
                            {/* 1. Lessons list */}
                            {lessons.map((lesson, lIdx) => {
                              const lessonKey = lesson.id || lesson.lessonId || `l-${lIdx}`;
                              const isCompleted =
                                completedLessonIds.includes(lessonKey) ||
                                Boolean(lesson.completed || lesson.isCompleted);

                              // Determine if this is the active in-progress lesson
                              let isInProgress = false;
                              if (!isCompleted && !hasFoundInProgress) {
                                isInProgress = true;
                                hasFoundInProgress = true;
                              }

                              if (isInProgress) {
                                return (
                                  <div
                                    key={lessonKey}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => handleLessonClick(lessonKey)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        handleLessonClick(lessonKey);
                                      }
                                    }}
                                    className="flex items-center justify-between py-3 px-4 rounded-xl bg-[#ECE8FE] hover:bg-[#E5DFFE] transition cursor-pointer shadow-xs select-none"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="size-6 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                                        <Play className="size-2.5 fill-white text-white ml-0.5" />
                                      </div>
                                      <span className="text-sm font-bold text-slate-900 truncate">
                                        {lesson.title}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-3 shrink-0 pl-3">
                                      <span className="rounded-full bg-[#DCE4FE] text-[#2563EB] text-[11px] font-bold px-3 py-0.5">
                                        In Progress
                                      </span>
                                      <div className="flex items-center gap-1.5 text-blue-600">
                                        <Play className="size-3 fill-blue-600 text-blue-600" />
                                        <span className="text-xs font-bold">
                                          {formatDuration(
                                            lesson.durationMinutes,
                                            lesson.durationSeconds,
                                            lesson.duration,
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              }

                              if (isCompleted) {
                                return (
                                  <div
                                    key={lessonKey}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => handleLessonClick(lessonKey)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        handleLessonClick(lessonKey);
                                      }
                                    }}
                                    className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-slate-50 transition cursor-pointer select-none group"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <Check className="size-4 text-emerald-500 stroke-[3] shrink-0" />
                                      <span className="text-sm font-medium text-slate-800 truncate group-hover:text-blue-600 transition">
                                        {lesson.title}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-blue-600 shrink-0 pl-3">
                                      <Play className="size-3 fill-blue-600 text-blue-600" />
                                      <span className="text-xs font-semibold">
                                        {formatDuration(
                                          lesson.durationMinutes,
                                          lesson.durationSeconds,
                                          lesson.duration,
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                );
                              }

                              // Upcoming lesson
                              return (
                                <div
                                  key={lessonKey}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => handleLessonClick(lessonKey)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      handleLessonClick(lessonKey);
                                    }
                                  }}
                                  className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-slate-50 transition cursor-pointer select-none group"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <Circle className="size-4 text-slate-300 stroke-[2] shrink-0" />
                                    <span className="text-sm font-medium text-slate-600 truncate group-hover:text-slate-900 transition">
                                      {lesson.title}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 text-slate-400 shrink-0 pl-3">
                                    <Play className="size-3 fill-slate-400 text-slate-400" />
                                    <span className="text-xs font-medium text-slate-500">
                                      {formatDuration(
                                        lesson.durationMinutes,
                                        lesson.durationSeconds,
                                        lesson.duration,
                                      )}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}

                            {/* 2. Module Quiz Milestone Card */}
                            {module.quiz && (
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => handleStartQuiz(module.quiz)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleStartQuiz(module.quiz);
                                  }
                                }}
                                className={`flex items-center justify-between py-3 px-4 rounded-xl transition cursor-pointer select-none border mt-1 shadow-2xs ${
                                  module.quiz.passed
                                    ? "bg-emerald-50/70 border-emerald-200/80 hover:bg-emerald-100/70"
                                    : module.quiz.attempted
                                    ? "bg-purple-50/80 border-purple-200/90 hover:bg-purple-100/80"
                                    : "bg-purple-50/60 border-purple-200/70 hover:bg-purple-100/60"
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div
                                    className={`size-7 rounded-full flex items-center justify-center shrink-0 shadow-2xs ${
                                      module.quiz.passed
                                        ? "bg-emerald-500 text-white"
                                        : module.quiz.attempted
                                        ? "bg-purple-600 text-white"
                                        : "bg-purple-100 text-purple-700"
                                    }`}
                                  >
                                    <Trophy className="size-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-bold text-slate-900 truncate">
                                        {module.quiz.title || "Module Quiz Challenge"}
                                      </span>
                                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 shrink-0">
                                        Quiz
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-500 font-medium">
                                      {module.quiz.questionCount || 10} Questions · Passing{" "}
                                      {module.quiz.passingPercentage || 70}%
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 shrink-0 pl-3">
                                  {module.quiz.passed ? (
                                    <span className="rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1 flex items-center gap-1">
                                      <Check className="size-3 stroke-[3]" />
                                      Passed ({module.quiz.score ?? 100}%)
                                    </span>
                                  ) : module.quiz.attempted ? (
                                    <span className="rounded-full bg-purple-100 text-purple-700 text-xs font-bold px-3 py-1">
                                      Score: {module.quiz.score ?? 0}% · Retake
                                    </span>
                                  ) : (
                                    <span className="rounded-full bg-blue-600 text-white text-xs font-bold px-3.5 py-1 hover:bg-blue-700 shadow-xs">
                                      Start Quiz
                                    </span>
                                  )}

                                  <div className="flex items-center gap-1.5 text-purple-700 font-bold text-xs">
                                    <Play className="size-3 fill-purple-700 text-purple-700" />
                                    <span>{module.quiz.durationMinutes || 10} Mins</span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* ─── Bottom Quizz Challenge Banner matching Figma ─────────────── */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#DDD7FE] via-[#E4DEFE] to-[#DDD7FE] p-4 sm:p-5 shadow-xs">
              <div className="flex items-center gap-3.5 w-full sm:w-auto">
                <WinnerBadge className="size-11 sm:size-12 shrink-0" />
                <div>
                  <h4 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                    {activeCourseQuiz?.title
                      ? `Quizz Challenge: ${activeCourseQuiz.title}`
                      : "Quizz Challenge"}
                  </h4>
                  <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
                    {activeCourseQuiz?.attempted
                      ? `Previous score: ${activeCourseQuiz.score ?? 0}%. Ready to level up your score?`
                      : "Test what you've learned and earn your achievement badge!"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStartQuiz(activeCourseQuiz || null)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-blue-700 active:scale-95 px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition shrink-0"
              >
                <span>{activeCourseQuiz?.attempted ? "Retake Quiz" : "Start Quiz"}</span>
                <ArrowRight className="size-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Kidz Quiz Dialog Modal ────────────────────────────────────────── */}
      <KidzQuizDialog
        quizId={activeQuiz.quizId}
        title={activeQuiz.title}
        open={quizModalOpen}
        onOpenChange={handleQuizOpenChange}
      />
    </div>
  );
}

export const KidzLearningPath = LearningPathPage;
export default KidzLearningPath;
