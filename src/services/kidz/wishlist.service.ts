// src/services/kidz/wishlist.service.ts
import { apiClient, unwrapArray, unwrapData } from "@/lib/kidz/kidz-api-client";
import type {
  WishlistItemDTO,
  WishlistPage,
  WishlistToggleResponse,
} from "@/services/wishlist.service";

const toNum = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? (n as number) : fallback;
};

const toKidzItems = (data: any): WishlistItemDTO[] => {
  let rawList: any[] = [];
  if (Array.isArray(data)) rawList = data;
  else if (Array.isArray(data?.content)) rawList = data.content;
  else if (Array.isArray(data?.items)) rawList = data.items;
  else if (Array.isArray(data?.wishlist)) rawList = data.wishlist;
  else if (Array.isArray(data?.data)) rawList = data.data;

  return rawList.map((item: any) => {
    const courseObj = item.course && typeof item.course === "object" ? item.course : {};
    const productId = String(
      item.productId || item.product_id || courseObj.productId || courseObj.product_id || item.id || ""
    );
    const courseId = String(
      item.referenceId || item.courseId || courseObj.id || courseObj.courseId || productId || item.id || ""
    );
    const resolvedProductId = productId || courseId;

    const origPrice = toNum(
      item.originalPrice ?? item.basePrice ?? courseObj.originalPrice ?? courseObj.basePrice ?? courseObj.price ?? item.price,
      0
    );
    const discPrice = toNum(
      item.discountedPrice ?? item.effectivePrice ?? courseObj.discountedPrice ?? courseObj.effectivePrice ?? item.price,
      origPrice
    );

    return {
      ...courseObj,
      ...item,
      id: String(item.id || item.wishlistId || resolvedProductId || courseId),
      productId: resolvedProductId,
      courseId: courseId || resolvedProductId,
      referenceId: courseId,
      productTitle: item.productTitle || item.title || courseObj.title,
      productType: item.productType || courseObj.productType || "COURSE",
      title: item.productTitle || item.title || item.courseTitle || courseObj.title || "Course",
      thumbnailUrl: item.thumbnailUrl || item.thumbnail || courseObj.thumbnailUrl || courseObj.thumbnail || "",
      price: origPrice > 0 ? origPrice : discPrice,
      originalPrice: origPrice,
      discountedPrice: discPrice,
      instructor:
        item.instructorName || item.instructor || courseObj.instructorName || courseObj.instructor?.name || "Instructor",
      level: item.level || courseObj.level || "Beginner",
      category: item.categoryName || item.category || courseObj.category || "General",
      categoryId: item.categoryId || courseObj.categoryId,
      categoryName: item.categoryName || item.category,
      ageGroup: item.ageGroup || courseObj.ageGroup || "Ages 6 - 10",
      lessons: toNum(item.lessons ?? item.totalLessons ?? courseObj.lessons ?? courseObj.totalLessons, 12),
      totalDurationMinutes: item.totalDurationMinutes != null ? toNum(item.totalDurationMinutes) : undefined,
      avgRating: item.avgRating != null ? toNum(item.avgRating) : undefined,
      certificate: item.hasCertificate ?? item.certificate ?? courseObj.hasCertificate ?? true,
      wishlisted: item.wishlisted ?? true,
    };
  });
};

export const kidzWishlistService = {
  /**
   * Fetch full wishlist items list for Kidz student
   */
  async list(): Promise<WishlistItemDTO[]> {
    const res = await apiClient.get("/wishlist", { params: { page: 0, size: 100 } });
    const data = unwrapData<any>(res) || res.data || res;
    return toKidzItems(data);
  },

  /**
   * Fetch paginated wishlist for Kidz student
   */
  async listPaged(page = 0, size = 10): Promise<WishlistPage> {
    const res = await apiClient.get("/wishlist", { params: { page, size } });
    const data = unwrapData<any>(res) || res.data || res;
    const items = toKidzItems(data);
    return {
      items,
      page: toNum(data?.number, page),
      size: toNum(data?.size, size),
      totalElements: toNum(data?.totalElements, items.length),
      totalPages: toNum(data?.totalPages, 1),
    };
  },

  /**
   * Toggle wishlist item via POST /wishlist/toggle { productId }
   */
  async toggle(
    productOrCourseId: string | { productId?: string; courseId?: string }
  ): Promise<WishlistToggleResponse> {
    let productId = "";
    let courseId = "";

    if (typeof productOrCourseId === "object" && productOrCourseId !== null) {
      productId = String(productOrCourseId.productId || productOrCourseId.courseId || "").trim();
      courseId = String(productOrCourseId.courseId || productOrCourseId.productId || "").trim();
    } else {
      productId = String(productOrCourseId || "").trim();
      courseId = String(productOrCourseId || "").trim();
    }

    const payload: Record<string, string> = {
      productId,
    };
    if (courseId && courseId !== productId) {
      payload.courseId = courseId;
    }

    try {
      const res = await apiClient.post("/wishlist/toggle", payload);
      const data = unwrapData<any>(res) || res.data || res;
      return {
        productId,
        courseId,
        wishlisted: !!(data?.wishlisted ?? data?.inWishlist ?? false),
        message: data?.message,
      };
    } catch (err: any) {
      const errCode = err?.response?.data?.code || err?.response?.data?.error;
      const status = err?.response?.status;
      const targetId = courseId || productId;
      if ((status === 404 || errCode === "PRD_001") && targetId) {
        try {
          const courseRes = await apiClient.get<any>(`/courses/${targetId}`);
          const cData = unwrapData<any>(courseRes) || courseRes.data || courseRes;
          const realPid = cData?.productId || cData?.product_id;
          if (realPid && realPid !== productId) {
            const retryRes = await apiClient.post("/wishlist/toggle", { productId: realPid });
            const retryData = unwrapData<any>(retryRes) || retryRes.data || retryRes;
            return {
              productId: realPid,
              courseId: targetId,
              wishlisted: !!(retryData?.wishlisted ?? retryData?.inWishlist ?? false),
              message: retryData?.message,
            };
          }
        } catch {
          // ignore lookup error
        }
      }
      throw err;
    }
  },

  /**
   * Add course to wishlist
   */
  async add(
    productOrCourseId: string | { productId?: string; courseId?: string }
  ): Promise<boolean> {
    const id =
      typeof productOrCourseId === "object" && productOrCourseId !== null
        ? String(productOrCourseId.productId || productOrCourseId.courseId || "")
        : String(productOrCourseId || "");
    const already = await this.status(id).catch(() => false);
    if (already) return true;
    const res = await this.toggle(productOrCourseId);
    return res.wishlisted;
  },

  /**
   * Remove course from wishlist
   */
  async remove(
    productOrCourseId: string | { productId?: string; courseId?: string }
  ): Promise<WishlistToggleResponse> {
    return this.toggle(productOrCourseId);
  },

  /**
   * Check wishlist status for a course or product
   */
  async status(productIdOrCourseId: string): Promise<boolean> {
    try {
      const res = await apiClient.get(`/wishlist/${encodeURIComponent(productIdOrCourseId)}/status`);
      const data = unwrapData<any>(res) || res.data || res;
      if (typeof data === "boolean") return data;
      return !!(data?.wishlisted ?? data?.inWishlist ?? false);
    } catch {
      return false;
    }
  },
};

export default kidzWishlistService;