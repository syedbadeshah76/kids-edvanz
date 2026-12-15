import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { AdminLiveCourseApprovals } from "@/components/admin/AdminLiveCourseApprovals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, Plus, Eye, Edit, Star, BookOpen, Loader2, LayoutGrid, List, BookOpen as BookIcon } from "lucide-react";
import { coursesService } from "@/services/courses.service";
import { categoriesService } from "@/services/categories.service";
import { instructorsService } from "@/services/instructors.service";
import type { Category } from "@/types/api.types";
import { useToast } from "@/hooks/use-toast";

type AdminStatus = "Active" | "Draft" | "Archived";

interface AdminCourseRow {
  id: string;
  title: string;
  instructorName: string;
  category: string;
  categoryId?: string;
  status: "Published" | "Draft" | "Archived";
  adminStatus: AdminStatus;
  students: number;
  lessons: number;
  rating: number;
  ratingCount: number;
  price: number;
  thumbnail: string;
}

const unwrap = <T,>(res: any): T => (res && typeof res === "object" && "data" in res ? res.data : res) as T;

const toRow = (c: any, instructorLookup?: Map<string, string>): AdminCourseRow => {
  const isDraft =
    c.status === "DRAFT" ||
    c.status === "Draft" ||
    c.approvalStatus === "DRAFT" ||
    c.isPublished === false;

  const isArchived =
    c.status === "ARCHIVED" ||
    c.status === "Archived";

  const status: "Published" | "Draft" | "Archived" = isDraft
    ? "Draft"
    : isArchived
    ? "Archived"
    : "Published";

  const catId = typeof c.category === "object" ? c.category?.id : c.categoryId ?? c.category_id;
  const catName = typeof c.category === "string" ? c.category : c.category?.name ?? c.categoryName ?? "General";

  const instId = String(c.instructorId ?? c.instructorUserId ?? (typeof c.instructor === "object" ? c.instructor?.id || c.instructor?.userId : c.instructor) ?? "");
  const directName = typeof c.instructor === "string" && !c.instructor.startsWith("inst-") && !c.instructor.startsWith("user-") && !c.instructor.match(/^[0-9a-fA-F]{8}/)
    ? c.instructor
    : c.instructor?.name ?? c.instructorName ?? "";

  const instructorName = (instructorLookup?.get(instId) || directName || "Instructor").trim();

  return {
    id: String(c.id || c.courseId || ""),
    title: c.title ?? "Untitled Course",
    instructorName: instructorName || "Instructor",
    category: catName,
    categoryId: catId ? String(catId) : undefined,
    status,
    adminStatus: status === "Published" ? "Active" : status === "Archived" ? "Archived" : "Draft",
    students: Number(c.students ?? c.studentCount ?? c.enrolledCount ?? 0),
    lessons: Number(c.lessons ?? c.lessonCount ?? c.totalLessons ?? c.lessonsCount ?? 0),
    rating: Number(c.rating ?? c.avgRating ?? c.averageRating ?? 0),
    ratingCount: Number(c.ratingCount ?? c.reviewCount ?? c.reviewsCount ?? 0),
    price: Number(c.discountedPrice ?? c.discountPrice ?? c.basePrice ?? c.price ?? c.originalPrice ?? c.strikeOutPrice ?? 0),
    thumbnail: c.thumbnailUrl ?? c.thumbnail ?? "",
  };
};

