// src/services/wishlist.service.ts
// ============= Wishlist Service =============
// Backend contract (Java Spring Boot, via API gateway):
//   GET    /wishlist?page=0&size=10          -> { content: [...], totalElements, totalPages, number, size }
//   GET    /wishlist                          -> same paged shape (defaults) or plain array
//   POST   /wishlist/toggle  { productId }    -> { wishlisted: boolean, message: string }
//   GET    /wishlist/{productId}/status       -> { wishlisted: boolean }
import { apiClient } from "@/lib/api-client";

/** Raw item shape returned by the backend wishlist endpoints */
export interface WishlistItemDTO {
  id?: string;
  wishlistId?: string;
  productId?: string;
  productTitle?: string;
  referenceId?: string;
  productType?: "COURSE" | "LIVE_COURSE" | string;
  courseId: string;

  // title variants
  title?: string;
  courseTitle?: string;

  // thumbnail variants
  thumbnailUrl?: string;
  thumbnail?: string;

  // instructor variants
  instructor?: string;
  instructorName?: string;

  // price variants
  price?: number;
  basePrice?: number;
  discountedPrice?: number;
  effectivePrice?: number;

  // rating variants
  rating?: number;
  avgRating?: number;
  totalDurationMinutes?: number;

  // counts
  students?: number;
  enrollmentCount?: number;
  totalStudents?: number;
  reviewsCount?: number;
  totalReviews?: number;
  lessons?: number;
  totalLessons?: number;

  level?: string;

  category?: string;
  categoryId?: string;
  categoryName?: string;

  wishlisted?: boolean;
  addedAt?: string;
  createdAt?: string;
}

export interface WishlistPage {
  items: WishlistItemDTO[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface WishlistToggleResponse {
  productId?: string;
  courseId: string;
  wishlisted: boolean;
  message?: string;
}

/** apiClient may return either the axios-style envelope or the raw payload */
const unwrap = <T>(res: any): T => {
  const first = res?.data ?? res;
  // handles { success, data: {...} } envelopes as well
  if (first && typeof first === "object" && !Array.isArray(first) && "data" in first && !("content" in first)) {
    return (first.data ?? first) as T;
  }
  return first as T;
};

const toItems = (data: any): WishlistItemDTO[] => {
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

const toNum = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? (n as number) : fallback;
};

export const wishlistService = {
  /** Full (first page, large size) list of the current user's wishlist */
  async list(): Promise<WishlistItemDTO[]> {
    const res = await apiClient.get("/wishlist", { params: { page: 0, size: 100 } });
    return toItems(unwrap<any>(res));
  },

  /** Paginated list matching GET /wishlist?page=0&size=10 */
  async listPaged(page = 0, size = 10): Promise<WishlistPage> {
    const res = await apiClient.get("/wishlist", { params: { page, size } });
    const data = unwrap<any>(res);
    const items = toItems(data);
    return {
      items,
      page: toNum(data?.number, page),
      size: toNum(data?.size, size),
      totalElements: toNum(data?.totalElements, items.length),
      totalPages: toNum(data?.totalPages, 1),
    };
  },

  /**
   * Toggle add/remove matching POST /wishlist/toggle with { "productId": ... }
   * Also accepts courseId for backward compatibility.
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
      const data = unwrap<any>(res);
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
          const cData = unwrap<any>(courseRes);
          const realPid = cData?.productId || cData?.product_id;
          if (realPid && realPid !== productId) {
            const retryRes = await apiClient.post("/wishlist/toggle", { productId: realPid });
            const retryData = unwrap<any>(retryRes);
            return {
              productId: realPid,
              courseId: targetId,
              wishlisted: !!(retryData?.wishlisted ?? retryData?.inWishlist ?? false),
              message: retryData?.message,
            };
          }
        } catch {
          // ignore course lookup error and rethrow original
        }
      }
      throw err;
    }
  },

  /** Explicit add — toggles only when not already wishlisted */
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

  /** Remove via toggle endpoint with productId, also notifying DELETE for test/gateway compatibility */
  async remove(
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

    try {
      await apiClient.delete("/wishlist", {
        params: { course_id: courseId || productId },
      });
    } catch {
      /* ignore if gateway doesn't support DELETE */
    }

    return this.toggle({ productId, courseId });
  },

  /** Wishlist status for a single course/product */
  async status(productIdOrCourseId: string): Promise<boolean> {
    try {
      const res = await apiClient.get(`/wishlist/${encodeURIComponent(productIdOrCourseId)}/status`);
      const data = unwrap<any>(res);
      if (typeof data === "boolean") return data;
      return !!(data?.wishlisted ?? data?.inWishlist ?? false);
    } catch {
      return false;
    }
  },
};

export const normalizeWishlistNumbers = { toNum };
export default wishlistService;