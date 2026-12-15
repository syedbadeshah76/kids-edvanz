import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { KidzTopBar } from "@/components/kidz/KidzTopBar";
import { streaksService } from "@/services/kidz/streaks.service";
import { apiClient } from "@/lib/kidz/kidz-api-client";
import { SidebarProvider } from "@/components/ui/sidebar";

vi.mock("@/contexts/kidz/KidzAuthContext", () => ({
  useKidzAuth: () => ({
    user: { id: "test-user-1", firstName: "Emma", displayName: "Emma" },
    profile: { firstName: "Emma" },
    isAuthenticated: true,
    logout: vi.fn(),
  }),
}));

vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({
    itemCount: 2,
    items: [],
    isInCart: vi.fn(),
    addToCart: vi.fn(),
    removeFromCart: vi.fn(),
  }),
}));

describe("KidzTopBar Streak Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("streaksService.getStudentStreak fetches from /student/streak and returns parsed DTO", async () => {
    const mockStreakPayload = {
      currentStreak: 5,
      longestStreak: 12,
      totalActiveDays: 14,
      nextMilestone: 7,
      progressPercentage: 71.4,
      activeToday: true,
      lastActivityDate: "2026-11-30",
    };

    const getSpy = vi.spyOn(apiClient, "get").mockResolvedValueOnce({
      data: mockStreakPayload,
    } as any);

    const result = await streaksService.getStudentStreak();

    expect(getSpy).toHaveBeenCalledWith("/student/streak");
    expect(result).not.toBeNull();
    expect(result?.currentStreak).toBe(5);
    expect(result?.longestStreak).toBe(12);
    expect(result?.totalActiveDays).toBe(14);
    expect(result?.nextMilestone).toBe(7);
  });

  it("renders the streak badge in KidzTopBar with current streak number", async () => {
    vi.spyOn(streaksService, "getStudentStreak").mockResolvedValueOnce({
      currentStreak: 17,
      longestStreak: 25,
      totalActiveDays: 30,
      nextMilestone: 20,
      progressPercentage: 85,
      activeToday: true,
      lastActivityDate: "2026-11-30",
    });

    render(
      <MemoryRouter>
        <SidebarProvider>
          <KidzTopBar />
        </SidebarProvider>
      </MemoryRouter>
    );

    // Verify streak pill with text 17 is rendered
    await waitFor(() => {
      const streakBtn = screen.getByRole("button", { name: /study streak: 17 days, longest streak: 25 days/i });
      expect(streakBtn).toBeDefined();
      expect(streakBtn.textContent).toContain("17");
    });
  });
});
