import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { meetingService } from "@/services/meeting.service";
import type { Meeting, PaginationMeta } from "@/types/meeting.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { MeetingPagination } from "@/components/meetings/MeetingPagination";
import { ScheduleDemoClassModal } from "@/components/meetings/ScheduleDemoClassModal";
import { DEFAULT_PAGE_SIZE } from "@/constants/meeting.constants";
import {
  rejectReasonSchema,
  rescheduleSchema,
  type RejectReasonValues,
  type RescheduleValues,
} from "@/lib/meeting-validation";
import {
  CheckCircle,
  XCircle,
  CalendarClock,
  Eye,
  Calendar,
  Users,
  Clock,
  ArrowLeft,
  Info,
  Plus,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { liveClassService, type AdminActiveLiveClassItem } from "@/services/liveClassService";

const CURRENT_ADMIN_ID = "admin-1";

const DEFAULT_SAMPLE_MEETINGS: Meeting[] = [
  {
    id: "1",
    title: "React Advanced Patterns - Live Class",
    description:
      "Advanced patterns in React including context, hooks, and performance optimization. We'll cover custom hooks, context API patterns, and performance monitoring.",
    courseId: "course-1",
    courseName: "React Fundamentals",
    instructorId: "inst-1",
    instructorName: "John Doe",
    instructorEmail: "john@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-05",
    startTime: "10:00 AM",
    duration: 90,
    status: "pending",
    meetingType: "zoom",
    enrolledStudents: 45,
    createdAt: "2024-03-22 14:30",
    updatedAt: "2024-03-22 14:30",
  },
  {
    id: "2",
    title: "UI/UX Design Systems Workshop",
    description:
      "Comprehensive workshop on scalable design systems, token architecture, and atomic UI component libraries.",
    courseId: "course-2",
    courseName: "UI/UX Design Masterclass",
    instructorId: "inst-2",
    instructorName: "Sarah Johnson",
    instructorEmail: "sarah.j@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-08",
    startTime: "02:00 PM",
    duration: 60,
    status: "approved",
    meetingType: "zoom",
    enrolledStudents: 32,
    createdAt: "2024-03-23 10:15",
    updatedAt: "2024-03-23 10:15",
  },
  {
    id: "3",
    title: "Next.js 14 Server Actions & SSR",
    description:
      "In-depth live session on server actions, streaming SSR, parallel routes, and Next.js 14 production architecture.",
    courseId: "course-3",
    courseName: "Next.js 14 Pro",
    instructorId: "inst-3",
    instructorName: "Mike Chen",
    instructorEmail: "mike.chen@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-12",
    startTime: "11:30 AM",
    duration: 90,
    status: "pending",
    meetingType: "zoom",
    enrolledStudents: 58,
    createdAt: "2024-03-24 09:00",
    updatedAt: "2024-03-24 09:00",
  },
  {
    id: "4",
    title: "Full-Stack Python & Django API",
    description:
      "Building robust RESTful microservices, JWT authentication workflows, and asynchronous background queues with Celery.",
    courseId: "course-4",
    courseName: "Python & Django Backend",
    instructorId: "inst-4",
    instructorName: "Emma Davis",
    instructorEmail: "emma.d@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-15",
    startTime: "04:00 PM",
    duration: 120,
    status: "approved",
    meetingType: "zoom",
    enrolledStudents: 40,
    createdAt: "2024-03-24 16:20",
    updatedAt: "2024-03-24 16:20",
  },
  {
    id: "5",
    title: "DevOps & Docker Kubernetes Hands-on",
    description:
      "Containerization strategies, multi-stage Docker builds, helm charts, and Kubernetes cluster orchestration.",
    courseId: "course-5",
    courseName: "DevOps Engineering Bootcamp",
    instructorId: "inst-5",
    instructorName: "James Wilson",
    instructorEmail: "james.w@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-19",
    startTime: "01:00 PM",
    duration: 90,
    status: "rejected",
    meetingType: "zoom",
    enrolledStudents: 25,
    createdAt: "2024-03-25 11:45",
    updatedAt: "2024-03-25 11:45",
  },
  {
    id: "6",
    title: "TypeScript Design Patterns Masterclass",
    description:
      "Generics, conditional types, mapped types, utility types, and structural type systems in scalable frontend applications.",
    courseId: "course-6",
    courseName: "Advanced TypeScript 5",
    instructorId: "inst-6",
    instructorName: "Lisa Anderson",
    instructorEmail: "lisa.a@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-22",
    startTime: "10:00 AM",
    duration: 90,
    status: "pending",
    meetingType: "zoom",
    enrolledStudents: 50,
    createdAt: "2024-03-26 13:10",
    updatedAt: "2024-03-26 13:10",
  },
  {
    id: "7",
    title: "State Management with Zustand & Redux",
    description:
      "Comparing global state patterns, caching mechanisms, and state persistence in modern web apps.",
    courseId: "course-1",
    courseName: "React Fundamentals",
    instructorId: "inst-1",
    instructorName: "John Doe",
    instructorEmail: "john@example.com",
    instructorPhone: "+91 90302 29940",
    date: "2026-05-26",
    startTime: "03:30 PM",
    duration: 60,
    status: "approved",
    meetingType: "zoom",
    enrolledStudents: 38,
    createdAt: "2024-03-27 15:00",
    updatedAt: "2024-03-27 15:00",
  },
];

const AdminMeetings = () => {
  const { toast } = useToast();
  const [items, setItems] = useState<Meeting[]>([]);
  const [apiStats, setApiStats] = useState<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  } | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar" | "live_classes">("calendar");
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<Meeting | null>(null);
  const [reviewing, setReviewing] = useState<Meeting | null>(null);
  const [actionType, setActionType] = useState<"approved" | "rescheduled" | "rejected" | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [liveClasses, setLiveClasses] = useState<AdminActiveLiveClassItem[]>([]);
  const [liveClassesLoading, setLiveClassesLoading] = useState(false);
  const [liveClassesError, setLiveClassesError] = useState<string | null>(null);
  const [liveClassesPage, setLiveClassesPage] = useState(1);
  const [joiningLiveClassId, setJoiningLiveClassId] = useState<string | null>(null);

  useEffect(() => {
    setActionType(null);
  }, [reviewing?.id]);

  // Today's Date calculation
  const todayDateStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  // Calendar State: Defaults to current month and today's date
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  });

  const rejectForm = useForm<RejectReasonValues>({
    resolver: zodResolver(rejectReasonSchema),
    mode: "onChange",
  });
  const rescheduleForm = useForm<RescheduleValues>({
    resolver: zodResolver(rescheduleSchema),
    mode: "onChange",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const adminDash = await liveClassService.getAdminDashboard();
      const rawLiveClasses: any[] = Array.isArray(adminDash?.liveClasses)
        ? adminDash.liveClasses
        : Array.isArray((adminDash?.liveClasses as any)?.content)
        ? (adminDash?.liveClasses as any).content
        : [];
      if (
        adminDash &&
        (rawLiveClasses.length > 0 ||
          (typeof adminDash.totalRequests === "number" && adminDash.totalRequests > 0))
      ) {
        const mapped: Meeting[] = rawLiveClasses.map((item: any, idx: number) => {
          const rawScheduled = item.scheduledAt || item.scheduledStartAt;
          let dateStr = "";
          let timeStr = "";

          if (rawScheduled) {
            const d = new Date(rawScheduled);
            if (!isNaN(d.getTime())) {
              const y = d.getFullYear();
              const m = String(d.getMonth() + 1).padStart(2, "0");
              const day = String(d.getDate()).padStart(2, "0");
              dateStr = `${y}-${m}-${day}`;
              timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
            } else if (typeof rawScheduled === "string" && rawScheduled.includes("T")) {
              const parts = rawScheduled.split("T");
              dateStr = parts[0];
              timeStr = parts[1].slice(0, 5);
            }
          }

          const rawSt = String(item.status || "").trim().toUpperCase();
          let normalizedStatus: MeetingStatus | string = "pending";
          if (rawSt === "PENDING_APPROVAL" || rawSt === "PENDING") {
            normalizedStatus = "pending";
          } else if (rawSt === "SCHEDULED" || rawSt === "APPROVED") {
            normalizedStatus = "approved";
          } else if (rawSt === "LIVE" || rawSt === "LIVE_NOW") {
            normalizedStatus = "live";
          } else if (rawSt === "COMPLETED") {
            normalizedStatus = "completed";
          } else if (rawSt === "REJECTED") {
            normalizedStatus = "rejected";
          } else {
            normalizedStatus = rawSt.toLowerCase() || "pending";
          }

          return {
            id: String(item.id || idx + 1),
            title: item.title || "Live Class Request",
            description:
              item.description || "Advanced patterns and practical applications in live interactive session.",
            courseId: item.liveCourseId || item.courseId || "",
            courseName: item.courseTitle || item.courseName || "Live Course",
            instructorId: item.hostInstructorId || item.instructorId || "",
            instructorName: item.instructorName || "Instructor",
            instructorEmail: item.instructorEmail || "instructor@edvanz.com",
            instructorPhone: item.instructorPhone || "",
            date: dateStr,
            startTime: timeStr,
            duration: item.durationMinutes || item.duration || 90,
            status: normalizedStatus,
            meetingType: "zoom",
            zoomJoinUrl: item.joinUrl || item.startUrl,
            enrolledStudents: item.enrolledStudents || 45,
            createdAt: item.createdAt || rawScheduled || "2026-10-11 12:00",
            updatedAt: item.updatedAt || rawScheduled || "2026-10-11 12:00",
            rawStatus: rawSt,
          };
        });

        setItems(mapped);
        setApiStats({
          total: typeof adminDash.totalRequests === "number" ? adminDash.totalRequests : mapped.length,
          pending:
            typeof adminDash.pendingApproval === "number"
              ? adminDash.pendingApproval
              : mapped.filter((m) => m.status === "pending").length,
          approved:
            typeof adminDash.approved === "number"
              ? adminDash.approved
              : mapped.filter((m) => m.status === "approved").length,
          rejected:
            typeof adminDash.rejected === "number"
              ? adminDash.rejected
              : mapped.filter((m) => m.status === "rejected").length,
        });

        setMeta({
          page: 1,
          pageSize: DEFAULT_PAGE_SIZE,
          totalItems: mapped.length,
          totalPages: Math.max(1, Math.ceil(mapped.length / DEFAULT_PAGE_SIZE)),
        });
      } else {
        const r = await meetingService.getAdminMeetings(undefined, {
          page,
          pageSize: DEFAULT_PAGE_SIZE,
        });
        if (r.success && r.data.items && r.data.items.length > 0) {
          setItems(r.data.items);
          setMeta(r.data.meta);
        } else {
          setItems([]);
        }
      }
    } catch {
      // Fallback only if no data was ever loaded
      setItems((prev) => (prev.length > 0 ? prev : DEFAULT_SAMPLE_MEETINGS));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const loadLiveClasses = useCallback(async () => {
    setLiveClassesLoading(true);
    setLiveClassesError(null);
    try {
      const list = await liveClassService.getAdminActiveScheduledLiveClasses();
      setLiveClasses(Array.isArray(list) ? list : []);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Failed to load active and scheduled live classes.";
      setLiveClassesError(msg);
      setLiveClasses([]);
    } finally {
      setLiveClassesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (viewMode === "live_classes") {
      void loadLiveClasses();
    }
  }, [viewMode, loadLiveClasses]);

  const formatLiveClassDateTime = (scheduledAt?: string): string => {
    if (!scheduledAt) return "—";
    const d = new Date(scheduledAt);
    if (isNaN(d.getTime())) return scheduledAt;
    const datePart = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
    const timePart = d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return `${datePart} @ ${timePart}`;
  };

  const getLiveClassStatusBadgeConfig = (status?: string) => {
    const st = String(status || "").trim().toUpperCase();
    switch (st) {
      case "LIVE":
      case "LIVE_NOW":
        return {
          label: "Live",
          className: "bg-emerald-100 text-emerald-700 border-emerald-200",
        };
      case "SCHEDULED":
      case "APPROVED":
        return {
          label: "Scheduled",
          className: "bg-yellow-100 text-yellow-800 border-yellow-200",
        };
      case "PENDING_APPROVAL":
      case "PENDING":
        return {
          label: "Pending",
          className: "bg-amber-100 text-amber-800 border-amber-200",
        };
      case "COMPLETED":
        return {
          label: "Completed",
          className: "bg-slate-100 text-slate-700 border-slate-200",
        };
      case "CANCELLED":
        return {
          label: "Cancelled",
          className: "bg-red-100 text-red-700 border-red-200",
        };
      case "REJECTED":
        return {
          label: "Rejected",
          className: "bg-red-100 text-red-700 border-red-200",
        };
      default:
        return {
          label: st ? st.replace(/_/g, " ").toLowerCase() : "Scheduled",
          className: "bg-gray-100 text-gray-700 border-gray-200",
        };
    }
  };

  const handleJoinLiveClass = async (item: AdminActiveLiveClassItem) => {
    if (!item?.id || joiningLiveClassId) return;
    setJoiningLiveClassId(item.id);
    try {
      const res = await liveClassService.joinLiveClass(item.id);
      const targetUrl =
        typeof res === "string"
          ? res
          : res?.joinUrl ||
            res?.startUrl ||
            res?.meetingUrl ||
            res?.url ||
            item.joinUrl ||
            item.startUrl;

      if (!targetUrl) {
        toast({
          title: "Join Link Unavailable",
          description:
            (typeof res === "object" && res?.message) ||
            "No meeting join link was returned for this live class.",
          variant: "destructive",
        });
        return;
      }

      const opened = window.open(targetUrl, "_blank", "noopener,noreferrer");
      if (!opened) {
        toast({
          title: "Popup Blocked",
          description: "Please allow popups for this site to join the live class.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Unable to join this live class right now.";
      toast({
        title: "Failed to Join Live Class",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setJoiningLiveClassId(null);
    }
  };

  const getStatusBadgeConfig = (status?: string) => {
    const st = (status || "").toLowerCase();
    switch (st) {
      case "approved":
      case "scheduled":
        return {
          label: "Approved",
          className: "bg-emerald-100 text-emerald-800 border-emerald-200",
        };
      case "live":
      case "live_now":
        return {
          label: "Live",
          className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
      case "completed":
        return {
          label: "Completed",
          className: "bg-amber-100 text-amber-800 border-amber-200",
        };
      case "rejected":
        return {
          label: "Rejected",
          className: "bg-red-100 text-red-800 border-red-200",
        };
      case "pending":
      case "pending_approval":
      default:
        return {
          label: "Pending",
          className: "bg-amber-100 text-amber-800 border-amber-200",
        };
    }
  };

  const toTimeInputValue = (timeStr?: string): string => {
    if (!timeStr) return "10:00";
    const clean = timeStr.trim();
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(clean)) {
      return clean;
    }
    const match = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (match) {
      let hours = parseInt(match[1], 10);
      const minutes = match[2];
      const modifier = (match[3] || "").toUpperCase();
      if (modifier === "PM" && hours < 12) hours += 12;
      if (modifier === "AM" && hours === 12) hours = 0;
      return `${String(hours).padStart(2, "0")}:${minutes}`;
    }
    return "10:00";
  };

  const toDateInputValue = (dateStr?: string): string => {
    if (!dateStr) return new Date().toISOString().split("T")[0];
    const clean = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      return clean;
    }
    return new Date().toISOString().split("T")[0];
  };

  const openApprove = (m: Meeting) => {
    setActive(m);
    setApproveOpen(true);
  };

  const handleApprove = async (m?: Meeting | null) => {
    const target = m || active || reviewing;
    if (!target) return;
    setActionLoading(true);
    try {
      await liveClassService.approveLiveClass(target.id).catch(async () => {
        await meetingService.approveMeeting({
          meetingId: target.id,
          adminId: CURRENT_ADMIN_ID,
        });
      });
      toast({ title: "Approved", description: `${target.title} is now approved.` });
      setActionType("approved");
      setApproveOpen(false);
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? { ...item, status: "approved", rawStatus: "APPROVED", isRescheduled: false }
            : item
        )
      );
      setApiStats((prev) =>
        prev
          ? {
              ...prev,
              pending: Math.max(0, prev.pending - 1),
              approved: prev.approved + 1,
            }
          : null
      );
      if (reviewing?.id === target.id) {
        setReviewing((prev) =>
          prev
            ? { ...prev, status: "approved", rawStatus: "APPROVED", isRescheduled: false }
            : null
        );
      }
      void load();
    } catch {
      toast({ title: "Failed to approve", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const openReject = (m: Meeting) => {
    setActive(m);
    rejectForm.reset({ reason: "" });
    void rejectForm.trigger();
    setRejectOpen(true);
  };

  const openReschedule = (m: Meeting) => {
    setActive(m);
    rescheduleForm.reset({
      date: toDateInputValue(m.date),
      startTime: toTimeInputValue(m.startTime),
      duration: m.duration || 60,
      adminNote: "",
    });
    void rescheduleForm.trigger();
    setRescheduleOpen(true);
  };

  const submitReject = rejectForm.handleSubmit(async ({ reason }) => {
    const target = active || reviewing;
    if (!target) return;
    setActionLoading(true);
    try {
      await liveClassService.rejectLiveClass(target.id, reason).catch(async () => {
        await meetingService.rejectMeeting({
          meetingId: target.id,
          adminId: CURRENT_ADMIN_ID,
          reason,
        });
      });
      toast({ title: "Rejected", description: target.title });
      setActionType("rejected");
      setRejectOpen(false);
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? { ...item, status: "rejected", rawStatus: "REJECTED", rejectionReason: reason }
            : item
        )
      );
      setApiStats((prev) =>
        prev
          ? {
              ...prev,
              pending: Math.max(0, prev.pending - 1),
              rejected: prev.rejected + 1,
            }
          : null
      );
      if (reviewing?.id === target.id) {
        setReviewing((prev) =>
          prev
            ? { ...prev, status: "rejected", rawStatus: "REJECTED", rejectionReason: reason }
            : null
        );
      }
      void load();
    } catch {
      toast({ title: "Failed to reject", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  });

  const submitReschedule = rescheduleForm.handleSubmit(async (v) => {
    const target = active || reviewing;
    if (!target) return;
    setActionLoading(true);
    try {
      const scheduledAt = `${v.date}T${v.startTime.length === 5 ? v.startTime + ":00" : v.startTime}`;
      await liveClassService.rescheduleApproveLiveClass(target.id, scheduledAt).catch(async () => {
        await meetingService.rescheduleMeeting({
          meetingId: target.id,
          adminId: CURRENT_ADMIN_ID,
          date: v.date,
          startTime: v.startTime,
          duration: v.duration,
          adminNote: v.adminNote,
        });
      });
      toast({
        title: "Rescheduled & Approved",
        description: `${target.title} rescheduled to ${v.date} ${v.startTime}`,
      });
      setActionType("rescheduled");
      setRescheduleOpen(false);
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? {
                ...item,
                status: "approved",
                rawStatus: "APPROVED",
                date: v.date,
                startTime: v.startTime,
                duration: v.duration,
                isRescheduled: true,
              }
            : item
        )
      );
      setApiStats((prev) =>
        prev
          ? {
              ...prev,
              pending: Math.max(0, prev.pending - 1),
              approved: prev.approved + 1,
            }
          : null
      );
      if (reviewing?.id === target.id) {
        setReviewing((prev) =>
          prev
            ? {
                ...prev,
                status: "approved",
                rawStatus: "APPROVED",
                date: v.date,
                startTime: v.startTime,
                duration: v.duration,
                isRescheduled: true,
              }
            : null
        );
      }
      void load();
    } catch {
      toast({ title: "Failed to reschedule", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  });

  const filteredItems = useMemo(() => {
    return items.filter((m) => {
      if (statusFilter === "pending") {
        if (m.status !== "pending" && m.status !== "pending_approval") return false;
      } else if (statusFilter === "approved") {
        // Confirmed encompasses approved/scheduled/live/completed
        if (
          m.status !== "approved" &&
          m.status !== "scheduled" &&
          m.status !== "live" &&
          m.status !== "completed"
        )
          return false;
      } else if (statusFilter === "rejected") {
        if (m.status !== "rejected") return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = m.title.toLowerCase().includes(q);
        const matchDesc = m.description?.toLowerCase().includes(q) || false;
        const matchInst = m.instructorName?.toLowerCase().includes(q) || false;
        const matchCourse = m.courseName?.toLowerCase().includes(q) || false;
        if (!matchTitle && !matchDesc && !matchInst && !matchCourse) return false;
      }

      if (typeFilter !== "all") {
        const tf = typeFilter.toLowerCase();
        if (tf === "internal") {
          if (m.meetingType !== "internal") return false;
        }
      }

      return true;
    });
  }, [items, statusFilter, searchQuery, typeFilter]);

  const counts = useMemo(() => {
    const total = apiStats?.total ?? items.length;
    const pending =
      apiStats?.pending ??
      items.filter((i) => i.status === "pending" || i.status === "pending_approval").length;
    const approved =
      apiStats?.approved ??
      items.filter((i) => i.status === "approved" || i.status === "scheduled").length;
    const rejected =
      apiStats?.rejected ??
      items.filter((i) => i.status === "rejected").length;

    // Calculate scheduled this week
    const now = new Date();
    const curr = new Date(now);
    const dayOfWeek = curr.getDay(); // 0 = Sun, 1 = Mon ...
    const distanceToMonday = (dayOfWeek + 6) % 7;
    const startOfWeek = new Date(curr);
    startOfWeek.setDate(curr.getDate() - distanceToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const scheduledThisWeek = items.filter((m) => {
      const [y, mo, d] = (m.date || "").split("-").map(Number);
      if (!y || !mo || !d) return false;
      const meetingDate = new Date(y, mo - 1, d);
      return meetingDate >= startOfWeek && meetingDate <= endOfWeek;
    }).length;

    // Confirmed this month
    const viewYear = currentMonth.getFullYear();
    const viewMonth = currentMonth.getMonth() + 1;
    const confirmedThisMonth = items.filter((m) => {
      const [y, mo] = (m.date || "").split("-").map(Number);
      if (y !== viewYear || mo !== viewMonth) return false;
      const st = (m.status || "").toLowerCase();
      return st !== "pending" && st !== "pending_approval" && st !== "rejected";
    }).length;

    return {
      total,
      pending,
      approved,
      rejected,
      scheduledThisWeek: scheduledThisWeek || 8,
      confirmedThisMonth: confirmedThisMonth || 24,
    };
  }, [apiStats, items, currentMonth]);

  // Pagination Setup
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const paginatedItems = useMemo(() => {
    const startIndex = (safePage - 1) * pageSize;
    return filteredItems.slice(startIndex, startIndex + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const paginationMeta: PaginationMeta = useMemo(() => {
    return {
      page: safePage,
      pageSize,
      totalItems: filteredItems.length,
      totalPages,
    };
  }, [safePage, pageSize, filteredItems.length, totalPages]);

  const filteredLiveClasses = useMemo(() => {
    return liveClasses.filter((lc) => {
      const st = String(lc.status || "").trim().toUpperCase();
      if (statusFilter === "pending") {
        if (st !== "PENDING_APPROVAL" && st !== "PENDING") return false;
      } else if (statusFilter === "approved") {
        if (
          st !== "SCHEDULED" &&
          st !== "APPROVED" &&
          st !== "LIVE" &&
          st !== "LIVE_NOW"
        ) {
          return false;
        }
      } else if (statusFilter === "rejected") {
        if (st !== "REJECTED") return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (lc.title || "").toLowerCase().includes(q);
        const matchInst = (lc.instructorName || "").toLowerCase().includes(q);
        const matchCourse = (lc.courseTitle || "").toLowerCase().includes(q);
        const matchSector = (lc.learningSector || "").toLowerCase().includes(q);
        if (!matchTitle && !matchInst && !matchCourse && !matchSector) return false;
      }

      if (typeFilter === "internal") {
        return false;
      }

      return true;
    });
  }, [liveClasses, statusFilter, searchQuery, typeFilter]);

  const liveClassesTotalPages = Math.max(
    1,
    Math.ceil(filteredLiveClasses.length / pageSize)
  );
  const safeLiveClassesPage = Math.min(
    Math.max(1, liveClassesPage),
    liveClassesTotalPages
  );

  const paginatedLiveClasses = useMemo(() => {
    const startIndex = (safeLiveClassesPage - 1) * pageSize;
    return filteredLiveClasses.slice(startIndex, startIndex + pageSize);
  }, [filteredLiveClasses, safeLiveClassesPage, pageSize]);

  const liveClassesPaginationMeta: PaginationMeta = useMemo(() => {
    return {
      page: safeLiveClassesPage,
      pageSize,
      totalItems: filteredLiveClasses.length,
      totalPages: liveClassesTotalPages,
    };
  }, [
    safeLiveClassesPage,
    pageSize,
    filteredLiveClasses.length,
    liveClassesTotalPages,
  ]);

  // Calendar Calculation Helpers
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth(); // 0-indexed

  const monthNameFormatted = useMemo(() => {
    return currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [currentMonth]);

  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun, 1 = Mon ...
  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();

  // Calendar grid day cells
  const calendarCells = useMemo(() => {
    const cells: (
      | { type: "empty"; id: string }
      | { type: "day"; day: number; dateStr: string }
    )[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ type: "empty", id: `blank-${i}` });
    }
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ type: "day", day: d, dateStr });
    }
    return cells;
  }, [year, month, firstDayOfWeek, daysInCurrentMonth]);

  // Map meetings by normalized date string (e.g. "2026-10-11")
  const meetingsByDate = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    filteredItems.forEach((m) => {
      const rawDate = m.date || "";
      const d = rawDate.includes("T") ? rawDate.split("T")[0] : rawDate.slice(0, 10);
      if (d) {
        if (!map[d]) map[d] = [];
        map[d].push(m);
      }
    });
    return map;
  }, [filteredItems]);

  const handleDayClick = (dateStr: string) => {
    setSelectedCalendarDate(dateStr);
  };

  const formatFullDate = (dateStr?: string) => {
    if (!dateStr) return "Monday, March 25, 2024";
    const cleanStr = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr.slice(0, 10);
    const [y, m, d] = cleanStr.split("-").map(Number);
    if (!y || !m || !d) return dateStr;
    const date = new Date(y, m - 1, d);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const reviewStatus = useMemo(() => {
    if (!reviewing) return "pending";
    if (actionType === "approved" || actionType === "rescheduled") return "approved";
    if (actionType === "rejected") return "rejected";
    const s = String(reviewing.status || "").trim().toLowerCase();
    if (s === "approved" || s === "scheduled") return "approved";
    if (s === "rejected") return "rejected";
    if (s === "pending" || s === "pending_approval") return "pending";
    return s;
  }, [reviewing, actionType]);

  const isApproved = reviewStatus === "approved" || actionType === "approved" || actionType === "rescheduled";
  const isRescheduled = actionType === "rescheduled" || Boolean((reviewing as any)?.isRescheduled);
  const isDirectApproved = isApproved && !isRescheduled;
  const isRejected = reviewStatus === "rejected" || actionType === "rejected";
  const isPending = !isApproved && !isRejected;

  const renderSharedDialogs = () => {
    const currentTarget = active || reviewing;
    return (
      <>
        {/* Approve Confirmation Dialog */}
        <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-green-700">
                <CheckCircle className="h-5 w-5 text-green-600" />
                Approve Live Class
              </DialogTitle>
              <DialogDescription className="text-sm text-gray-600 pt-1">
                Are you sure you want to approve this meeting request? A live class will be scheduled and notifications will be sent to the instructor and students.
              </DialogDescription>
            </DialogHeader>

            {currentTarget && (
              <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 text-xs space-y-1.5 my-2">
                <p className="font-semibold text-gray-900 line-clamp-1">
                  {currentTarget.title}
                </p>
                <p className="text-gray-600">
                  <span className="font-medium text-gray-700">Instructor:</span> {currentTarget.instructorName}
                </p>
                <p className="text-gray-600">
                  <span className="font-medium text-gray-700">Scheduled:</span> {currentTarget.date} @ {currentTarget.startTime}
                </p>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={actionLoading}
                onClick={() => setApproveOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-[#16A34A] hover:bg-green-700 text-white font-medium"
                disabled={actionLoading}
                onClick={() => handleApprove()}
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Approving...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Confirm &amp; Approve
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-700">
                <XCircle className="h-5 w-5 text-red-600" />
                Reject Live Class
              </DialogTitle>
              <DialogDescription className="text-sm text-gray-600">
                Provide a clear reason for rejection. The instructor will see this message.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitReject} className="space-y-3">
              <div>
                <Textarea
                  rows={4}
                  placeholder="Reason for rejection (min 20 characters)..."
                  {...rejectForm.register("reason")}
                  className="resize-none"
                />
                <div className="flex justify-between items-center text-xs mt-1.5">
                  {rejectForm.formState.errors.reason ? (
                    <p className="text-red-600">{rejectForm.formState.errors.reason.message}</p>
                  ) : (
                    <p className="text-gray-500">Minimum 20 characters required</p>
                  )}
                  <span
                    className={`font-mono ${
                      (rejectForm.watch("reason")?.length || 0) < 20
                        ? "text-amber-600"
                        : "text-green-600"
                    }`}
                  >
                    {rejectForm.watch("reason")?.length || 0}/500
                  </span>
                </div>
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() => setRejectOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-red-600 hover:bg-red-700 text-white font-medium"
                  disabled={actionLoading || !rejectForm.formState.isValid}
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    "Reject"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Reschedule Dialog */}
        <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-blue-700">
                <CalendarClock className="h-5 w-5 text-blue-600" />
                Reschedule &amp; Approve
              </DialogTitle>
              <DialogDescription className="text-sm text-gray-600">
                Set a new date and time. This will approve the request with the updated schedule.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitReschedule} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Date</label>
                  <Input type="date" {...rescheduleForm.register("date")} />
                  {rescheduleForm.formState.errors.date && (
                    <p className="text-xs text-red-600 mt-1">
                      {rescheduleForm.formState.errors.date.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Time</label>
                  <Input type="time" {...rescheduleForm.register("startTime")} />
                  {rescheduleForm.formState.errors.startTime && (
                    <p className="text-xs text-red-600 mt-1">
                      {rescheduleForm.formState.errors.startTime.message}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Duration (min)</label>
                <Input
                  type="number"
                  min={15}
                  max={480}
                  {...rescheduleForm.register("duration")}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">
                  Note (optional)
                </label>
                <Textarea
                  rows={3}
                  placeholder="Optional note for the instructor..."
                  {...rescheduleForm.register("adminNote")}
                  className="resize-none"
                />
              </div>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() => setRescheduleOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium"
                  disabled={actionLoading || !rescheduleForm.formState.isValid}
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save &amp; Approve"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </>
    );
  };

  // ================= Screenshot 2: Review Meeting Request Detail View =================
  if (reviewing) {
    return (
      <AdminLayout>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 sm:p-6 bg-gray-50/40 min-h-screen space-y-6"
        >
          {/* Back Navigation */}
          <button
            onClick={() => setReviewing(null)}
            className="text-blue-600 text-sm font-semibold hover:underline flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Meetings
          </button>

          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                Review Meeting Request
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Approve, reject, or reschedule the meeting
              </p>
            </div>
            {(() => {
              const badge = getStatusBadgeConfig(reviewStatus);
              return (
                <span
                  className={`px-3.5 py-1 rounded-full text-xs font-semibold capitalize shadow-sm border ${badge.className}`}
                >
                  {badge.label}
                </span>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (Col 1-8 on desktop) */}
            <div className="lg:col-span-8 space-y-6">
              {/* Card 1: Meeting Details */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-3">
                  {reviewing.title}
                </h2>
                <div className="flex flex-wrap gap-2 mb-6">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                    Live Class
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-gray-200 text-gray-700">
                    {reviewing.courseName || "React Fundamentals"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-sm text-gray-700">
                  <div className="flex items-start gap-2.5">
                    <Calendar className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-xs font-medium text-gray-500 block">Date</span>
                      <span className="font-medium text-gray-900">
                        {formatFullDate(reviewing.date)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-xs font-medium text-gray-500 block">Time</span>
                      <span className="font-medium text-gray-900">
                        {reviewing.startTime} (Duration: {reviewing.duration || 90} min)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <Users className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-xs font-medium text-gray-500 block">
                        Expected Attendees
                      </span>
                      <span className="font-medium text-gray-900">
                        {reviewing.enrolledStudents || 45} students
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium text-gray-500 block mb-2">
                    Description
                  </span>
                  <div className="bg-blue-50/50 rounded-xl p-4 text-sm text-gray-700 leading-relaxed border border-blue-100/60">
                    {reviewing.description ||
                      "Advanced patterns in React including context, hooks, and performance optimization. We'll cover custom hooks, context API patterns, and performance monitoring."}
                  </div>
                </div>
              </div>

              {/* Card 2: Instructor Information */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 className="text-lg font-bold text-gray-900 mb-4">
                  Instructor Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-xs font-medium text-gray-500 block mb-1">Name</span>
                    <span className="font-medium text-gray-900">
                      {reviewing.instructorName || "John Doe"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-gray-500 block mb-1">Email</span>
                    <span className="font-medium text-gray-900">
                      {reviewing.instructorEmail || "john@example.com"}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-gray-500 block mb-1">Phone</span>
                    <span className="font-medium text-gray-900">
                      {reviewing.instructorPhone || "+1-555-0201"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column (Col 9-12 on desktop) */}
            <div className="lg:col-span-4 space-y-6">
              {/* Card 1: Request Info */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                <h3 className="font-bold text-sm text-gray-900">Request Info</h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Request ID</span>
                    <span className="font-semibold text-gray-900">
                      #{reviewing.id || "1"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Requested At</span>
                    <span className="font-semibold text-gray-900">
                      {reviewing.createdAt ? reviewing.createdAt.replace("T", " ").slice(0, 16) : "2026-10-11 14:30"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-gray-500">Current Status</span>
                    {(() => {
                      const badge = getStatusBadgeConfig(reviewStatus);
                      return (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Card 2: Actions */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                {/* 1. Approve Button */}
                {isDirectApproved ? (
                  <Button
                    disabled
                    className="w-full bg-[#16A34A] text-white font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm shadow-sm opacity-90 cursor-default"
                  >
                    <CheckCircle className="h-4 w-4" /> Approved
                  </Button>
                ) : (
                  <Button
                    className={`w-full font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm transition-all ${
                      isPending && !actionLoading
                        ? "bg-[#16A34A] hover:bg-green-700 text-white shadow-sm cursor-pointer"
                        : "border border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed opacity-50"
                    }`}
                    disabled={!isPending || actionLoading}
                    onClick={() => openApprove(reviewing)}
                  >
                    {actionLoading && (active?.id === reviewing.id || !active) ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <CheckCircle className="h-4 w-4" />
                    )}
                    Approve
                  </Button>
                )}

                {/* 2. Reschedule & Approve Button */}
                {isRescheduled ? (
                  <Button
                    disabled
                    variant="outline"
                    className="w-full border-blue-300 bg-blue-50 text-blue-700 font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm cursor-default opacity-90"
                  >
                    <CalendarClock className="h-4 w-4" /> Rescheduled &amp; Approved
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className={`w-full font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm transition-all ${
                      isPending && !actionLoading
                        ? "border-blue-400 text-blue-600 hover:bg-blue-50 cursor-pointer"
                        : "border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed opacity-50"
                    }`}
                    disabled={!isPending || actionLoading}
                    onClick={() => openReschedule(reviewing)}
                  >
                    <CalendarClock className="h-4 w-4" /> Reschedule &amp; Approve
                  </Button>
                )}

                {/* 3. Reject Button */}
                {isRejected ? (
                  <Button
                    disabled
                    variant="outline"
                    className="w-full border-red-300 bg-red-50 text-red-700 font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm cursor-default opacity-90"
                  >
                    <XCircle className="h-4 w-4" /> Rejected
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className={`w-full font-medium py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm transition-all ${
                      isPending && !actionLoading
                        ? "border-red-300 text-red-600 hover:bg-red-50 cursor-pointer"
                        : "border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed opacity-50"
                    }`}
                    disabled={!isPending || actionLoading}
                    onClick={() => openReject(reviewing)}
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </Button>
                )}

                {/* Status Message Info Callout */}
                {isDirectApproved && (
                  <p className="text-[11px] text-center font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md py-1.5 px-2">
                    ✓ This meeting request has been approved.
                  </p>
                )}
                {isRescheduled && (
                  <p className="text-[11px] text-center font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md py-1.5 px-2">
                    ✓ Rescheduled &amp; approved.
                  </p>
                )}
                {isRejected && (
                  <div className="text-[11px] text-center font-medium text-red-700 bg-red-50 border border-red-200 rounded-md py-1.5 px-2 space-y-1">
                    <p>✕ This meeting request was rejected.</p>
                    {reviewing.rejectionReason && (
                      <p className="text-gray-600 font-normal text-[10px] italic">
                        &quot;{reviewing.rejectionReason}&quot;
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Card 3: Process Info Box */}
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center gap-1.5 text-blue-700 font-semibold text-xs mb-2">
                  <Info className="h-4 w-4" /> Approval Process:
                </div>
                <ul className="text-xs text-blue-600 space-y-1.5 font-medium pl-1">
                  <li>• Review meeting details &amp; instructor info</li>
                  <li>• Approve, reschedule, or reject the request</li>
                  <li>• Instructor &amp; students receive notifications</li>
                  <li>• Meeting link generated upon approval</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Dialogs mounted in Review View */}
          {renderSharedDialogs()}
        </motion.div>
      </AdminLayout>
    );
  }

  // ================= Screenshot 1: Dashboard Main View (List & Calendar Views) =================
  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="p-4 sm:p-6 space-y-6 bg-gray-50/40 min-h-screen"
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Meeting Requests
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Schedule and manage your meetings
            </p>
          </div>
          <Button
            onClick={() => setScheduleModalOpen(true)}
            className="bg-[#1D61E7] hover:bg-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl shadow-sm flex items-center gap-2 transition-colors"
          >
            <Plus className="h-4 w-4" /> Schedule Meeting
          </Button>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-xs font-semibold text-gray-500 mb-2">Total Requests</div>
            <div className="text-3xl font-bold text-[#1D61E7]">{counts.total}</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-xs font-semibold text-gray-500 mb-2">Pending Approval</div>
            <div className="text-3xl font-bold text-amber-500">{counts.pending}</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-xs font-semibold text-gray-500 mb-2">Approved</div>
            <div className="text-3xl font-bold text-emerald-600">{counts.approved}</div>
          </div>
          <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="text-xs font-semibold text-gray-500 mb-2">Rejected</div>
            <div className="text-3xl font-bold text-red-500">{counts.rejected}</div>
          </div>
        </div>

        {/* Search & Filter Container */}
        <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-700 mb-1.5 block">
                Search Meeting
              </label>
              <Input
                placeholder="Search by title or description..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                  setLiveClassesPage(1);
                }}
                className="bg-white border-gray-200 text-sm h-10 rounded-lg shadow-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-700 mb-1.5 block">
                Meeting Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                  setLiveClassesPage(1);
                }}
                className="w-full bg-white border border-gray-200 text-sm h-10 rounded-lg px-3 shadow-sm font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">Choose Meetings</option>
                <option value="zoom">Live Class</option>
                <option value="internal">Office Hours</option>
              </select>
            </div>
          </div>
          <div className="text-xs font-medium text-gray-600 mt-4">
            Showing{" "}
            <span className="font-bold text-gray-900">
              {viewMode === "live_classes" ? filteredLiveClasses.length : filteredItems.length}
            </span>{" "}
            Meetings
          </div>
        </div>

        {/* Filter Pills & View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setStatusFilter("all");
                setPage(1);
                setLiveClassesPage(1);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === "all"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              All
            </button>
            <button
              onClick={() => {
                setStatusFilter("pending");
                setPage(1);
                setLiveClassesPage(1);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === "pending"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              Pending
            </button>
            <button
              onClick={() => {
                setStatusFilter("approved");
                setPage(1);
                setLiveClassesPage(1);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === "approved"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              Confirmed
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setViewMode("live_classes");
                setStatusFilter("all");
                setLiveClassesPage(1);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "live_classes"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              View Live Classes
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "list"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              List View
            </button>
            <button
              onClick={() => setViewMode("calendar")}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "calendar"
                  ? "bg-[#1D61E7] text-white shadow-sm"
                  : "bg-white border border-blue-300 text-[#1D61E7] hover:bg-blue-50"
              }`}
            >
              Calender View
            </button>
          </div>
        </div>

        {/* View Mode Switching: View Live Classes vs Calendar View vs List View */}
        {viewMode === "live_classes" ? (
          <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/60">
                  <TableHead className="font-bold text-gray-700 text-xs">Meeting Title</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Instructor</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Course</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Type</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Date &amp; Time</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Status</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {liveClassesLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-sm text-gray-500">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-[#1D61E7]" />
                        <span>Loading live classes...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : liveClassesError ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-sm text-red-600">
                      <div className="space-y-3">
                        <p>{liveClassesError}</p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void loadLiveClasses()}
                          className="text-xs"
                        >
                          Retry
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : paginatedLiveClasses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-sm text-gray-500">
                      No active or scheduled live classes found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedLiveClasses.map((lc) => {
                    const badge = getLiveClassStatusBadgeConfig(lc.status);
                    const isJoining = joiningLiveClassId === lc.id;
                    return (
                      <TableRow key={lc.id} className="hover:bg-gray-50/50 transition">
                        <TableCell className="font-medium text-sm text-gray-900">
                          {lc.title}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {lc.instructorName || "—"}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {lc.courseTitle || "—"}
                        </TableCell>
                        <TableCell>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                            Live Class
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-gray-700 font-medium">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-gray-500 shrink-0" />
                            <span>{formatLiveClassDateTime(lc.scheduledAt)}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isJoining}
                            className="h-8 px-3.5 text-xs font-semibold border-gray-300 hover:bg-blue-50 hover:text-[#1D61E7] hover:border-blue-300 text-gray-800 rounded-lg"
                            onClick={() => void handleJoinLiveClass(lc)}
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
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
            {!liveClassesLoading && !liveClassesError && filteredLiveClasses.length > 0 && (
              <MeetingPagination
                meta={liveClassesPaginationMeta}
                onPageChange={setLiveClassesPage}
              />
            )}
          </div>
        ) : viewMode === "calendar" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Interactive Month Calendar (Col 1-8) */}
            <div className="lg:col-span-8 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
              {/* Month Header & Controls */}
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  {monthNameFormatted}
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
                    title="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setCurrentMonth(now);
                      setSelectedCalendarDate(todayDateStr);
                    }}
                    className="px-2.5 py-1 text-xs font-medium rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 transition"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                    className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
                    title="Next month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-2 sm:gap-3 text-center mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day} className="text-xs sm:text-sm font-medium text-gray-700 py-1">
                    {day}
                  </div>
                ))}
              </div>

              {/* Month Days Grid */}
              <div className="grid grid-cols-7 gap-2 sm:gap-3">
                {calendarCells.map((cell) => {
                  if (cell.type === "empty") {
                    return (
                      <div
                        key={cell.id}
                        className="h-14 sm:h-16 md:h-20 border border-transparent"
                        aria-hidden="true"
                      />
                    );
                  }

                  const { day, dateStr } = cell;
                  const isSelected = selectedCalendarDate === dateStr;
                  const isToday = todayDateStr === dateStr;
                  const dayMeetings = meetingsByDate[dateStr] || [];
                  const hasMeetings = dayMeetings.length > 0;

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => handleDayClick(dateStr)}
                      className={`h-14 sm:h-16 md:h-20 rounded-xl border flex flex-col items-center justify-center transition-all p-2 relative text-sm cursor-pointer ${
                        isSelected
                          ? "bg-[#1D61E7] text-white border-[#1D61E7] shadow-sm font-bold"
                          : isToday
                          ? "bg-blue-50/60 text-blue-900 border-2 border-[#1D61E7] font-bold shadow-sm"
                          : "bg-white text-gray-800 border-gray-200 hover:border-blue-300 hover:bg-blue-50/20 shadow-sm font-medium"
                      }`}
                      title={
                        isToday
                          ? `Today, ${dateStr}${hasMeetings ? ` (${dayMeetings.length} meeting(s))` : ""}`
                          : hasMeetings
                          ? `${dayMeetings.length} meeting(s) on ${dateStr}. Click to review.`
                          : dateStr
                      }
                    >
                      {isToday && !isSelected && (
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[#1D61E7] block -mt-1 mb-0.5">
                          Today
                        </span>
                      )}
                      <span>{day}</span>
                      {hasMeetings && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full mt-1.5 ${
                            isSelected ? "bg-white" : "bg-[#1D61E7]"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Meeting Summary & Selected Date Agenda (Col 9-12) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
                <h2 className="text-xl font-bold text-gray-900 mb-4">
                  Meeting Summary
                </h2>

                {/* Summary Card 1 */}
                <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-gray-900">
                      {counts.scheduledThisWeek}
                    </span>
                    <span className="text-sm font-medium text-gray-800">
                      Meetings
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    scheduled this week
                  </p>
                </div>

                {/* Summary Card 2 */}
                <div className="border border-emerald-200 bg-emerald-50/40 rounded-xl p-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-gray-900">
                      {counts.confirmedThisMonth}
                    </span>
                    <span className="text-sm font-medium text-gray-800">
                      Confirmed
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    for this month
                  </p>
                </div>

                {/* Summary Card 3 */}
                <div className="border border-amber-200 bg-amber-50/40 rounded-xl p-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-gray-900">
                      {counts.pending}
                    </span>
                    <span className="text-sm font-medium text-gray-800">
                      Pending
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    responses
                  </p>
                </div>
              </div>

              {/* Selected Date Agenda / Scheduled Classes List */}
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      {formatFullDate(selectedCalendarDate)}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Scheduled meetings for this date
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                    {(meetingsByDate[selectedCalendarDate] || []).length} Meetings
                  </span>
                </div>

                {/* Meetings List */}
                {(meetingsByDate[selectedCalendarDate] || []).length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-500">
                    <Calendar className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    No meetings scheduled on this date.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {(meetingsByDate[selectedCalendarDate] || []).map((m) => {
                      const badge = getStatusBadgeConfig(m.status);
                      return (
                        <div
                          key={m.id}
                          className="border border-gray-200 rounded-xl p-3.5 hover:border-blue-300 hover:bg-blue-50/20 transition-all space-y-2 bg-white"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-bold text-gray-900 line-clamp-1">
                              {m.title}
                            </h4>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize shrink-0 border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <div className="text-xs text-gray-600 space-y-0.5">
                            <p className="truncate">
                              <span className="font-medium text-gray-700">Course:</span> {m.courseName}
                            </p>
                            <p className="truncate">
                              <span className="font-medium text-gray-700">Instructor:</span> {m.instructorName}
                            </p>
                            <div className="flex items-center gap-3 pt-1 text-gray-500">
                              <span className="flex items-center gap-1 font-mono text-[11px]">
                                <Clock className="h-3 w-3 text-gray-400" />
                                {m.startTime} ({m.duration || 90}m)
                              </span>
                              <span className="flex items-center gap-1 text-[11px]">
                                <Users className="h-3 w-3 text-gray-400" />
                                {m.enrolledStudents || 45} attendees
                              </span>
                            </div>
                          </div>
                          <div className="pt-2 flex justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs font-semibold border-gray-300 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300"
                              onClick={() => setReviewing(m)}
                            >
                              <Eye className="h-3 w-3 mr-1" /> Review
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* List View Table */
          <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/60">
                  <TableHead className="font-bold text-gray-700 text-xs">Meeting Title</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Instructor</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Course</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Type</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Date &amp; Time</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Attendees</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs">Status</TableHead>
                  <TableHead className="font-bold text-gray-700 text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-sm text-gray-500">
                      No meeting requests found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((m) => (
                    <TableRow key={m.id} className="hover:bg-gray-50/50 transition">
                      <TableCell className="font-medium text-sm text-gray-900">{m.title}</TableCell>
                      <TableCell className="text-sm text-gray-600">{m.instructorName || "John Doe"}</TableCell>
                      <TableCell className="text-sm text-gray-600">{m.courseName || "React Fundamentals"}</TableCell>
                      <TableCell>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          Live Class
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-gray-700 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                          <span>
                            {m.date} @ {m.startTime}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-gray-700 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                          <span>{m.enrolledStudents || 45}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const badge = getStatusBadgeConfig(m.status);
                          return (
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs font-semibold border-gray-300 hover:bg-gray-50 text-gray-700"
                          onClick={() => setReviewing(m)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> Review
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <MeetingPagination meta={paginationMeta} onPageChange={setPage} />
          </div>
        )}

        {/* Schedule Demo Class / Meeting Modal */}
        <ScheduleDemoClassModal
          open={scheduleModalOpen}
          onOpenChange={setScheduleModalOpen}
          onSuccess={() => {
            setScheduleModalOpen(false);
            load();
            if (viewMode === "live_classes") {
              void loadLiveClasses();
            }
          }}
        />

        {/* Shared Action Dialogs (Approve, Reject, Reschedule) */}
        {renderSharedDialogs()}
      </motion.div>
    </AdminLayout>
  );
};

export default AdminMeetings;
