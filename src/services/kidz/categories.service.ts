import { apiClient, unwrapArray, unwrapData } from "@/lib/kidz/kidz-api-client";
import type { KidzCategoryDTO, KidzCategorySummaryDTO } from "@/types/kidz/api.types";

export const categoriesService = {
  /**
   * Fetch active categories for the Kidz learning sector (GET /categories?learningSector=KIDS)
   */
  async getCategories(): Promise<KidzCategoryDTO[]> {
    try {
      const response = await apiClient.get<KidzCategoryDTO[]>("/categories?learningSector=KIDS");
      const list = unwrapArray<KidzCategoryDTO>(response);
      if (Array.isArray(list) && list.length > 0) {
        return list.filter(
          (cat) => !cat.learningSector || cat.learningSector.toUpperCase() === "KIDS",
        );
      }
    } catch (err) {
      console.warn("Failed to fetch Kidz categories from /categories:", err);
    }

    try {
      const pubRes = await apiClient.get<any>("/public/categories?learningSector=KIDS&page=0&size=50");
      const pubList = unwrapArray<KidzCategoryDTO>(pubRes);
      return pubList;
    } catch {
      return [];
    }
  },

  /**
   * Fetch subcategories for a given category ID in the Kidz sector
   */
  async getSubcategories(categoryId: string): Promise<KidzCategoryDTO[]> {
    try {
      const response = await apiClient.get<KidzCategoryDTO[]>(
        `/categories/${categoryId}/subcategories?learningSector=KIDS`,
      );
      const list = unwrapArray<KidzCategoryDTO>(response);
      return list.filter(
        (cat) => !cat.learningSector || cat.learningSector.toUpperCase() === "KIDS",
      );
    } catch (err) {
      console.warn("Failed to fetch Kidz subcategories:", err);
      return [];
    }
  },

  /**
   * GET /admin/categories?page=0&size=20&learningSector=KIDS
   * Fetch admin categories for the Kidz sector
   */
  async getAdminCategories(params?: {
    page?: number;
    size?: number;
    search?: string;
  }): Promise<{
    categories: KidzCategoryDTO[];
    totalElements: number;
    totalPages: number;
    page: number;
    size: number;
  }> {
    const page = params?.page ?? 0;
    const size = params?.size ?? 20;
    const query = new URLSearchParams({
      page: String(page),
      size: String(size),
      learningSector: "KIDS",
    });
    if (params?.search?.trim()) query.append("search", params.search.trim());

    try {
      const response = await apiClient.get<any>(`/admin/categories?${query.toString()}`);
      const data = unwrapData(response) || response.data || response;
      const rawList: any[] = Array.isArray(data?.content)
        ? data.content
        : Array.isArray(data)
        ? data
        : [];

      const categories: KidzCategoryDTO[] = rawList.map((item) => ({
        id: String(item.id ?? item._id ?? ""),
        name: String(item.name ?? "").trim(),
        slug: String(item.slug ?? "").trim(),
        description: item.description ?? "",
        color: item.color ?? "#2563EB",
        iconUrl: item.iconUrl ?? undefined,
        isActive: Boolean(item.isActive ?? item.is_active ?? true),
        courseCount: Number(item.courseCount ?? item.totalCourses ?? 0),
        studentCount: Number(item.studentCount ?? item.totalStudents ?? 0),
        totalCourses: Number(item.totalCourses ?? item.courseCount ?? 0),
        totalStudents: Number(item.totalStudents ?? item.studentCount ?? 0),
        parentId: item.parentId ? String(item.parentId) : null,
        learningSector: "KIDS",
      }));

      return {
        categories,
        totalElements: Number(data?.totalElements ?? categories.length),
        totalPages: Number(data?.totalPages ?? 1),
        page: Number(data?.number ?? page),
        size: Number(data?.size ?? size),
      };
    } catch (err) {
      console.warn("Failed to fetch admin categories for kidz:", err);
      return {
        categories: [],
        totalElements: 0,
        totalPages: 0,
        page,
        size,
      };
    }
  },

  /**
   * GET /admin/categories/summary?learningSector=KIDS
   * Fetch category summary stats for Kidz
   */
  async getAdminCategoriesSummary(): Promise<KidzCategorySummaryDTO> {
    try {
      const response = await apiClient.get<any>("/admin/categories/summary?learningSector=KIDS");
      const data = unwrapData(response) || response.data || response;
      return {
        totalCategories: Number(data?.totalCategories ?? 0),
        activeCategories: Number(data?.activeCategories ?? 0),
        totalCourses: Number(data?.totalCourses ?? 0),
        totalStudents: Number(data?.totalStudents ?? 0),
      };
    } catch (err) {
      console.warn("Failed to fetch admin categories summary for kidz:", err);
      return {
        totalCategories: 0,
        activeCategories: 0,
        totalCourses: 0,
        totalStudents: 0,
      };
    }
  },

  /**
   * GET /admin/categories/{id}
   */
  async getAdminCategoryById(id: string): Promise<KidzCategoryDTO | null> {
    try {
      const response = await apiClient.get<any>(`/admin/categories/${encodeURIComponent(id)}`);
      const item = unwrapData(response) || response.data || response;
      if (!item) return null;
      return {
        id: String(item.id ?? id),
        name: String(item.name ?? "").trim(),
        slug: String(item.slug ?? "").trim(),
        description: item.description ?? "",
        color: item.color ?? "#2563EB",
        iconUrl: item.iconUrl ?? undefined,
        isActive: Boolean(item.isActive ?? item.is_active ?? true),
        courseCount: Number(item.courseCount ?? item.totalCourses ?? 0),
        studentCount: Number(item.studentCount ?? item.totalStudents ?? 0),
        parentId: item.parentId ? String(item.parentId) : null,
        learningSector: "KIDS",
      };
    } catch (err) {
      console.warn("Failed to fetch kidz admin category by id:", err);
      return null;
    }
  },

  /**
   * POST /categories
   */
  async createAdminCategory(payload: Partial<KidzCategoryDTO>): Promise<KidzCategoryDTO | null> {
    try {
      const response = await apiClient.post<any>("/categories", {
        ...payload,
        learningSector: "KIDS",
      });
      const data = unwrapData(response) || response.data || response;
      return data as KidzCategoryDTO;
    } catch (err) {
      console.warn("Failed to create kidz admin category:", err);
      throw err;
    }
  },

  /**
   * PUT /categories/{id}
   */
  async updateAdminCategory(id: string, payload: Partial<KidzCategoryDTO>): Promise<KidzCategoryDTO | null> {
    try {
      const response = await apiClient.put<any>(`/categories/${encodeURIComponent(id)}`, payload);
      const data = unwrapData(response) || response.data || response;
      return data as KidzCategoryDTO;
    } catch (err) {
      console.warn("Failed to update kidz admin category:", err);
      throw err;
    }
  },

  /**
   * DELETE /categories/{id}
   */
  async deleteAdminCategory(id: string): Promise<boolean> {
    try {
      await apiClient.delete(`/categories/${encodeURIComponent(id)}`);
      return true;
    } catch (err) {
      console.warn("Failed to delete kidz admin category:", err);
      throw err;
    }
  },
};

export default categoriesService;
