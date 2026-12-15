import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { courses } from "@/data/courses";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { enrollmentService } from "@/services/enrollment.service";
import { coursesService, type CourseProgress } from "@/services/courses.service";
import { certificatesService } from "@/services/certificates.service";
import type { Enrollment } from "@/types/api.types";
import type { DemoClassItem } from "@/types/demoClass";
import { demoClassService } from "@/services/demoClass.service";
import { liveClassService } from "@/services/liveClassService";
import { LiveDemoClassCard } from "@/components/dashboard/LiveDemoClassCard";
import { HandPickedSection, HScroll } from "@/components/dashboard/HandPickedSection";
import {
  BookOpen,
  Clock,
  Award,
  TrendingUp,
  Link2,
  MonitorPlay,
  Loader2,
  Check,
} from "lucide-react";

const DEFAULT_LIVE_THUMBNAIL =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=250&fit=crop";

interface StudentUpcomingLiveClass {
  id: string;
  liveCourseId?: string;
  title: string;
  courseTitle?: string;
  instructorName: string;
  thumbnailUrl?: string;
  scheduledAt?: string;
  durationMinutes?: number;
  status: string;
  joinUrl?: string;
}

const getEnrollmentCourseId = (enrollment: Enrollment) =>
  String(enrollment.courseId || enrollment.course?.id || "");

const StatCard = ({
  value,
  label,
  icon: Icon,
  route,
}: {
  value: string | number;
  label: string;
  icon: typeof BookOpen;
  route: string;
}) => (
  <div className="relative overflow-hidden bg-card rounded-2xl border border-border p-4 md:p-5 shadow-sm">
    <div className="flex items-center gap-3">
      <div className="h-10 w-10 md:h-12 md:w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs md:text-sm text-muted-foreground truncate">
          {label}
        </p>
        <p className="text-base md:text-lg font-semibold text-card-foreground">
          {value}
        </p>
      </div>
    </div>
    <Link
      to={route}
      className="absolute right-3 bottom-2 text-[11px] text-muted-foreground hover:text-primary"
    >
      See More ›
    </Link>
  </div>
);

