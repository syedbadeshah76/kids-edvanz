import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { KidzLearningPath } from "@/pages/kidz/KidzLearningPath";
import { coursesService } from "@/services/kidz/courses.service";

describe("KidzLearningPath Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockCoursesResponse = {
    summary: {
      enrolled: 2,
      inProgress: 2,
      completed: 0,
      hoursLearned: 1.5,
    },
    courses: {
      content: [
        {
          courseId: "a6c9ac64-927c-4a69-b582-3d250c5fad20",
          title: "English Rat story",
          thumbnailUrl: "https://example.com/rat.jpg",
          progressPercentage: 47,
          completedLessons: 0,
          totalLessons: 2,
          status: "IN_PROGRESS",
          reminder: null,
        },
        {
          courseId: "33c30ada-51f1-4796-8dad-5a487872ca7c",
          title: "kidz for testing course recorded",
          thumbnailUrl: "https://example.com/test.jpg",
          progressPercentage: 10,
          completedLessons: 0,
          totalLessons: 1,
          status: "IN_PROGRESS",
          reminder: null,
        },
      ],
      totalPages: 1,
      totalElements: 2,
      size: 50,
      number: 0,
    },
  };

  const mockStudentDetails = {
    courseId: "a6c9ac64-927c-4a69-b582-3d250c5fad20",
    title: "English Rat story",
    description: "description of rat",
    thumbnailUrl: "https://example.com/rat.jpg",
    totalModules: 2,
    completedModules: 0,
    totalLessons: 2,
    completedLessons: 0,
    completedQuizzes: 1,
    totalQuizzes: 3,
    progressPercentage: 47,
    status: "IN_PROGRESS",
    modules: [
      {
        moduleId: "c766e2d2-0f9f-4126-a03c-f4775a7d9e9f",
        title: "module 1",
        description: null,
        durationMinutes: 3,
        progressPercentage: 0,
        completed: false,
        optional: false,
        lessons: [], // Backend returns empty lessons in student endpoint!
        quiz: {
          quizId: "b1f0e1b1-177e-42f5-b137-cbd0e2661c8d",
          title: "quiz rat",
          durationMinutes: 20,
          questionCount: 10,
          passingPercentage: 20,
          attempted: true,
          passed: false,
          score: 0,
          remainingAttempts: 8,
          available: true,
        },
      },
    ],
  };

  const mockPublicCourse = {
    id: "a6c9ac64-927c-4a69-b582-3d250c5fad20",
    title: "English Rat story",
    modules: [
      {
        id: "c766e2d2-0f9f-4126-a03c-f4775a7d9e9f",
        title: "module 1",
        description: "Variables & basics",
        sortOrder: 1,
        durationMinutes: 3,
        lessons: [
          {
            id: "43a1f06e-9904-468c-8b83-d5f2f19fd495",
            title: "video",
            videoDurationSeconds: 132,
            sortOrder: 1,
          },
        ],
        quiz: null,
      },
      {
        id: "7471c873-1aa5-46b1-9702-fa41dd31b0b7",
        title: "modulea22",
        description: "Advanced practice",
        sortOrder: 2,
        durationMinutes: 3,
        lessons: [
          {
            id: "75e83b85-b78d-4750-9f01-571cf3b8fb00",
            title: "jjwsjk`j",
            videoDurationSeconds: 133,
            sortOrder: 1,
          },
        ],
        quiz: null,
      },
    ],
  };

  const mockProgress = {
    courseId: "a6c9ac64-927c-4a69-b582-3d250c5fad20",
    completedLessonIds: [],
    progressPercentage: 0,
  };

  it("merges public curriculum with student quiz details and renders all modules and lessons", async () => {
    vi.spyOn(coursesService, "getStudentCoursesData").mockResolvedValue(mockCoursesResponse as any);
    vi.spyOn(coursesService, "getStudentCourseDetails").mockResolvedValue(mockStudentDetails as any);
    vi.spyOn(coursesService, "getCourseById").mockResolvedValue(mockPublicCourse as any);
    vi.spyOn(coursesService, "getCourseProgress").mockResolvedValue(mockProgress as any);

    render(
      <MemoryRouter initialEntries={["/kidz/learning-path?courseId=a6c9ac64-927c-4a69-b582-3d250c5fad20"]}>
        <Routes>
          <Route path="/kidz/learning-path" element={<KidzLearningPath />} />
        </Routes>
      </MemoryRouter>,
    );

    // Verify BOTH Module 1 and Module 2 are rendered (not just 1!)
    await waitFor(() => {
      expect(screen.getByText("module 1")).toBeInTheDocument();
      expect(screen.getByText("modulea22")).toBeInTheDocument();
    });

    // Verify Module 1 lesson "video" is rendered (merged from public course despite student endpoint returning [])
    expect(screen.getByText("video")).toBeInTheDocument();

    // Verify Module Quiz "quiz rat" is rendered with quiz badge
    expect(screen.getByText("quiz rat")).toBeInTheDocument();
    expect(screen.getByText("10 Questions · Passing 20%")).toBeInTheDocument();
    expect(screen.getByText("Score: 0% · Retake")).toBeInTheDocument();

    // Verify Bottom Banner displays the course quiz
    expect(screen.getByText("Quizz Challenge: quiz rat")).toBeInTheDocument();
    expect(screen.getByText("Retake Quiz")).toBeInTheDocument();

    // Verify Module 1 count: 1 lesson + 1 quiz = 0 / 2
    expect(screen.getByText("0 / 2")).toBeInTheDocument();

    // Verify Module 2 count: 1 lesson + 0 quiz = 0 / 1
    expect(screen.getByText("0 / 1")).toBeInTheDocument();
  });

  it("allows toggling modules to expand and collapse", async () => {
    vi.spyOn(coursesService, "getStudentCoursesData").mockResolvedValue(mockCoursesResponse as any);
    vi.spyOn(coursesService, "getStudentCourseDetails").mockResolvedValue(mockStudentDetails as any);
    vi.spyOn(coursesService, "getCourseById").mockResolvedValue(mockPublicCourse as any);
    vi.spyOn(coursesService, "getCourseProgress").mockResolvedValue(mockProgress as any);

    render(
      <MemoryRouter initialEntries={["/kidz/learning-path?courseId=a6c9ac64-927c-4a69-b582-3d250c5fad20"]}>
        <Routes>
          <Route path="/kidz/learning-path" element={<KidzLearningPath />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("modulea22")).toBeInTheDocument();
    });

    // Module 2 is initially collapsed, so "jjwsjk`j" should not be visible
    expect(screen.queryByText("jjwsjk`j")).not.toBeInTheDocument();

    // Click Module 2 to expand it
    fireEvent.click(screen.getByText("modulea22"));

    // Now lesson "jjwsjk`j" should be visible
    await waitFor(() => {
      expect(screen.getByText("jjwsjk`j")).toBeInTheDocument();
    });
  });
});
