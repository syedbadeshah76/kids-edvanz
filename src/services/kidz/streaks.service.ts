import { apiClient, unwrapData } from "@/lib/kidz/kidz-api-client";
import type { StreakDTO } from "@/types/kidz/api.types";

export const streaksService = {
  /**
   * Fetch real student streak metrics from GET /api/student/streak
   */
  async getStudentStreak(): Promise<StreakDTO | null> {
    try {
      const response = await apiClient.get<StreakDTO>("/student/streak");
      const data = unwrapData<StreakDTO>(response) || (response as any)?.data || response;
      if (data && typeof data.currentStreak === "number") {
        return {
          currentStreak: Number(data.currentStreak ?? 0),
          longestStreak: Number(data.longestStreak ?? data.currentStreak ?? 0),
          totalActiveDays: data.totalActiveDays != null ? Number(data.totalActiveDays) : undefined,
          nextMilestone: data.nextMilestone != null ? Number(data.nextMilestone) : undefined,
          progressPercentage: data.progressPercentage != null ? Number(data.progressPercentage) : undefined,
          activeToday: Boolean(data.activeToday),
          lastActivityDate: data.lastActivityDate || data.lastActiveDate,
          lastActiveDate: data.lastActiveDate || data.lastActivityDate,
          streakFreezeRemaining: data.streakFreezeRemaining != null ? Number(data.streakFreezeRemaining) : undefined,
        };
      }
      return null;
    } catch (err) {
      console.warn("Could not fetch student streak from /student/streak:", err);
      return null;
    }
  },
};

