// src/contexts/WishlistContext.tsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { wishlistService, type WishlistItemDTO } from "@/services/wishlist.service";
import { useAuth } from "@/contexts/AuthContext";

export interface WishlistItem {
  id: string;
  productId?: string;
  referenceId?: string;
  productTitle?: string;
  productType?: string;
  courseId: string;
  title: string;
  thumbnail: string;
  instructor: string;
  price: number;
  discountedPrice?: number;
  rating: number;
  students: number;
  level: string;
  category: string;
  lessons?: number;
  reviewsCount?: number;
  totalDurationMinutes?: number;
  wishlisted?: boolean;
}

interface WishlistContextType {
  items: WishlistItem[];
  itemCount: number;
  loading: boolean;
  addToWishlist: (item: WishlistItem | string) => Promise<void>;
  removeFromWishlist: (idOrCourseId: string) => Promise<void>;
  toggleWishlist: (item: WishlistItem | string) => Promise<boolean>;
  isInWishlist: (idOrCourseId: string) => boolean;
  clearWishlist: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

const LS_KEY = "edvanz_wishlist";

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return Number.isFinite(n) ? (n as number) : fallback;
};

const normalizeDTO = (d: WishlistItemDTO, existing?: WishlistItem): WishlistItem => {
  const pId = String(d.productId || (d as any).product_id || existing?.productId || "");
  const cId = String(d.referenceId || d.courseId || pId || existing?.courseId || "");
  const resolvedPid = pId || cId;

  return {
    id: d.id ?? d.wishlistId ?? resolvedPid ?? existing?.id ?? `wl-${cId}`,
    productId: resolvedPid,
    referenceId: cId,
    productTitle: d.productTitle ?? d.title ?? existing?.productTitle,
    productType: d.productType ?? existing?.productType ?? "COURSE",
    courseId: cId,
    title: d.productTitle ?? d.title ?? d.courseTitle ?? existing?.title ?? "",
    thumbnail: d.thumbnailUrl ?? d.thumbnail ?? existing?.thumbnail ?? "",
    instructor: d.instructor ?? d.instructorName ?? existing?.instructor ?? "",
    price: num(d.price ?? d.basePrice ?? existing?.price, 0),
    discountedPrice:
      d.discountedPrice != null
        ? num(d.discountedPrice)
        : d.effectivePrice != null
          ? num(d.effectivePrice)
          : existing?.discountedPrice,
    rating: num(d.rating ?? d.avgRating ?? existing?.rating, 0),
    students: num(d.students ?? d.enrollmentCount ?? d.totalStudents ?? existing?.students, 0),
    level: d.level ?? existing?.level ?? "",
    category: d.categoryName ?? d.category ?? existing?.category ?? "Other",
    lessons: d.lessons ?? d.totalLessons ?? existing?.lessons,
    reviewsCount: d.reviewsCount ?? d.totalReviews ?? existing?.reviewsCount,
    totalDurationMinutes: d.totalDurationMinutes ?? existing?.totalDurationMinutes,
    wishlisted: d.wishlisted ?? true,
  };
};

