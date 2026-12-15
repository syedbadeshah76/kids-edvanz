// src/services/liveClassService.ts
import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types/api.types";
import type {
  CreateLiveClassReq,
  LiveClassItem,
  InstructorDashboardLiveClassesResponse,
  AdminLiveClassesDashboardResponse,
  StartLiveClassResponse,
} from "@/types/liveClass";

export interface AdminActiveLiveClassItem {
  id: string;
  title: string;
  instructorName: string;
  courseTitle: string;
  learningSector: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  joinUrl?: string;
  startUrl?: string;
}

export interface JoinLiveClassResponse {
  id?: string;
  joinUrl?: string;
  startUrl?: string;
  meetingUrl?: string;
  url?: string;
  meetingId?: string;
  meetingPassword?: string;
  status?: string;
  code?: string;
  message?: string;
}

/** Helper to extract data unwrapped from ApiResponse or raw response */
const unwrap = <T>(res: any): T => {
  if (res && typeof res === "object" && "data" in res && res.data !== undefined) {
    return res.data as T;
  }
  return res as T;
};

export const liveClassService = {
  /**
   * Instructor: Create Live Class
   * POST /api/live-classes
   */
  async createLiveClass(data: CreateLiveClassReq): Promise<LiveClassItem> {
    const res = await apiClient.post<any>("/live-classes", data);
    return unwrap<LiveClassItem>(res);
  },

  /**
   * Instructor: Get Dashboard Live Classes Stats & List
   * GET /api/live-classes/instructor-dashboard
   */
  async getInstructorDashboard(): Promise<InstructorDashboardLiveClassesResponse> {
    try {
      const res = await apiClient.get<any>("/live-classes/instructor-dashboard");
      return unwrap<InstructorDashboardLiveClassesResponse>(res);
    } catch (err) {
      // Fallback response shape if API error occurs
      return {
        totalClasses: 0,
        liveNow: 0,
        upcoming: 0,
        completed: 0,
        liveClasses: [],
      };
    }
  },

  /**
   * Admin: Get Live Classes Dashboard
   * GET /api/live-classes/admin-dashboard or GET /api/live-classes/pending
   */
  async getAdminDashboard(): Promise<AdminLiveClassesDashboardResponse> {
    try {
      const res = await apiClient.get<any>("/live-classes/admin-dashboard");
      const raw = unwrap<any>(res);
      const list: LiveClassItem[] = Array.isArray(raw?.liveClasses)
        ? raw.liveClasses
        : Array.isArray(raw?.liveClasses?.content)
        ? raw.liveClasses.content
        : Array.isArray(raw?.content)
        ? raw.content
        : [];
      return {
        totalRequests:
          typeof raw?.totalRequests === "number" ? raw.totalRequests : list.length,
        pendingApproval:
          typeof raw?.pendingApproval === "number" ? raw.pendingApproval : 0,
        approved: typeof raw?.approved === "number" ? raw.approved : 0,
        rejected: typeof raw?.rejected === "number" ? raw.rejected : 0,
        liveClasses: list,
      };
    } catch {
      try {
        const pendingRes = await apiClient.get<any>("/live-classes/pending");
        const list = unwrap<LiveClassItem[]>(pendingRes);
        return {
          totalRequests: list?.length || 0,
          pendingApproval: list?.length || 0,
          approved: 0,
          rejected: 0,
          liveClasses: Array.isArray(list) ? list : [],
        };
      } catch {
        return {
          totalRequests: 0,
          pendingApproval: 0,
          approved: 0,
          rejected: 0,
          liveClasses: [],
        };
      }
    }
  },

  /**
   * Admin: Get Review Detail for a specific Live Class
   * GET /api/live-classes/{id}/review
   */
  async getReviewDetails(id: string): Promise<LiveClassItem> {
    const res = await apiClient.get<any>(`/live-classes/${id}/review`);
    return unwrap<LiveClassItem>(res);
  },

  /**
   * Admin: Approve Live Class
   * POST /api/live-classes/{id}/approve
   */
  async approveLiveClass(id: string): Promise<LiveClassItem> {
    const res = await apiClient.post<any>(`/live-classes/${id}/approve`, {});
    return unwrap<LiveClassItem>(res);
  },

  /**
   * Admin: Reschedule & Approve Live Class (Date & Time change ONLY)
   * POST /api/live-classes/{id}/reschedule-approve
   */
  async rescheduleApproveLiveClass(id: string, scheduledAt: string): Promise<LiveClassItem> {
    const res = await apiClient.post<any>(`/live-classes/${id}/reschedule-approve`, {
      scheduledAt,
    });
    return unwrap<LiveClassItem>(res);
  },

  /**
   * Admin: Reject Live Class
   * POST /api/live-classes/{id}/reject
   */
  async rejectLiveClass(id: string, reason?: string): Promise<LiveClassItem> {
    const res = await apiClient.post<any>(`/live-classes/${id}/reject`, { reason });
    return unwrap<LiveClassItem>(res);
  },

  /**
   * Instructor: Start Live Class (Available 15 min before scheduled start time)
   * POST /api/live-classes/{id}/start
   */
  async startLiveClass(id: string): Promise<StartLiveClassResponse> {
    const res = await apiClient.post<any>(`/live-classes/${id}/start`, {});
    return unwrap<StartLiveClassResponse>(res);
  },

  /**
   * Admin: Get Active & Scheduled Live Classes
   * GET /api/live-classes/admin/active-scheduled
   */
  async getAdminActiveScheduledLiveClasses(): Promise<AdminActiveLiveClassItem[]> {
    const res = await apiClient.get<any>("/live-classes/admin/active-scheduled");
    const unwrapped = unwrap<any>(res);
    if (Array.isArray(unwrapped)) {
      return unwrapped;
    }
    if (unwrapped && Array.isArray(unwrapped.liveClasses)) {
      return unwrapped.liveClasses;
    }
    if (unwrapped && Array.isArray(unwrapped.liveClasses?.content)) {
      return unwrapped.liveClasses.content;
    }
    if (unwrapped && Array.isArray(unwrapped.content)) {
      return unwrapped.content;
    }
    if (unwrapped && Array.isArray(unwrapped.items)) {
      return unwrapped.items;
    }
    return [];
  },

  /**
   * Join a Live Class
   * GET /api/live-classes/{liveClassId}/join (with POST fallback on 405)
   */
  async joinLiveClass(liveClassId: string): Promise<JoinLiveClassResponse | string> {
    try {
      const res = await apiClient.get<any>(`/live-classes/${liveClassId}/join`);
      return unwrap<JoinLiveClassResponse | string>(res);
    } catch (err: any) {
      const status = err?.response?.status;
      const errMsg = String(err?.response?.data?.message || err?.message || "");
      if (status === 405 || /method.*not.*supported/i.test(errMsg)) {
        const res = await apiClient.post<any>(`/live-classes/${liveClassId}/join`, {});
        return unwrap<JoinLiveClassResponse | string>(res);
      }
      throw err;
    }
  },

  /**
   * Student: Get Enrolled Live Courses
   * GET /api/student/my-courses?productType=LIVE_COURSE&page=0&size=10
   */
  async getStudentLiveCourses(page = 0, size = 10): Promise<any> {
    const res = await apiClient.get<any>("/student/my-courses", {
      params: { productType: "LIVE_COURSE", page, size },
    });
    return unwrap<any>(res);
  },

  /**
   * Student: Get Approved Live Classes for student's enrolled live courses
   * GET /api/student/live-classes
   */
  async getStudentLiveClasses(): Promise<any> {
    try {
      const res = await apiClient.get<any>("/student/live-classes");
      return unwrap<any>(res);
    } catch {
      return [];
    }
  },
};
