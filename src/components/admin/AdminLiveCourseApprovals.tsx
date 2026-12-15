import { useEffect, useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Check,
  X,
  Eye,
  Loader2,
  Video,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Radio,
  Clock,
  Users,
  Calendar,
  Layers,
} from "lucide-react";
import { liveCoursesService } from "@/services/liveCourses.service";
import { useToast } from "@/hooks/use-toast";

export interface AdminLiveCourseItem {
  id: string;
  title: string;
  thumbnailUrl?: string | null;
  instructorId?: string;
  instructorName?: string;
  instructorEmail?: string;
  categoryId?: string;
  categoryName?: string;
  subcategoryName?: string;
  status: string;
  learningSector?: string;
  accessType?: string;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  createdAt?: string;
  submittedAt?: string;
  startDate?: string;
  endDate?: string;
  maxSeats?: number;
  meetingPlatform?: string;
}

export function AdminLiveCourseApprovals() {
  const { toast } = useToast();

  const [courses, setCourses] = useState<AdminLiveCourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Pagination states
  const [page, setPage] = useState(0);
  const [pageSize] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sectorFilter, setSectorFilter] = useState<string>("ALL");

  // Rejection modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectingCourseId, setRejectingCourseId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Detail view modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedCourseDetail, setSelectedCourseDetail] = useState<any>(null);

  const fetchLiveCourses = useCallback(async () => {
    try {
      setLoading(true);
      const res = await liveCoursesService.getAdminLiveCourses({
        status: statusFilter === "ALL" ? undefined : statusFilter,
        learningSector: sectorFilter === "ALL" ? undefined : sectorFilter,
        search: searchQuery.trim() || undefined,
        page,
        size: pageSize,
      });

      const items = Array.isArray(res)
        ? res
        : Array.isArray(res?.content)
        ? res.content
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.items)
        ? res.items
        : [];

      setCourses(
        items.map((item: any) => ({
          id: String(item.id || item.liveCourseId || ""),
          title: item.title || item.liveCourse?.title || "Untitled Live Course",
          thumbnailUrl: item.thumbnailUrl || item.liveCourse?.thumbnailUrl || null,
          instructorId: item.instructorId || item.instructor?.id || "",
          instructorName:
            item.instructorName ||
            item.instructor?.name ||
            `${item.instructor?.firstName || ""} ${item.instructor?.lastName || ""}`.trim() ||
            "Instructor",
          instructorEmail: item.instructorEmail || item.instructor?.email || "",
          categoryId: item.categoryId || item.category?.id || "",
          categoryName: item.categoryName || item.category?.name || item.category || "General",
          subcategoryName: item.subcategoryName || item.subcategory?.name || "",
          status: String(item.status || item.liveCourse?.status || "DRAFT").toUpperCase(),
          learningSector: String(item.learningSector || item.liveCourse?.learningSector || "IT").toUpperCase(),
          accessType: item.accessType || item.pricing?.accessType || "PAID",
          originalPrice: item.originalPrice != null ? Number(item.originalPrice) : null,
          discountedPrice: item.discountedPrice != null ? Number(item.discountedPrice) : null,
          createdAt: item.createdAt || item.liveCourse?.createdAt,
          submittedAt: item.submittedAt || item.liveCourse?.submittedAt,
          startDate: item.startDate || item.schedule?.startDate,
          endDate: item.endDate || item.schedule?.endDate,
          maxSeats: item.maxSeats || item.schedule?.maxSeats,
          meetingPlatform: item.meetingPlatform || item.schedule?.meetingPlatform || "ZOOM",
        }))
      );

      setTotalElements(Number(res?.totalElements ?? items.length));
      setTotalPages(Number(res?.totalPages ?? (items.length > 0 ? 1 : 0)));
    } catch (err: any) {
      console.error("Failed to load admin live courses:", err);
      toast({
        title: "Could not load live courses",
        description: err?.message || "Please check backend connection.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, sectorFilter, searchQuery, toast]);

  useEffect(() => {
    void fetchLiveCourses();
  }, [fetchLiveCourses]);

  const handleApprove = async (id: string) => {
    setActionBusyId(id);
    try {
      await liveCoursesService.approve(id);
      try {
        await liveCoursesService.publish(id);
      } catch {
        /* publish endpoint optional if approve already publishes */
      }
      toast({
        title: "Live Course Approved",
        description: "The live course has been approved and published successfully.",
      });
      // Refresh list to show updated status
      void fetchLiveCourses();
      if (detailModalOpen && (selectedCourseDetail?.id === id || selectedCourseDetail?.liveCourse?.id === id)) {
        setDetailModalOpen(false);
      }
    } catch (err: any) {
      toast({
        title: "Approval failed",
        description: err?.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const openRejectModal = (id: string) => {
    setRejectingCourseId(id);
    setRejectionReason("");
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!rejectingCourseId) return;
    if (!rejectionReason.trim()) {
      toast({
        title: "Rejection reason required",
        description: "Please explain why the course was rejected.",
        variant: "destructive",
      });
      return;
    }

    setActionBusyId(rejectingCourseId);
    try {
      await liveCoursesService.reject(rejectingCourseId, rejectionReason.trim());
      toast({
        title: "Live Course Rejected",
        description: "The instructor has been notified with your feedback.",
      });
      setRejectModalOpen(false);
      void fetchLiveCourses();
      if (detailModalOpen && (selectedCourseDetail?.id === rejectingCourseId || selectedCourseDetail?.liveCourse?.id === rejectingCourseId)) {
        setDetailModalOpen(false);
      }
    } catch (err: any) {
      toast({
        title: "Rejection failed",
        description: err?.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleViewDetails = async (id: string) => {
    try {
      setDetailLoading(true);
      setDetailModalOpen(true);
      const detail = await liveCoursesService.getAdminDetail(id);
      const data = detail?.liveCourse ? detail : detail?.data ?? detail;
      setSelectedCourseDetail(data);
    } catch (err: any) {
      toast({
        title: "Could not load course details",
        description: err?.message || "Failed to load live course info.",
        variant: "destructive",
      });
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  // Status Badge Component
  const renderStatusBadge = (status: string) => {
    const norm = (status || "").toUpperCase();
    switch (norm) {
      case "PUBLISHED":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 border-emerald-300">
            Published
          </Badge>
        );
      case "SUBMITTED":
        return (
          <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 border-amber-300 animate-pulse">
            Pending Approval
          </Badge>
        );
      case "DRAFT":
        return (
          <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300">
            Draft
          </Badge>
        );
      case "REJECTED":
        return (
          <Badge className="bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 border-rose-300">
            Rejected
          </Badge>
        );
      case "DELETED":
        return (
          <Badge variant="secondary" className="bg-gray-100 text-gray-500 line-through">
            Deleted
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Filtered courses for fast client-side query matching
  const filteredCourses = useMemo(() => {
    if (!searchQuery.trim()) return courses;
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) =>
      c.title.toLowerCase().includes(q) ||
      c.instructorName?.toLowerCase().includes(q) ||
      c.categoryName?.toLowerCase().includes(q)
    );
  }, [courses, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Header and Quick Stats */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Radio className="h-5 w-5 text-red-500" />
            Live Courses
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage, review, and approve live instructor cohort courses across the platform.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-semibold px-3 py-1 bg-primary/5">
            {totalElements} Live Courses
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchLiveCourses()}
            disabled={loading}
            className="gap-1.5 h-8 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-xl border bg-muted/30 p-3 sm:p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
          {/* Search Box */}
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">Search Live Courses</label>
            <div className="relative mt-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(0);
                }}
                placeholder="Search by title, instructor, or category..."
                className="pl-9 bg-white"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="mt-1 bg-white">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {/* <SelectItem value="SUBMITTED">Pending Approval (SUBMITTED)</SelectItem> */}
                <SelectItem value="PUBLISHED">Published</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sector Filter */}
          {/* <div>
            <label className="text-xs font-medium text-muted-foreground">Sector</label>
            <Select
              value={sectorFilter}
              onValueChange={(val) => {
                setSectorFilter(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="mt-1 bg-white">
                <SelectValue placeholder="All Sectors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Sectors</SelectItem>
                <SelectItem value="IT">IT Professional</SelectItem>
                <SelectItem value="KIDS">Kids Portal</SelectItem>
              </SelectContent>
            </Select>
          </div> */}
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
          <p className="mt-3 text-sm font-medium">Loading live courses...</p>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
          <Video className="mx-auto mb-2 h-9 w-9 opacity-40 text-muted-foreground" />
          <p className="text-base font-semibold text-foreground">No Live Courses Found</p>
          <p className="text-xs mt-1">
            {statusFilter !== "ALL"
              ? `There are no live courses currently marked as "${statusFilter}". Try choosing "All Statuses".`
              : "No live courses match the selected filters."}
          </p>
          {statusFilter !== "ALL" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStatusFilter("ALL");
                setPage(0);
              }}
              className="mt-4"
            >
              Show All Live Courses
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 text-xs">
                <TableHead>Course</TableHead>
                <TableHead>Instructor</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Sector</TableHead>
                <TableHead>Pricing</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCourses.map((course) => {
                const isSubmitted = course.status === "SUBMITTED";
                const isDraft = course.status === "DRAFT";
                const priceFormatted =
                  course.discountedPrice != null
                    ? `₹${course.discountedPrice}`
                    : course.originalPrice != null
                    ? `₹${course.originalPrice}`
                    : "Free";

                return (
                  <TableRow key={course.id} className="hover:bg-muted/30">
                    {/* Course Title & Thumbnail */}
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md bg-muted border border-border/60">
                          {course.thumbnailUrl ? (
                            <img
                              src={course.thumbnailUrl}
                              alt={course.title}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-primary/10 text-primary">
                              <Video className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 max-w-xs">
                          <p className="truncate text-sm font-semibold text-foreground" title={course.title}>
                            {course.title}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-muted-foreground font-mono">
                              ID: {course.id.slice(0, 8)}...
                            </span>
                            {course.meetingPlatform && (
                              <Badge variant="outline" className="text-[9px] uppercase px-1 py-0 h-4">
                                {course.meetingPlatform}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {/* Instructor */}
                    <TableCell className="text-sm">
                      <p className="font-medium text-foreground">{course.instructorName}</p>
                      {course.instructorEmail && (
                        <p className="text-xs text-muted-foreground truncate max-w-[150px]">
                          {course.instructorEmail}
                        </p>
                      )}
                    </TableCell>

                    {/* Category */}
                    <TableCell className="text-sm">
                      <span className="rounded bg-muted px-2 py-0.5 text-xs text-foreground font-medium">
                        {course.categoryName}
                      </span>
                    </TableCell>

                    {/* Learning Sector */}
                    <TableCell className="text-sm">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold ${
                          course.learningSector === "KIDS"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}
                      >
                        {course.learningSector || "IT"}
                      </Badge>
                    </TableCell>

                    {/* Pricing */}
                    <TableCell className="text-sm">
                      {course.accessType === "FREE" ? (
                        <Badge variant="secondary">Free</Badge>
                      ) : (
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground">{priceFormatted}</span>
                          {course.originalPrice != null &&
                            course.discountedPrice != null &&
                            course.originalPrice > course.discountedPrice && (
                              <span className="text-[10px] text-muted-foreground line-through">
                                ₹{course.originalPrice}
                              </span>
                            )}
                        </div>
                      )}
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-sm">{renderStatusBadge(course.status)}</TableCell>

                    {/* Date */}
                    <TableCell className="text-xs text-muted-foreground">
                      {course.submittedAt
                        ? new Date(course.submittedAt).toLocaleDateString()
                        : course.createdAt
                        ? new Date(course.createdAt).toLocaleDateString()
                        : "—"}
                    </TableCell>

                    {/* Action Buttons */}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleViewDetails(course.id)}
                          title="View Course Details"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>

                        {isSubmitted && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleApprove(course.id)}
                              disabled={actionBusyId === course.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 gap-1 text-xs font-semibold px-2.5"
                            >
                              {actionBusyId === course.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              Approve
                            </Button>

                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => openRejectModal(course.id)}
                              disabled={actionBusyId === course.id}
                              className="h-8 gap-1 text-xs font-semibold px-2.5"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </>
                        )}

                        {isDraft && (
                          <Button
                            size="sm"
                            variant="outline"
                            // onClick={() => handleApprove(course.id)}
                            disabled={actionBusyId === course.id}
                            title="Force approve and publish draft"
                            className="h-8 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50 px-2"
                          >
                            <Check className="h-3.5 w-3.5 mr-1" />
                            Publish
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Pagination Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20 text-xs text-muted-foreground">
            <div>
              Showing {filteredCourses.length} of {totalElements} live courses (Page {page + 1} of{" "}
              {Math.max(1, totalPages)})
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || loading}
                className="h-8 px-2.5 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => (p + 1 < totalPages ? p + 1 : p))}
                disabled={page + 1 >= totalPages || loading}
                className="h-8 px-2.5 text-xs"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Live Course</DialogTitle>
            <DialogDescription>
              Please provide feedback explaining why this live course is being rejected. The instructor will receive this notification.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Please update the course syllabus and confirm the schedule session timings before resubmitting."
              rows={4}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmReject}
              disabled={!rejectionReason.trim() || actionBusyId !== null}
            >
              {actionBusyId ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Course Detail View Modal */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-6">
              <span>Live Course Details</span>
              {selectedCourseDetail && (
                renderStatusBadge(selectedCourseDetail.liveCourse?.status || selectedCourseDetail.status)
              )}
            </DialogTitle>
          </DialogHeader>

          {detailLoading ? (
            <div className="py-14 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
              <p className="mt-3 text-sm text-muted-foreground font-medium">Loading live course details...</p>
            </div>
          ) : selectedCourseDetail ? (
            (() => {
              const lc = selectedCourseDetail.liveCourse || selectedCourseDetail;
              const schedule = lc.schedule || selectedCourseDetail.schedule;
              const isSubmitted = (lc.status || "").toUpperCase() === "SUBMITTED";

              return (
                <div className="space-y-4 py-2">
                  {/* Basic Info Header */}
                  <div className="rounded-xl bg-muted/40 p-4 border space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-base font-bold text-foreground">{lc.title}</h3>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">Slug: {lc.slug}</p>
                      </div>
                      <Badge variant="outline" className="font-semibold text-xs">
                        Sector: {lc.learningSector || "IT"}
                      </Badge>
                    </div>
                    {lc.description && (
                      <p className="text-xs text-slate-600 mt-2 leading-relaxed bg-white/70 p-3 rounded-lg border">
                        {lc.description}
                      </p>
                    )}
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border p-3 bg-white">
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Instructor</p>
                      <p className="font-bold text-foreground text-sm mt-0.5">
                        {selectedCourseDetail.instructor?.name || lc.instructorName || "Instructor"}
                      </p>
                      <p className="text-muted-foreground mt-0.5">
                        {selectedCourseDetail.instructor?.email || lc.instructorEmail || lc.instructorId}
                      </p>
                    </div>

                    <div className="rounded-lg border p-3 bg-white">
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Category & Level</p>
                      <p className="font-bold text-foreground text-sm mt-0.5">
                        {lc.categoryName || selectedCourseDetail.category?.name || "General"}
                      </p>
                      <p className="text-muted-foreground mt-0.5">
                        Level: <span className="font-semibold">{lc.level || "INTERMEDIATE"}</span> | Lang:{" "}
                        <span className="font-semibold">{lc.language || "English"}</span>
                      </p>
                    </div>

                    <div className="rounded-lg border p-3 bg-white">
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Pricing</p>
                      <p className="font-bold text-emerald-600 text-sm mt-0.5">
                        {lc.accessType === "FREE"
                          ? "FREE"
                          : `₹${lc.discountedPrice ?? lc.originalPrice ?? 0}`}
                      </p>
                      {lc.originalPrice && lc.discountedPrice && lc.originalPrice > lc.discountedPrice && (
                        <p className="text-muted-foreground line-through text-[11px]">
                          Original: ₹{lc.originalPrice}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border p-3 bg-white">
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wide">Approval Info</p>
                      <p className="font-semibold text-foreground mt-0.5">
                        Status: <span className="font-bold">{lc.status}</span>
                      </p>
                      <p className="text-muted-foreground text-[10px]">
                        Created: {lc.createdAt ? new Date(lc.createdAt).toLocaleDateString() : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Schedule Details if present */}
                  {schedule && (
                    <div className="rounded-xl border p-4 space-y-2.5 bg-muted/20">
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-primary" />
                        Live Schedule & Cohort Configuration
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">Platform</span>
                          <span className="font-bold text-foreground">{schedule.meetingPlatform || "ZOOM"}</span>
                        </div>
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">Timezone</span>
                          <span className="font-bold text-foreground">{schedule.timezone || "UTC"}</span>
                        </div>
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">Max Seats</span>
                          <span className="font-bold text-foreground">{schedule.maxSeats || 50} students</span>
                        </div>
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">Start Date</span>
                          <span className="font-bold text-foreground">{schedule.startDate || "—"}</span>
                        </div>
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">End Date</span>
                          <span className="font-bold text-foreground">{schedule.endDate || "—"}</span>
                        </div>
                        <div className="rounded-md bg-white p-2 border">
                          <span className="text-muted-foreground block text-[10px]">Session Days</span>
                          <span className="font-bold text-foreground">{schedule.sessionDays || "—"}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Rejection notice if previously rejected */}
                  {lc.rejectionReason && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <span className="font-bold">Rejection Reason: </span>
                      {lc.rejectionReason}
                    </div>
                  )}

                  {/* Action Buttons in Modal */}
                  <DialogFooter className="mt-4 gap-2">
                    <Button variant="outline" onClick={() => setDetailModalOpen(false)}>
                      Close
                    </Button>
                    {isSubmitted ? (
                      <>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setDetailModalOpen(false);
                            openRejectModal(lc.id);
                          }}
                        >
                          <X className="mr-1.5 h-4 w-4" /> Reject
                        </Button>
                        <Button
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => handleApprove(lc.id)}
                        >
                          <Check className="mr-1.5 h-4 w-4" /> Approve & Publish
                        </Button>
                      </>
                    ) : lc.status === "DRAFT" ? (
                      <Button
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => handleApprove(lc.id)}
                      >
                        <Check className="mr-1.5 h-4 w-4" /> Publish Live Course
                      </Button>
                    ) : null}
                  </DialogFooter>
                </div>
              );
            })()
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No detail available.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AdminLiveCourseApprovals;
