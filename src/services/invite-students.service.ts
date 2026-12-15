// src/services/invite-students.service.ts
// ============= Student Invitation Service =============
// Backend contract (Java Spring Boot, via API gateway):
//   POST /api/admin/invitations/single   body: { emails: string[], courseId: string|null, htmlBody: string }
//   POST /api/admin/invitations/bulk     body: { emails: string[], courseId: string|null, htmlBody: string }
//   POST /api/admin/invitations/csv      multipart: { file, courseId?, htmlBody }
//   GET  /api/invitations/validate/{token}   (public)
//   GET  /api/products                   returns available products/courses for invite suggestion
//   POST /api/uploads/presigned-url      body: { fileName, contentType, uploadType: "PROMOTIONAL_IMAGE" }
//   PUT  <presignedUrl>                  body: binary file with Content-Type matching Step 1
//   POST /api/uploads/confirm            body: { objectKey }
// Headers on admin writes: Authorization: Bearer <admin_auth_token>, X-User-Id: <admin id>
// Backend generates the invite token and appends the invite link to htmlBody.
// ======================================================
import { apiClient } from "@/lib/api-client";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);
const MAX_PROMOTIONAL_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function resolveImageContentType(file: File): string {
  if (file.type && file.type.startsWith("image/")) {
    return file.type;
  }
  const ext = file.name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    default:
      return "";
  }
}

function pickFirstString(
  obj: Record<string, unknown> | null | undefined,
  keys: string[],
): string {
  if (!obj) return "";
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

function extractApiError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as {
      response?: { data?: { message?: string; error?: string } };
      message?: string;
    };
    return e.response?.data?.message || e.response?.data?.error || e.message || fallback;
  }
  return fallback;
}

export interface InviteResponse {
  success: boolean;
  message: string;
  invited?: number;
  failed?: string[];
}

export interface InvitationValidation {
  valid: boolean;
  email?: string;
  courseId?: string | null;
  invitedBy?: string;
  expiresAt?: string;
  message?: string;
}

export interface InviteProductOption {
  id: string;
  title: string;
}

/** Local-only scheduling helper (no backend schedule endpoint exists yet). */
export interface InviteSchedule {
  id: string;
  courseTitle: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  recipientsCount: number;
  status: "scheduled" | "sent" | "cancelled";
}

const SCHEDULES_KEY = "edvanz.invite.schedules";

/** Backend requires X-User-Id: <admin-id> on invitation writes */
function adminHeaders(): Record<string, string> {
  let userId = "";
  try {
    userId =
      localStorage.getItem("userId") ||
      localStorage.getItem("user_id") ||
      (JSON.parse(localStorage.getItem("user") || "{}")?.id ?? "") ||
      "";
  } catch {
    userId = "";
  }
  return userId ? { "X-User-Id": String(userId) } : {};
}

function unwrap<T = unknown>(res: unknown): T {
  if (res && typeof res === "object" && "data" in (res as Record<string, unknown>)) {
    const inner = (res as Record<string, unknown>).data;
    if (inner && typeof inner === "object") return inner as T;
  }
  return res as T;
}

function toInviteResponse(res: unknown, fallbackCount: number): InviteResponse {
  const r = (res ?? {}) as Record<string, unknown>;
  return {
    success: r.success !== false,
    message: (r.message as string) ?? "Invitation sent successfully",
    invited: typeof r.invited === "number" ? (r.invited as number) : fallbackCount,
    failed: Array.isArray(r.failedEmails)
      ? (r.failedEmails as string[])
      : Array.isArray(r.failed)
        ? (r.failed as string[])
        : undefined,
  };
}

function readSchedules(): InviteSchedule[] {
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    return raw ? (JSON.parse(raw) as InviteSchedule[]) : [];
  } catch {
    return [];
  }
}