const readLocal = (): WishlistItem[] => {
  try {
    const stored = localStorage.getItem(LS_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>(readLocal);
  const [loading, setLoading] = useState(false);

  const syncedForUser = useRef<string | null>(null);
  const isStudent =
    !!user &&
    (String(user.role || "").toLowerCase() === "student" ||
      String(user.role || "").toLowerCase() === "kids");

  // Persist locally for guests / offline resilience
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const refreshWishlist = useCallback(async () => {
    if (!isStudent) return;
    setLoading(true);
    try {
      const dtos = await wishlistService.list();
      setItems((prev) => {
        const byId = new Map(
          prev.flatMap((i) => [
            [i.courseId, i],
            [i.productId || "", i],
            [i.id, i],
          ]),
        );
        return dtos.map((d) =>
          normalizeDTO(
            d,
            byId.get(String(d.productId || "")) ||
              byId.get(String(d.courseId || "")) ||
              byId.get(String(d.id || "")),
          ),
        );
      });
    } catch (e) {
      console.warn("[wishlist] backend sync failed, falling back to local", e);
    } finally {
      setLoading(false);
    }
  }, [isStudent]);

  // Sync once per login; clear cache on logout
  useEffect(() => {
    if (!user) {
      syncedForUser.current = null;
      return;
    }
    if (!isStudent) return;
    if (syncedForUser.current === user.id) return;
    syncedForUser.current = user.id;
    void refreshWishlist();
  }, [user, isStudent, refreshWishlist]);

  // Optimistically add locally and then sync via backend toggle with productId
  const addToWishlist = useCallback(
    async (item: WishlistItem | string) => {
      const normalized: WishlistItem =
        typeof item === "string"
          ? {
              id: `wl-${item}`,
              productId: String(item),
              courseId: String(item),
              referenceId: String(item),
              title: "",
              thumbnail: "",
              instructor: "",
              price: 0,
              rating: 0,
              students: 0,
              level: "",
              category: "Other",
            }
          : {
              ...item,
              productId: item.productId || item.courseId,
              courseId: String(item.courseId || item.productId),
            };

      const targetProductId = normalized.productId || normalized.courseId;
      const already = items.some(
        (i) =>
          i.courseId === normalized.courseId ||
          (normalized.productId && i.productId === normalized.productId) ||
          i.id === normalized.id,
      );

      if (!already) setItems((prev) => [...prev, normalized]);
      if (!isStudent) return;

      try {
        const res = await wishlistService.add({
          productId: targetProductId,
          courseId: normalized.courseId,
        });
        if (!res) {
          setItems((prev) =>
            prev.filter(
              (i) =>
                i.courseId !== normalized.courseId &&
                (!normalized.productId || i.productId !== normalized.productId),
            ),
          );
        } else {
          void refreshWishlist();
        }
      } catch (e) {
        console.warn("[wishlist] add failed", e);
        if (!already) {
          setItems((prev) =>
            prev.filter(
              (i) =>
                i.courseId !== normalized.courseId &&
                (!normalized.productId || i.productId !== normalized.productId),
            ),
          );
        }
        throw e;
      }
    },
    [isStudent, items, refreshWishlist],
  );

  // Optimistically remove locally and call backend delete/toggle with productId
  const removeFromWishlist = useCallback(
    async (idOrCourseId: string) => {
      const id = String(idOrCourseId).trim();
      const snapshot = items;
      const matched = items.find(
        (i) =>
          i.courseId === id ||
          i.productId === id ||
          i.referenceId === id ||
          i.id === id,
      );
      const targetProductId = matched?.productId || matched?.courseId || id;

      setItems((prev) =>
        prev.filter(
          (i) =>
            i.courseId !== id &&
            i.productId !== id &&
            i.referenceId !== id &&
            i.id !== id,
        ),
      );

      if (!isStudent) return;
      try {
        const res = await wishlistService.remove({
          productId: targetProductId,
          courseId: matched?.courseId,
        });
        if (res.wishlisted) {
          setItems(snapshot);
        } else {
          void refreshWishlist();
        }
      } catch (e) {
        console.warn("[wishlist] remove failed", e);
        setItems(snapshot);
        throw e;
      }
    },
    [isStudent, items, refreshWishlist],
  );

  const toggleWishlist = useCallback(
    async (item: WishlistItem | string) => {
      const id =
        typeof item === "string"
          ? String(item)
          : String(item.productId || item.courseId || item.id);
      const present = items.some(
        (i) =>
          i.courseId === id ||
          i.productId === id ||
          i.referenceId === id ||
          i.id === id,
      );
      if (present) {
        await removeFromWishlist(id);
        return false;
      }
      await addToWishlist(item);
      return true;
    },
    [items, addToWishlist, removeFromWishlist],
  );

  const isInWishlist = useCallback(
    (idOrCourseId: string) => {
      const target = String(idOrCourseId).trim();
      if (!target) return false;
      return items.some(
        (item) =>
          item.courseId === target ||
          item.productId === target ||
          item.referenceId === target ||
          item.id === target,
      );
    },
    [items],
  );

  const clearWishlist = useCallback(async () => {
    const snapshot = items;
    setItems([]);
    if (!isStudent) return;
    try {
      await Promise.all(
        snapshot.map((i) =>
          wishlistService.remove({
            productId: i.productId || i.courseId,
            courseId: i.courseId,
          }),
        ),
      );
    } catch (e) {
      console.warn("[wishlist] clear failed", e);
      void refreshWishlist();
    }
  }, [items, isStudent, refreshWishlist]);

  const value = useMemo<WishlistContextType>(
    () => ({
      items,
      itemCount: items.length,
      loading,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      refreshWishlist,
    }),
    [
      items,
      loading,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      refreshWishlist,
    ],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within WishlistProvider");
  return context;
};