import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { liveCoursesService } from "@/services/liveCourses.service";
import { AdminLiveCourseApprovals } from "@/components/admin/AdminLiveCourseApprovals";

vi.mock("@/services/liveCourses.service", () => ({
  liveCoursesService: {
    getAdminLiveCourses: vi.fn(),
    getAdminDetail: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    publish: vi.fn(),
  },
}));

const mockCoursesData = {
  content: [
    {
      id: "8c279330-352a-4ad0-85e5-81dd175097d5",
      title: "Arfath Khan Aws Cloud Course",
      thumbnailUrl: null,
      instructorId: "a6c25e04-71b9-49ed-a900-899b2c6dff48",
      instructorName: "Vaishali Vuppu",
      categoryId: "c0dad7ca-9a41-4e4c-840f-2b9d82474433",
      categoryName: "Devops",
      status: "PUBLISHED",
      learningSector: "IT",
      accessType: "PAID",
      originalPrice: 199.99,
      discountedPrice: 149.99,
      createdAt: "2026-10-27T15:59:28.942436",
      submittedAt: "2026-10-27T16:02:40.506924",
    },
    {
      id: "93006b7f-3099-462e-a4ce-c7725bdb5fba",
      title: "Taha Aws Cloud Course",
      thumbnailUrl: null,
      instructorId: "a6c25e04-71b9-49ed-a900-899b2c6dff48",
      instructorName: "Vaishali Vuppu",
      categoryId: "c0dad7ca-9a41-4e4c-840f-2b9d82474433",
      categoryName: "Devops",
      status: "DRAFT",
      learningSector: "IT",
      accessType: null,
      originalPrice: null,
      discountedPrice: null,
      createdAt: "2026-10-27T15:50:47.916204",
      submittedAt: null,
    },
    {
      id: "test-pending-1",
      title: "Pending Approval Live Course",
      thumbnailUrl: null,
      instructorId: "inst-1",
      instructorName: "Test Instructor",
      categoryId: "cat-1",
      categoryName: "Testing",
      status: "SUBMITTED",
      learningSector: "IT",
      accessType: "PAID",
      originalPrice: 99.99,
      discountedPrice: 49.99,
      createdAt: "2026-10-28T10:00:00.000000",
      submittedAt: "2026-10-28T10:30:00.000000",
    },
  ],
  totalElements: 3,
  totalPages: 1,
  size: 50,
  number: 0,
};

describe("AdminLiveCourseApprovals integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches and displays live courses on load using getAdminLiveCourses", async () => {
    vi.mocked(liveCoursesService.getAdminLiveCourses).mockResolvedValueOnce(mockCoursesData);

    render(<AdminLiveCourseApprovals />);

    expect(liveCoursesService.getAdminLiveCourses).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 0,
        size: 50,
      })
    );

    await waitFor(() => {
      expect(screen.getByText("Arfath Khan Aws Cloud Course")).toBeInTheDocument();
      expect(screen.getByText("Taha Aws Cloud Course")).toBeInTheDocument();
      expect(screen.getByText("Pending Approval Live Course")).toBeInTheDocument();
    });

    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Pending Approval")).toBeInTheDocument();
  });

  it("renders Approve and Reject buttons for SUBMITTED courses and approves on click", async () => {
    vi.mocked(liveCoursesService.getAdminLiveCourses).mockResolvedValue(mockCoursesData);
    vi.mocked(liveCoursesService.approve).mockResolvedValueOnce({ success: true });
    vi.mocked(liveCoursesService.publish).mockResolvedValueOnce({ success: true });

    render(<AdminLiveCourseApprovals />);

    await waitFor(() => {
      expect(screen.getByText("Pending Approval Live Course")).toBeInTheDocument();
    });

    const approveBtn = screen.getByRole("button", { name: /approve/i });
    expect(approveBtn).toBeInTheDocument();

    fireEvent.click(approveBtn);

    expect(liveCoursesService.approve).toHaveBeenCalledWith("test-pending-1");
  });
});