const DashboardHome = () => {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [upcomingLiveClasses, setUpcomingLiveClasses] = useState<StudentUpcomingLiveClass[]>([]);
  const [liveClassesLoading, setLiveClassesLoading] = useState(true);
  const [liveCourseThumbnails, setLiveCourseThumbnails] = useState<Record<string, string>>({});
  const [joiningClassId, setJoiningClassId] = useState<string | null>(null);
  const [copyingClassId, setCopyingClassId] = useState<string | null>(null);
  const [copiedClassId, setCopiedClassId] = useState<string | null>(null);
  const [unlockedCertificatesCount, setUnlockedCertificatesCount] = useState(0);
  const [studentDemoClasses, setStudentDemoClasses] = useState<DemoClassItem[]>(() => {
    try {
      const raw = localStorage.getItem("edvanz_cached_demo_classes");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const loadBookedDemoClasses = async () => {
    try {
      const list = await demoClassService.getStudentBookedDemoClasses(user);
      if (Array.isArray(list)) {
        setStudentDemoClasses(list);
      }
    } catch (e) {
      console.error("Failed to load student demo classes:", e);
    }
  };

  useEffect(() => {
    loadBookedDemoClasses();
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const loadEnrollments = async () => {
      try {
        const [res, liveRes]: [any, any] = await Promise.all([
          enrollmentService.getMyEnrollments(),
          liveClassService.getStudentLiveCourses(0, 100).catch(() => null),
        ]);

        // Collect all live course IDs & thumbnails so live classes have course thumbnails
        // and enrolled live courses are never shown in Recorded Courses
        const liveCourseIds = new Set<string>();
        const thumbMap: Record<string, string> = {};
        if (liveRes) {
          const payload = liveRes.data ?? liveRes;
          const rawList = payload?.courses?.content ?? payload?.content ?? (Array.isArray(payload) ? payload : []);
          if (Array.isArray(rawList)) {
            rawList.forEach((item: any) => {
              const id = String(item.liveCourseId || item.id || item.courseId || "");
              if (id) {
                liveCourseIds.add(id);
                const thumb =
                  item.thumbnailUrl ||
                  item.thumbnail ||
                  item.courseThumbnail ||
                  item.imageUrl ||
                  item.course?.thumbnailUrl ||
                  item.course?.thumbnail;
                if (thumb && typeof thumb === "string") {
                  thumbMap[id] = thumb;
                }
              }
            });
          }
        }
        if (!cancelled && Object.keys(thumbMap).length > 0) {
          setLiveCourseThumbnails(thumbMap);
        }
        if (!res.success) return;

        const list = (res.data ?? []).filter((e: any) => {
          const c = e.course;
          const courseId = getEnrollmentCourseId(e);
          const title = (c?.title || "").trim().toLowerCase();

          // Exclude if matches an enrolled live course ID
          if (courseId && liveCourseIds.has(courseId)) return false;

          // Exclude any live course markers
          if (c?.isLive || (e as any)?.isLive) return false;
          if (c?.productType === "LIVE_COURSE" || (e as any)?.productType === "LIVE_COURSE") return false;
          if (c?.liveCourseStatus != null || (e as any)?.liveCourseStatus != null) return false;
          if (c?.liveCourseId != null || (e as any)?.liveCourseId != null) return false;

          // Exclude empty or ghost dummy untitled courses created on failed lookups
          if (!title || title === "untitled course") return false;

          return true;
        });
        if (cancelled) return;

        setEnrollments(
          list.map((e: any) => {
            const courseId = getEnrollmentCourseId(e);

            let localMax = 0;
            let localCompCount = 0;
            try {
              const cachedMax = localStorage.getItem(`edvanz_max_progress_${courseId}`);
              if (cachedMax) localMax = Number(cachedMax) || 0;

              const cachedLessons = localStorage.getItem(`edvanz_completed_lessons_${courseId}`);
              if (cachedLessons) {
                const parsed = JSON.parse(cachedLessons);
                if (Array.isArray(parsed)) localCompCount = parsed.length;
              }
            } catch {}

            const rawTotal = Number(e.course?.lessons || e.course?.totalLessons || e.progress?.totalLessons || 0);
            const compCount = Math.max(
              typeof e.progress?.completedLessons === "number"
                ? e.progress.completedLessons
                : Array.isArray(e.progress?.completedLessons)
                ? e.progress.completedLessons.length
                : 0,
              localCompCount,
            );

            const total = Math.max(rawTotal, compCount);
            const calculatedPct = total > 0 ? Math.min(100, Math.round((compCount / total) * 100)) : 0;
            const finalPct = Math.max((e.progress?.progressPercentage ?? 0), calculatedPct, localMax);
            const isCompleted = finalPct >= 100 || e.status === "completed";

            return {
              ...e,
              status: isCompleted ? "completed" : e.status,
              progress: {
                ...(e.progress ?? {}),
                courseId,
                progressPercentage: finalPct,
                totalLessons: total,
                completedLessons: compCount,
                completedLessonCount: compCount,
              },
            } as Enrollment;
          })
        );
      } catch (err) {
        console.error("Failed to load dashboard enrollments", err);
      }
    };

    loadEnrollments();

    // Fetch actual unlocked certificates count (only earned/passed ones)
    certificatesService.getMyCertificates().then((r) => {
      if (cancelled) return;
      const certsList = Array.isArray(r) ? r : r?.data ?? [];
      setUnlockedCertificatesCount(certsList.length);
    }).catch(() => {});

    const loadStudentLiveClasses = async () => {
      setLiveClassesLoading(true);
      try {
        const res = await liveClassService.getStudentLiveClasses();
        if (cancelled) return;
        const rawList: any[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.liveClasses)
          ? res.liveClasses
          : Array.isArray(res?.liveClasses?.content)
          ? res.liveClasses.content
          : Array.isArray(res?.content)
          ? res.content
          : Array.isArray(res?.classes)
          ? res.classes
          : Array.isArray(res?.items)
          ? res.items
          : [];

        const mapped: StudentUpcomingLiveClass[] = rawList
          .filter((item: any) => {
            const st = String(item?.status || "").trim().toUpperCase();
            return st !== "COMPLETED" && st !== "CANCELLED" && st !== "REJECTED";
          })
          .map((item: any, idx: number) => ({
            id: String(item.id || item.liveClassId || idx),
            liveCourseId: item.liveCourseId || item.courseId || item.course?.id,
            title: item.title || item.courseTitle || "Live Class Session",
            courseTitle: item.courseTitle || item.course?.title,
            instructorName:
              item.instructorName ||
              item.hostInstructorName ||
              item.instructor?.name ||
              "Instructor",
            thumbnailUrl:
              item.thumbnailUrl ||
              item.courseThumbnail ||
              item.thumbnail ||
              item.imageUrl ||
              item.course?.thumbnailUrl ||
              item.course?.thumbnail,
            scheduledAt:
              item.scheduledAt ||
              item.scheduledStartAt ||
              (item.date && item.startTime ? `${item.date}T${item.startTime}:00` : undefined),
            durationMinutes: item.durationMinutes ?? item.duration,
            status: String(item.status || "SCHEDULED").trim().toUpperCase(),
            joinUrl: item.joinUrl || item.meetingUrl,
          }))
          .sort((a, b) => {
            const aLive = a.status === "LIVE" || a.status === "LIVE_NOW" ? 0 : 1;
            const bLive = b.status === "LIVE" || b.status === "LIVE_NOW" ? 0 : 1;
            if (aLive !== bLive) return aLive - bLive;
            const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
            const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.MAX_SAFE_INTEGER;
            return aTime - bTime;
          });

        setUpcomingLiveClasses(mapped);
      } catch (err) {
        console.error("Failed to load student live classes:", err);
        if (!cancelled) setUpcomingLiveClasses([]);
      } finally {
        if (!cancelled) setLiveClassesLoading(false);
      }
    };

    void loadStudentLiveClasses();

    return () => {
      cancelled = true;
    };
  }, []);

  const formatLiveSessionBadge = (item: StudentUpcomingLiveClass): string => {
    if (item.status === "LIVE" || item.status === "LIVE_NOW") {
      return "Live Now";
    }
    if (!item.scheduledAt) return "Scheduled";
    const d = new Date(item.scheduledAt);
    if (isNaN(d.getTime())) return "Scheduled";

    const timeStr = d
      .toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: d.getMinutes() === 0 ? undefined : "2-digit",
        hour12: true,
      })
      .replace(" ", "");

    const now = new Date();
    const isToday =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();

    if (isToday) {
      return `Live at ${timeStr}`;
    }
    const datePart = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    return `${datePart} • ${timeStr}`;
  };

  const resolveJoinUrl = async (item: StudentUpcomingLiveClass): Promise<string> => {
    const res = await liveClassService.joinLiveClass(item.id);
    const url =
      typeof res === "string"
        ? res
        : res?.joinUrl || res?.meetingUrl || res?.url || res?.startUrl || item.joinUrl || "";
    return url;
  };

  const handleCopyLiveClassLink = async (item: StudentUpcomingLiveClass) => {
    if (!item?.id || copyingClassId) return;
    setCopyingClassId(item.id);
    try {
      const url = item.joinUrl || (await resolveJoinUrl(item));
      if (!url) {
        toast.error("Meeting link is not available yet.");
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiedClassId(item.id);
      toast.success("Live class link copied to clipboard");
      setTimeout(() => {
        setCopiedClassId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Unable to copy meeting link right now.";
      toast.error(msg);
    } finally {
      setCopyingClassId(null);
    }
  };

  const handleJoinLiveClass = async (item: StudentUpcomingLiveClass) => {
    if (!item?.id || joiningClassId) return;
    setJoiningClassId(item.id);
    try {
      const url = await resolveJoinUrl(item);
      if (!url) {
        toast.error("Join link is not available yet for this live class.");
        return;
      }
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        toast.error("Popup blocked. Please allow popups for this site to join.");
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Unable to join this live class right now.";
      toast.error(msg);
    } finally {
      setJoiningClassId(null);
    }
  };

  const stats = useMemo(() => {
    const enrolled = enrollments.length;
    const hours = Math.round(
      enrollments.reduce((s, e) => s + (e.progress?.watchTime || 0), 0) / 60,
    );
    const avgProgress = enrolled
      ? Math.round(
        enrollments.reduce(
          (s, e) => s + (e.progress?.progressPercentage || 0),
          0,
        ) / enrolled,
      )
      : 0;
    return [
      {
        value: avgProgress + "%",
        label: "Progress",
        icon: TrendingUp,
        route: "/dashboard/analytics",
      },
      {
        value: enrolled,
        label: "Courses Enrolled",
        icon: BookOpen,
        route: "/dashboard/courses",
      },
      {
        value: hours,
        label: "Hours Learned",
        icon: Clock,
        route: "/dashboard/analytics",
      },
      {
        value: unlockedCertificatesCount,
        label: "Certificates",
        icon: Award,
        route: "/dashboard/certificates",
      },
    ];
  }, [enrollments, unlockedCertificatesCount]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-8"
    >
      {/* Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </section>

      {/* Continue Learning */}
      <section>
        <HScroll
          ariaLabel="Continue learning courses"
          title="Continue Learning"
        >
          {enrollments.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6">
              You haven't started any courses yet.
            </div>
          ) : (
            enrollments.map((e) => {
              const c = e.course;
              const courseId = getEnrollmentCourseId(e);
              const progress = Math.round(e.progress?.progressPercentage || 0);
              const isCompleted = progress >= 100 || e.status === "completed";
              return (
                <div
                  key={e.id ?? courseId}
                  className="snap-start shrink-0 w-[280px] sm:w-[533px] bg-card rounded border border-border overflow-hidden flex flex-row"
                >
                  <div className="w-28 sm:w-[157px] shrink-0 aspect-square">
                    <img
                      src={c.thumbnail || (c as any).thumbnailUrl || "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=250&fit=crop"}
                      alt={c.title}
                      onError={(ev) => {
                        (ev.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=250&fit=crop";
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-center flex-1 px-5 py-3 min-w-0 ">
                    <h3 className="text-sm font-semibold text-card-foreground line-clamp-2 mb-2">
                      {c.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground mb-1">
                      {progress}% Complete
                    </p>
                    <Progress value={progress} className="h-1.5 mb-3" />
                    <Button asChild size="sm" className="w-[120px] h-8 text-xs">
                     <Link to={`/dashboard/learn/${courseId}`}>
                       {isCompleted ? "Review" : "Continue"}
                     </Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </HScroll>
      </section>

      {/* Live Demo Class Section - Positioned below Continue Learning */}
      {studentDemoClasses.length > 0 && (
        <section className="w-full">
          <LiveDemoClassCard
            demoClasses={studentDemoClasses}
            onRefresh={loadBookedDemoClasses}
          />
        </section>
      )}

      {/* Upcoming Live Session */}
      <section>
        <HScroll
          ariaLabel="Upcoming live sessions"
          title="Upcoming Live Session"
        >
          {liveClassesLoading ? (
            [0, 1, 2].map((skeletonIdx) => (
              <div
                key={skeletonIdx}
                className="snap-start shrink-0 w-[280px] sm:w-[325px] bg-card rounded-2xl border border-border p-3 space-y-3 animate-pulse"
              >
                <div className="w-full aspect-[16/9] rounded-xl bg-muted" />
                <div className="h-4 bg-muted rounded w-4/5" />
                <div className="h-3 bg-muted rounded w-2/3" />
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div className="h-9 bg-muted rounded-lg" />
                  <div className="h-9 bg-muted rounded-lg" />
                </div>
              </div>
            ))
          ) : upcomingLiveClasses.length === 0 ? (
            <div className="text-sm text-muted-foreground py-6">
              No upcoming live classes.
            </div>
          ) : (
            upcomingLiveClasses.map((lc) => {
              const thumbSrc =
                lc.thumbnailUrl ||
                (lc.liveCourseId ? liveCourseThumbnails[lc.liveCourseId] : undefined) ||
                DEFAULT_LIVE_THUMBNAIL;
              const isLiveNow = lc.status === "LIVE" || lc.status === "LIVE_NOW";
              const isJoining = joiningClassId === lc.id;
              const isCopying = copyingClassId === lc.id;
              const isCopied = copiedClassId === lc.id;

              return (
                <div
                  key={lc.id}
                  className="snap-start shrink-0 w-[280px] sm:w-[325px] bg-card rounded-2xl border border-border shadow-sm p-3 flex flex-col"
                >
                  <div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-muted mb-3">
                    <img
                      src={thumbSrc}
                      alt={lc.title}
                      onError={(ev) => {
                        (ev.target as HTMLImageElement).src = DEFAULT_LIVE_THUMBNAIL;
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h3 className="text-sm font-semibold text-card-foreground line-clamp-2 min-h-[2.5rem] mb-2">
                    {lc.title}
                  </h3>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span className="text-xs text-muted-foreground truncate">
                      {lc.instructorName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        isLiveNow
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      <MonitorPlay className="h-3 w-3 shrink-0" />
                      <span>{formatLiveSessionBadge(lc)}</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 mt-auto">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isCopying}
                      onClick={() => void handleCopyLiveClassLink(lc)}
                      className="h-9 text-xs font-medium text-primary border-border hover:bg-primary/5 hover:text-primary rounded-lg"
                    >
                      {isCopying ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          Copying...
                        </>
                      ) : isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 mr-1.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5 mr-1.5" />
                          Copy Link
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isJoining}
                      onClick={() => void handleJoinLiveClass(lc)}
                      className="h-9 text-xs font-medium rounded-lg"
                    >
                      {isJoining ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          Joining...
                        </>
                      ) : (
                        "Join Now"
                      )}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </HScroll>
      </section>

      {/* Hand Picked For You */}
      <HandPickedSection />
    </motion.div>
  );
};

export default DashboardHome;