function writeSchedules(list: InviteSchedule[]) {
  try {
    localStorage.setItem(SCHEDULES_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable — ignore */
  }
}

function extractProductList(res: unknown): InviteProductOption[] {
  const findArray = (node: unknown): unknown[] => {
    if (Array.isArray(node)) return node;
    if (!node || typeof node !== "object") return [];
    const obj = node as Record<string, unknown>;
    for (const key of ["data", "content", "items", "products", "courses", "records"]) {
      if (key in obj) {
        const nested = findArray(obj[key]);
        if (nested.length > 0 || Array.isArray(obj[key])) return nested;
      }
    }
    return [];
  };

  const rawItems = findArray(res);
  const seen = new Set<string>();
  const products: InviteProductOption[] = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const rawId = item.id ?? item.productId ?? item.courseId ?? item._id;
    const id =
      typeof rawId === "string" || typeof rawId === "number"
        ? String(rawId).trim()
        : "";
    const title = pickFirstString(item, [
      "title",
      "name",
      "productName",
      "courseTitle",
      "label",
    ]);

    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    products.push({ id, title });
  }

  return products;
}

export const inviteStudentsService = {
  /** GET /api/products — fetches courses/products for the "Suggest a Course" dropdown */
  async listProducts(): Promise<InviteProductOption[]> {
    let res: unknown;
    try {
      res = await apiClient.get<unknown>("/products");
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const errMsg = extractApiError(err, "Failed to load courses.");
      const isMissingLocalRoute =
        status === 404 || /no static resource/i.test(errMsg);

      if (import.meta.env.DEV && isMissingLocalRoute) {
        const token = localStorage.getItem("accessToken");
        const tenantId =
          localStorage.getItem("tenantId") ||
          localStorage.getItem("tenant_id") ||
          "00000000-0000-0000-0000-000000000001";
        const configuredUrl = (import.meta.env.VITE_API_URL || "").trim();
        const devBase = /^https?:\/\//i.test(configuredUrl)
          ? configuredUrl.replace(/\/+$/, "")
          : "https://api-dev.edvanz.co/api";
        const fallbackUrl = `${devBase}/products`;

        try {
          const fallbackRes = await fetch(fallbackUrl, {
            method: "GET",
            headers: {
              "X-Tenant-Id": tenantId,
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          const fallbackJson = await fallbackRes.json().catch(() => null);
          if (!fallbackRes.ok) {
            const msg =
              (fallbackJson &&
                typeof fallbackJson === "object" &&
                ((fallbackJson as Record<string, unknown>).message as string)) ||
              `Failed to load courses (${fallbackRes.status}).`;
            throw new Error(msg);
          }
          res = fallbackJson;
        } catch (fallbackErr) {
          throw new Error(
            extractApiError(
              fallbackErr,
              `Failed to load courses from ${fallbackUrl}. Check Vite proxy target or CORS configuration.`,
            ),
          );
        }
      } else {
        throw new Error(errMsg);
      }
    }

    if (
      res &&
      typeof res === "object" &&
      (res as Record<string, unknown>).success === false
    ) {
      throw new Error(
        ((res as Record<string, unknown>).message as string) ||
          "Failed to load courses.",
      );
    }

    return extractProductList(res);
  },

  /** POST /api/admin/invitations/single */
  async sendSingle(payload: {
    email: string;
    courseId?: string | null;
    htmlMessage: string;
    subject?: string;
    scheduledAt?: string | null;
    timeZone?: string | null;
  }): Promise<InviteResponse> {
    const body = {
      emails: [payload.email.trim()],
      courseId: payload.courseId ?? null,
      htmlBody: payload.htmlMessage,
      ...(payload.subject ? { subject: payload.subject } : {}),
      ...(payload.scheduledAt
        ? {
            scheduledAt: payload.scheduledAt,
            ...(payload.timeZone ? { timeZone: payload.timeZone } : {}),
          }
        : {}),
    };
    const res = await apiClient.post<unknown>("/admin/invitations/single", body, {
      headers: adminHeaders(),
    });
    return toInviteResponse(res, 1);
  },

  /** POST /api/admin/invitations/bulk */
  async sendBulk(payload: {
    emails: string[];
    courseId?: string | null;
    htmlMessage: string;
    subject?: string;
    scheduledAt?: string | null;
    timeZone?: string | null;
  }): Promise<InviteResponse> {
    const emails = payload.emails.map((e) => e.trim()).filter(Boolean);
    if (emails.length === 0) throw new Error("Add at least one email address.");
    const body = {
      emails,
      courseId: payload.courseId ?? null,
      htmlBody: payload.htmlMessage,
      ...(payload.subject ? { subject: payload.subject } : {}),
      ...(payload.scheduledAt
        ? {
            scheduledAt: payload.scheduledAt,
            ...(payload.timeZone ? { timeZone: payload.timeZone } : {}),
          }
        : {}),
    };
    const res = await apiClient.post<unknown>("/admin/invitations/bulk", body, {
      headers: adminHeaders(),
    });
    return toInviteResponse(res, emails.length);
  },

  /** POST /api/admin/invitations/csv (multipart/form-data) */
  async sendCsv(payload: {
    file: File;
    courseId?: string | null;
    htmlMessage: string;
    subject?: string;
    scheduledAt?: string | null;
    timeZone?: string | null;
  }): Promise<InviteResponse> {
    const form = new FormData();
    form.append("file", payload.file);
    form.append("htmlBody", payload.htmlMessage);
    if (payload.courseId) form.append("courseId", payload.courseId);
    if (payload.subject) form.append("subject", payload.subject);
    if (payload.scheduledAt) {
      form.append("scheduledAt", payload.scheduledAt);
      if (payload.timeZone) {
        form.append("timeZone", payload.timeZone);
      }
    }

    const res = await apiClient.post<unknown>("/admin/invitations/csv", form, {
      headers: { ...adminHeaders() },
    });
    return toInviteResponse(res, 0);
  },

  /**
   * 3-step presigned S3 upload for promotional email images:
   * 1. POST /api/uploads/presigned-url
   * 2. PUT  <presignedUrl> (binary file with matching Content-Type, no auth headers)
   * 3. POST /api/uploads/confirm
   */
  async uploadPromotionalImage(file: File): Promise<string> {
    const contentType = resolveImageContentType(file);
    if (!contentType || !ALLOWED_IMAGE_TYPES.has(contentType)) {
      throw new Error(
        "Unsupported image format. Please select a PNG, JPG, WebP, GIF, or SVG file.",
      );
    }
    if (file.size > MAX_PROMOTIONAL_IMAGE_BYTES) {
      throw new Error("Image size exceeds the 10 MB limit.");
    }

    // Step 1: Request presigned S3 URL
    let presignRaw: unknown;
    try {
      presignRaw = await apiClient.post<unknown>("/uploads/presigned-url", {
        fileName: file.name,
        contentType,
        uploadType: "PROMOTIONAL_IMAGE",
      });
    } catch (err) {
      throw new Error(extractApiError(err, "Failed to initialize image upload."));
    }

    if (
      presignRaw &&
      typeof presignRaw === "object" &&
      (presignRaw as Record<string, unknown>).success === false
    ) {
      throw new Error(
        ((presignRaw as Record<string, unknown>).message as string) ||
          "Failed to generate presigned upload URL.",
      );
    }

    const presignData = unwrap<Record<string, unknown>>(presignRaw) ?? {};
    const presignedUrl = pickFirstString(presignData, [
      "presignedUrl",
      "uploadUrl",
      "signedUrl",
      "url",
    ]);
    const objectKey = pickFirstString(presignData, ["objectKey", "key", "fileKey"]);

    if (!presignedUrl || !objectKey) {
      throw new Error("Invalid presigned upload response from server.");
    }

    // Step 2: PUT binary image directly to S3 presigned URL
    // Only send Content-Type so it matches X-Amz-SignedHeaders=content-type;host
    let putRes: Response;
    try {
      putRes = await fetch(presignedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
        },
        body: file,
      });
    } catch (err) {
      throw new Error(
        extractApiError(err, "Network error while uploading image to storage."),
      );
    }

    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => "");
      throw new Error(
        errText
          ? `Storage upload failed (${putRes.status}): ${errText}`
          : `Storage upload failed (${putRes.status}).`,
      );
    }

    // Step 3: Confirm upload with backend and retrieve hosted public URL
    let confirmRaw: unknown;
    try {
      confirmRaw = await apiClient.post<unknown>("/uploads/confirm", {
        objectKey,
      });
    } catch (err) {
      throw new Error(extractApiError(err, "Failed to confirm uploaded image."));
    }

    if (
      confirmRaw &&
      typeof confirmRaw === "object" &&
      (confirmRaw as Record<string, unknown>).success === false
    ) {
      throw new Error(
        ((confirmRaw as Record<string, unknown>).message as string) ||
          "Failed to confirm uploaded image.",
      );
    }

    const confirmData = unwrap<Record<string, unknown>>(confirmRaw);
    const rawConfirmInner =
      confirmRaw &&
      typeof confirmRaw === "object" &&
      "data" in (confirmRaw as Record<string, unknown>)
        ? (confirmRaw as Record<string, unknown>).data
        : confirmRaw;

    const confirmedUrl =
      (typeof rawConfirmInner === "string" && /^https?:\/\//i.test(rawConfirmInner.trim())
        ? rawConfirmInner.trim()
        : "") ||
      pickFirstString(confirmData, [
        "publicUrl",
        "fileUrl",
        "url",
        "imageUrl",
        "cdnUrl",
        "downloadUrl",
        "location",
      ]) ||
      pickFirstString(presignData, ["publicUrl", "fileUrl", "downloadUrl"]) ||
      presignedUrl.split("?")[0];

    if (!confirmedUrl || !/^https?:\/\//i.test(confirmedUrl)) {
      throw new Error("Upload confirmed, but no public image URL was returned.");
    }

    return confirmedUrl;
  },

  /** GET /api/invitations/validate/{token} — public endpoint */
  async validateToken(token: string): Promise<InvitationValidation> {
    try {
      const res = await apiClient.get<unknown>(`/invitations/validate/${encodeURIComponent(token)}`);
      const data = unwrap<Record<string, unknown>>(res);
      return {
        valid: data?.valid !== false,
        email: data?.email as string | undefined,
        courseId: (data?.courseId as string | null | undefined) ?? null,
        invitedBy: data?.invitedBy as string | undefined,
        expiresAt: data?.expiresAt as string | undefined,
        message: data?.message as string | undefined,
      };
    } catch (e) {
      return { valid: false, message: (e as Error).message };
    }
  },

  /* -------- Local schedule helpers (frontend only) -------- */
  async listSchedules(): Promise<InviteSchedule[]> {
    return readSchedules();
  },

  async createSchedule(input: {
    courseTitle: string;
    date: string;
    time: string;
    recipientsCount?: number;
  }): Promise<InviteSchedule> {
    const s: InviteSchedule = {
      id: `sch_${Date.now()}`,
      courseTitle: input.courseTitle,
      date: input.date,
      time: input.time,
      recipientsCount: input.recipientsCount ?? 0,
      status: "scheduled",
    };
    const next = [...readSchedules(), s];
    writeSchedules(next);
    return s;
  },

  async deleteSchedule(id: string): Promise<{ success: boolean }> {
    writeSchedules(readSchedules().filter((s) => s.id !== id));
    return { success: true };
  },
};

/* -------- Utilities -------- */
export const parseEmailList = (text: string): string[] =>
  text
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);

export const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