const AdminCourses = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [list, setList] = useState<AdminCourseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mainCategories, setMainCategories] = useState<Category[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<"all" | AdminStatus>("all");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [activeTab, setActiveTab] = useState<"courses" | "live_approvals">("courses");

  // Set XP Points Modal state
  const [xpModalOpen, setXpModalOpen] = useState(false);
  const [xpTab, setXpTab] = useState<"module" | "lesson">("module");
  const [xpCourseId, setXpCourseId] = useState("");
  const [xpModules, setXpModules] = useState<{ id: string; title: string }[]>([]);
  const [xpModulesLoading, setXpModulesLoading] = useState(false);
  const [xpModuleId, setXpModuleId] = useState("");
  const [xpLessons, setXpLessons] = useState<{ id: string; title: string }[]>([]);
  const [xpLessonsLoading, setXpLessonsLoading] = useState(false);
  const [xpLessonId, setXpLessonId] = useState("");
  const [moduleXpInput, setModuleXpInput] = useState("100");
  const [lessonXpInput, setLessonXpInput] = useState("20");
  const [xpConfigCache, setXpConfigCache] = useState<
    Record<string, { xpPerLesson: number; xpPerModule: number }>
  >({});
  const [xpSaving, setXpSaving] = useState(false);
  const [xpError, setXpError] = useState<string | null>(null);

  const openXpModal = () => {
    setXpError(null);
    if (!xpCourseId && list.length > 0) {
      setXpCourseId(list[0].id);
    }
    setXpModalOpen(true);
  };

  // Load modules and existing XP config when selected course changes in XP modal
  useEffect(() => {
    if (!xpModalOpen || !xpCourseId) return;
    let alive = true;
    setXpModulesLoading(true);
    setXpModules([]);
    setXpModuleId("");
    setXpLessons([]);
    setXpLessonId("");

    const cached = xpConfigCache[xpCourseId];
    if (cached) {
      setModuleXpInput(String(cached.xpPerModule));
      setLessonXpInput(String(cached.xpPerLesson));
    }

    Promise.all([
      coursesService.getModulesByCourse(xpCourseId).catch(() => null),
      coursesService.getCourseXpConfig(xpCourseId).catch(() => null),
    ]).then(([modsRes, cfgRes]) => {
      if (!alive) return;
      const rawMods = unwrap<any>(modsRes) ?? modsRes;
      const modArr = Array.isArray(rawMods)
        ? rawMods
        : Array.isArray(rawMods?.content)
        ? rawMods.content
        : Array.isArray(rawMods?.modules)
        ? rawMods.modules
        : [];
      const mappedMods = modArr
        .map((m: any, idx: number) => ({
          id: String(m.id || m.moduleId || ""),
          title: String(m.title || `Module ${idx + 1}`),
        }))
        .filter((m: any) => Boolean(m.id));
      setXpModules(mappedMods);
      if (mappedMods.length > 0) {
        setXpModuleId(mappedMods[0].id);
      }
      if (cfgRes) {
        setModuleXpInput(String(cfgRes.xpPerModule));
        setLessonXpInput(String(cfgRes.xpPerLesson));
        setXpConfigCache((prev) => ({
          ...prev,
          [xpCourseId]: {
            xpPerLesson: cfgRes.xpPerLesson,
            xpPerModule: cfgRes.xpPerModule,
          },
        }));
      }
      setXpModulesLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [xpModalOpen, xpCourseId]);

  // Load lessons when selected module changes in XP modal
  useEffect(() => {
    if (!xpModalOpen || !xpModuleId) {
      setXpLessons([]);
      setXpLessonId("");
      return;
    }
    let alive = true;
    setXpLessonsLoading(true);
    setXpLessons([]);
    setXpLessonId("");

    coursesService
      .getLessonsByModule(xpModuleId)
      .then((res) => {
        if (!alive) return;
        const rawLessons = unwrap<any>(res) ?? res;
        const lessonArr = Array.isArray(rawLessons)
          ? rawLessons
          : Array.isArray(rawLessons?.content)
          ? rawLessons.content
          : Array.isArray(rawLessons?.lessons)
          ? rawLessons.lessons
          : [];
        const mappedLessons = lessonArr
          .map((l: any, idx: number) => ({
            id: String(l.id || l.lessonId || ""),
            title: String(l.title || `Lesson ${idx + 1}`),
          }))
          .filter((l: any) => Boolean(l.id));
        setXpLessons(mappedLessons);
        if (mappedLessons.length > 0) {
          setXpLessonId(mappedLessons[0].id);
        }
      })
      .catch(() => {
        if (alive) setXpLessons([]);
      })
      .finally(() => {
        if (alive) setXpLessonsLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [xpModalOpen, xpModuleId]);

  const handleSaveXp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!xpCourseId) return;

    const activeRaw = xpTab === "module" ? moduleXpInput : lessonXpInput;
    const parsed = Number(activeRaw);
    if (activeRaw.trim() === "" || !Number.isInteger(parsed) || parsed < 0) {
      setXpError("Enter a whole number of 0 or more.");
      return;
    }

    const otherMod = Number(moduleXpInput);
    const otherLes = Number(lessonXpInput);
    const xpPerModule =
      xpTab === "module"
        ? parsed
        : Number.isInteger(otherMod) && otherMod >= 0
        ? otherMod
        : xpConfigCache[xpCourseId]?.xpPerModule ?? 0;
    const xpPerLesson =
      xpTab === "lesson"
        ? parsed
        : Number.isInteger(otherLes) && otherLes >= 0
        ? otherLes
        : xpConfigCache[xpCourseId]?.xpPerLesson ?? 0;

    setXpSaving(true);
    setXpError(null);
    try {
      const saved = await coursesService.updateCourseXpConfig(xpCourseId, {
        xpPerLesson,
        xpPerModule,
      });
      setXpConfigCache((prev) => ({
        ...prev,
        [xpCourseId]: {
          xpPerLesson: saved.xpPerLesson,
          xpPerModule: saved.xpPerModule,
        },
      }));
      toast({
        title: xpTab === "module" ? "Module XP Saved" : "Lesson XP Saved",
        description: `Lesson: ${saved.xpPerLesson} XP · Module: ${saved.xpPerModule} XP${
          saved.totalAvailableXp ? ` (Total Available: ${saved.totalAvailableXp} XP)` : ""
        }`,
      });
      setXpModalOpen(false);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to save XP configuration.";
      setXpError(msg);
      toast({
        title: "Failed to Save XP",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setXpSaving(false);
    }
  };

  // Fetch Main Categories (Main Categories only: !parentId)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setCatsLoading(true);
        const res = await categoriesService.getCategories({ limit: 500 });
        if (res.success && Array.isArray(res.data)) {
          const mains = res.data.filter((c) => !c.parentId);
          if (alive) setMainCategories(mains);
        }
      } catch {
        // Fallback
      } finally {
        if (alive) setCatsLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Fetch Courses
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch instructors for lookup & courses in parallel
        const [instRes, approvedRes, adminRes] = await Promise.allSettled([
          instructorsService.list().catch(() => []),
          coursesService.getApprovedCourses(),
          coursesService.getAdminCourses(0, 100),
        ]);

        const instMap = new Map<string, string>();
        if (instRes.status === "fulfilled" && Array.isArray(instRes.value)) {
          instRes.value.forEach((i: any) => {
            const name = i.name || `${i.firstName || ""} ${i.lastName || ""}`.trim();
            if (i.id && name) instMap.set(String(i.id), name);
            if (i.userId && name) instMap.set(String(i.userId), name);
          });
        }

        const extractList = (resObj: any): any[] => {
          if (!resObj) return [];
          const d = unwrap<any>(resObj) ?? resObj;
          return Array.isArray(d)
            ? d
            : (d?.courses ?? d?.content ?? d?.items ?? d?.data ?? []);
        };

        let courseList: any[] = [];
        if (approvedRes.status === "fulfilled") {
          const arr = extractList(approvedRes.value);
          if (arr.length > 0) {
            courseList = arr.map((c: any) => ({
              ...c,
              approvalStatus: c.approvalStatus || "APPROVED",
              isApproved: true,
            }));
          }
        }

        if (courseList.length === 0 && adminRes.status === "fulfilled") {
          const arr = extractList(adminRes.value);
          if (arr.length > 0) courseList = arr;
        }

        if (courseList.length === 0) {
          try {
            const fallback = await coursesService.getCourses();
            const arr = extractList(fallback);
            if (arr.length > 0) courseList = arr;
          } catch {
            // ignore
          }
        }

        if (!alive) return;
        setList(courseList.map((c) => toRow(c, instMap)));
      } catch (e: any) {
        console.error("Failed to load courses", e);
        if (!alive) return;
        const msg = e?.response?.data?.message ?? e?.message ?? "Failed to load courses";
        setError(msg);
        toast({ title: "Failed to load courses", description: msg, variant: "destructive" });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [toast]);

  const filtered = useMemo(
    () =>
      list.filter((c) => {
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          c.title?.toLowerCase().includes(q) ||
          c.instructorName?.toLowerCase().includes(q);

        let matchCat = category === "all";
        if (!matchCat) {
          const selectedCat = mainCategories.find((cat) => cat.id === category);
          matchCat =
            c.categoryId === category ||
            c.category === category ||
            (selectedCat != null &&
              c.category.toLowerCase() === selectedCat.name.toLowerCase());
        }

        const matchStatus = status === "all" || c.adminStatus === status;
        return matchQ && matchCat && matchStatus;
      }),
    [list, query, category, status, mainCategories]
  );

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Courses</h1>
            <p className="text-sm text-muted-foreground">
              Manage and organize all courses on your platform
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={openXpModal}
              disabled={loading || list.length === 0}
              className="border-primary/40 text-primary hover:bg-primary/5"
            >
              Set XP Points
            </Button>
            <Button onClick={() => navigate("/admin/courses/new")} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Course
            </Button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-border">
          <button
            type="button"
            onClick={() => setActiveTab("courses")}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "courses"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Recorded Courses
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("live_approvals")}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === "live_approvals"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Live Courses
          </button>
        </div>

        {activeTab === "live_approvals" ? (
          <AdminLiveCourseApprovals />
        ) : (
          <>
            {/* Filters card */}
        <div className="rounded-lg border bg-primary/5 p-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Search Courses</label>
              <div className="relative mt-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by course name or instructor..."
                  className="pl-9 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="mt-1 bg-white">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {catsLoading ? (
                    <SelectItem value="loading" disabled>
                      Loading categories...
                    </SelectItem>
                  ) : mainCategories.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No categories available
                    </SelectItem>
                  ) : (
                    mainCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground">Status</label>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger className="mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                  <SelectItem value="Archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-3 text-sm text-muted-foreground">
            {loading ? "Loading…" : `Showing ${filtered.length} courses`}
          </div>
        </div>

        {/* View toggle */}
        <div className="flex justify-end">
          <div className="inline-flex overflow-hidden rounded-md border">
            <button
              onClick={() => setView("grid")}
              className={
                (view === "grid"
                  ? "bg-primary text-primary-foreground "
                  : "bg-white text-primary hover:bg-primary/5 ") +
                "inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium"
              }
            >
              <LayoutGrid className="h-4 w-4" />
              Grid View
            </button>
            <button
              onClick={() => setView("table")}
              className={
                (view === "table"
                  ? "bg-primary text-primary-foreground "
                  : "bg-white text-primary hover:bg-primary/5 ") +
                "inline-flex items-center gap-1.5 border-l px-3 py-1.5 text-sm font-medium"
              }
            >
              <List className="h-4 w-4" />
              Table View
            </button>
          </div>
        </div>

        {/* Loading / error */}
        {loading && (
          <div className="rounded-lg border bg-white py-16 text-center">
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">Loading courses…</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-lg border bg-white py-16 text-center text-red-600">
            {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && filtered.length === 0 && (
          <div className="rounded-lg border bg-white py-16 text-center text-muted-foreground">
            <BookOpen className="mx-auto mb-2 h-8 w-8 opacity-50" />
            <p>No courses found.</p>
          </div>
        )}

        {/* Grid view */}
        {!loading && !error && filtered.length > 0 && view === "grid" && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="overflow-hidden rounded-lg border bg-white transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[16/10] bg-muted">
                  {c.thumbnail ? (
                    <img
                      src={c.thumbnail}
                      alt={c.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-primary/10">
                      <BookIcon className="h-10 w-10 text-primary/40" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-foreground">
                    {c.title}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="truncate pr-2">{c.instructorName}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5">
                      <BookIcon className="h-3 w-3" />
                      {c.lessons} Lessons
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="h-4 w-4 fill-primary text-primary" />
                      <span className="font-medium">{c.rating.toFixed(1)}</span>
                      {c.ratingCount > 0 && (
                        <span className="text-xs text-muted-foreground">({c.ratingCount})</span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-foreground">
                      ₹{c.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Button asChild size="sm" variant="outline" className="gap-1 border-primary/30 text-primary hover:bg-primary/5">
                      <Link to={`/admin/courses/${c.id}`}>
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="gap-1 border-primary/30 text-primary hover:bg-primary/5">
                      <Link to={`/admin/courses/${c.id}/edit`}>
                        <Edit className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Table view */}
        {!loading && !error && filtered.length > 0 && view === "table" && (
          <div className="overflow-hidden rounded-lg border bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Lessons</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="font-medium">{c.title}</div>
                      <div className="text-xs text-muted-foreground">{c.category}</div>
                    </TableCell>
                    <TableCell className="text-sm">{c.instructorName}</TableCell>
                    <TableCell className="text-sm">{c.lessons}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Star className="h-4 w-4 fill-primary text-primary" />
                        {c.rating.toFixed(1)}
                      </div>
                    </TableCell>
                    <TableCell>₹{c.price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" asChild>
                          <Link to={`/admin/courses/${c.id}`} aria-label="View">
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button size="icon" variant="ghost" asChild>
                          <Link to={`/admin/courses/${c.id}/edit`} aria-label="Edit">
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
          </>
        )}
        {/* Set XP Points Modal */}
        <Dialog open={xpModalOpen} onOpenChange={setXpModalOpen}>
          <DialogContent className="sm:max-w-[500px] p-6 rounded-2xl bg-white">
            <DialogHeader className="text-left space-y-1">
              <DialogTitle className="text-xl font-bold text-slate-900">
                Set XP Points
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-500">
                {xpTab === "module"
                  ? "Set how much XP learners earn for completing a module."
                  : "Set how much XP learners earn for completing a lesson."}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveXp} className="space-y-4 pt-1">
              {/* Segmented Tabs: Module XP / Lesson XP */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setXpTab("module");
                    setXpError(null);
                  }}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
                    xpTab === "module"
                      ? "bg-[#1D61E7] text-white shadow-xs"
                      : "bg-blue-50 text-[#1D61E7] hover:bg-blue-100"
                  }`}
                >
                  Module XP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setXpTab("lesson");
                    setXpError(null);
                  }}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
                    xpTab === "lesson"
                      ? "bg-[#1D61E7] text-white shadow-xs"
                      : "bg-blue-50 text-[#1D61E7] hover:bg-blue-100"
                  }`}
                >
                  Lesson XP
                </button>
              </div>

              {/* Course & Module Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">
                    Course
                  </label>
                  <Select value={xpCourseId} onValueChange={setXpCourseId}>
                    <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 bg-white text-sm">
                      <SelectValue placeholder="Select course" />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {list.map((course) => (
                        <SelectItem key={course.id} value={course.id} className="text-sm">
                          {course.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">
                    Module
                  </label>
                  <Select
                    value={xpModuleId}
                    onValueChange={setXpModuleId}
                    disabled={xpModulesLoading || xpModules.length === 0}
                  >
                    <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 bg-white text-sm">
                      <SelectValue
                        placeholder={
                          xpModulesLoading
                            ? "Loading modules..."
                            : xpModules.length === 0
                            ? "No modules"
                            : "Select module"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {xpModules.map((mod, idx) => (
                        <SelectItem key={mod.id} value={mod.id} className="text-sm">
                          {String(idx + 1).padStart(2, "0")} · {mod.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Lesson Dropdown (Lesson XP tab) */}
              {xpTab === "lesson" && (
                <div>
                  <label className="text-xs font-semibold text-slate-800 block mb-1.5">
                    Lesson
                  </label>
                  <Select
                    value={xpLessonId}
                    onValueChange={setXpLessonId}
                    disabled={xpLessonsLoading || xpLessons.length === 0}
                  >
                    <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 bg-white text-sm">
                      <SelectValue
                        placeholder={
                          xpLessonsLoading
                            ? "Loading lessons..."
                            : xpLessons.length === 0
                            ? "No lessons in module"
                            : "Select lesson"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {xpLessons.map((lesson, idx) => (
                        <SelectItem key={lesson.id} value={lesson.id} className="text-sm">
                          {String(idx + 1).padStart(2, "0")} · {lesson.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* XP Input */}
              <div>
                <label className="text-xs font-semibold text-slate-800 block mb-1.5">
                  {xpTab === "module" ? "Module completion XP" : "Lesson completion XP"}
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={xpTab === "module" ? moduleXpInput : lessonXpInput}
                    onChange={(e) => {
                      setXpError(null);
                      if (xpTab === "module") {
                        setModuleXpInput(e.target.value);
                      } else {
                        setLessonXpInput(e.target.value);
                      }
                    }}
                    className="h-10 pr-12 rounded-lg border-slate-200 text-sm"
                    placeholder="0"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">
                    XP
                  </span>
                </div>
                <p className={`text-xs mt-1.5 ${xpError ? "text-red-600 font-medium" : "text-slate-500"}`}>
                  {xpError || "Enter a whole number of 0 or more."}
                </p>
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={xpSaving}
                  onClick={() => setXpModalOpen(false)}
                  className="h-10 px-5 rounded-lg border-blue-200 text-[#1D61E7] hover:bg-blue-50 font-semibold text-sm"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={xpSaving || !xpCourseId}
                  className="h-10 px-5 rounded-lg bg-[#1D61E7] hover:bg-blue-700 text-white font-semibold text-sm"
                >
                  {xpSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : xpTab === "module" ? (
                    "Save Module XP"
                  ) : (
                    "Save Lesson XP"
                  )}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default AdminCourses;
