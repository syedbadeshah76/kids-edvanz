// src/pages/admin/AdminInviteStudents.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { HtmlEditor } from "@/components/admin/HtmlEditor";
import {
  ArrowLeft, Mail, X, Calendar as CalendarIcon, Clock, Folder, Globe,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  inviteStudentsService,
  parseEmailList,
  isValidEmail,
  type InviteProductOption,
} from "@/services/invite-students.service";

type Tab = "single" | "bulk" | "csv";

const DEFAULT_SUBJECT = "You’re invited to join Edvanz";
const DEFAULT_MESSAGE =
  "<h2>Welcome to Edvanz</h2><p>We’d love to have you on our platform. Enroll in the recommended course below to get started.</p>";

const COMMON_TIMEZONES: { value: string; label: string }[] = [
  { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
  { value: "Asia/Dubai", label: "Asia/Dubai (GST)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (SGT)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (JST)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST)" },
  { value: "Europe/Paris", label: "Europe/Paris (CET/CEST)" },
  { value: "America/New_York", label: "America/New_York (ET)" },
  { value: "America/Chicago", label: "America/Chicago (CT)" },
  { value: "America/Denver", label: "America/Denver (MT)" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles (PT)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AET)" },
  { value: "UTC", label: "UTC" },
];

const getDetectedTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
};

const getNowPartsInTimeZone = (tz: string): { date: string; time: string } => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
    const hour = get("hour") === "24" ? "00" : get("hour");
    return {
      date: `${get("year")}-${get("month")}-${get("day")}`,
      time: `${hour}:${get("minute")}:${get("second")}`,
    };
  } catch {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      time: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
    };
  }
};

const AdminInviteStudents = () => {
  const { toast } = useToast();

  const [tab, setTab] = useState<Tab>("single");

  // Shared fields
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [htmlMessage, setHtmlMessage] = useState(DEFAULT_MESSAGE);
  const [suggestedCourseIds, setSuggestedCourseIds] = useState<string[]>([]);
  const [courses, setCourses] = useState<InviteProductOption[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);

  // Single
  const [singleEmail, setSingleEmail] = useState("");

  // Bulk
  const [bulkText, setBulkText] = useState("");

  // CSV
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Schedule
  const detectedTimeZone = useMemo(() => getDetectedTimeZone(), []);
  const timezoneOptions = useMemo(() => {
    if (COMMON_TIMEZONES.some((tz) => tz.value === detectedTimeZone)) {
      return COMMON_TIMEZONES;
    }
    return [{ value: detectedTimeZone, label: `${detectedTimeZone} (Detected)` }, ...COMMON_TIMEZONES];
  }, [detectedTimeZone]);

  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [timeZone, setTimeZone] = useState<string>(detectedTimeZone);

  const [submitting, setSubmitting] = useState(false);

  const loadCourses = async () => {
    setCoursesLoading(true);
    setCoursesError(null);
    try {
      const list = await inviteStudentsService.listProducts();
      setCourses(list);
    } catch (err) {
      setCourses([]);
      setCoursesError(err instanceof Error ? err.message : "Failed to load courses.");
    } finally {
      setCoursesLoading(false);
    }
  };

  useEffect(() => {
    void loadCourses();
  }, []);

  const toggleCourse = (id: string) => {
    setSuggestedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const nowInSelectedTz = getNowPartsInTimeZone(timeZone);

  const submit = async () => {
    const hasText = htmlMessage.replace(/<[^>]*>/g, "").trim().length > 0;
    const hasImage = /<img[^>]*>/i.test(htmlMessage);
    if (!hasText && !hasImage) {
      toast({
        title: "Message required",
        description: "Write a welcome message before sending.",
        variant: "destructive",
      });
      return;
    }

    let scheduledAt: string | undefined;
    let selectedTimeZone: string | undefined;

    if (isScheduled) {
      if (!scheduleDate || !scheduleTime || !timeZone) {
        toast({
          title: "Schedule details required",
          description: "Please select a date, time, and timezone.",
          variant: "destructive",
        });
        return;
      }
      const normalizedTime = scheduleTime.length === 5 ? `${scheduleTime}:00` : scheduleTime;
      const candidate = `${scheduleDate}T${normalizedTime}`;
      const currentInTz = getNowPartsInTimeZone(timeZone);
      const currentComparable = `${currentInTz.date}T${currentInTz.time}`;
      if (candidate <= currentComparable) {
        toast({
          title: "Invalid schedule time",
          description: `Please choose a future date and time in ${timeZone}.`,
          variant: "destructive",
        });
        return;
      }
      scheduledAt = candidate;
      selectedTimeZone = timeZone;
    }

    const courseId = suggestedCourseIds[0] ?? null;

    try {
      setSubmitting(true);

      if (tab === "single") {
        if (!isValidEmail(singleEmail)) {
          toast({ title: "Invalid email", variant: "destructive" });
          return;
        }
        const res = await inviteStudentsService.sendSingle({
          email: singleEmail,
          courseId,
          htmlMessage,
          subject,
          scheduledAt,
          timeZone: selectedTimeZone,
        });
        toast({
          title: res.message || (scheduledAt ? "Invitation scheduled" : "Invitation sent"),
          description: scheduledAt
            ? `${singleEmail} • ${scheduledAt.replace("T", " ")} (${selectedTimeZone})`
            : singleEmail,
        });
        setSingleEmail("");
      } else if (tab === "bulk") {
        const emails = parseEmailList(bulkText);
        const invalid = emails.filter((e) => !isValidEmail(e));
        if (invalid.length) {
          toast({
            title: "Invalid emails",
            description: invalid.slice(0, 3).join(", "),
            variant: "destructive",
          });
          return;
        }
        if (emails.length === 0) {
          toast({ title: "Add at least one email", variant: "destructive" });
          return;
        }
        if (emails.length > 10) {
          toast({
            title: "Too many recipients",
            description: "Bulk is capped at 10. Use Import CSV for larger lists.",
            variant: "destructive",
          });
          return;
        }
        const res = await inviteStudentsService.sendBulk({
          emails,
          courseId,
          htmlMessage,
          subject,
          scheduledAt,
          timeZone: selectedTimeZone,
        });
        toast({
          title: res.message || (scheduledAt ? "Invitations scheduled" : "Invitations sent"),
          description: scheduledAt
            ? `${res.invited ?? emails.length} recipients • ${scheduledAt.replace("T", " ")} (${selectedTimeZone})`
            : `${res.invited ?? emails.length} recipients`,
        });
        setBulkText("");
      } else {
        if (!csvFile) {
          toast({ title: "Choose a CSV file", variant: "destructive" });
          return;
        }
        const res = await inviteStudentsService.sendCsv({
          file: csvFile,
          courseId,
          htmlMessage,
          subject,
          scheduledAt,
          timeZone: selectedTimeZone,
        });
        toast({
          title: res.message || (scheduledAt ? "CSV invitations scheduled" : "CSV invitations sent"),
          description: scheduledAt
            ? `${scheduledAt.replace("T", " ")} (${selectedTimeZone})`
            : undefined,
        });
        setCsvFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }

      setSubject("");
      setHtmlMessage("");
      setSuggestedCourseIds([]);

      if (isScheduled) {
        setIsScheduled(false);
        setScheduleDate("");
        setScheduleTime("");
      }
    } catch (e: any) {
      const apiMsg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        (e instanceof Error ? e.message : "Failed to send invitations");
      toast({
        title: scheduledAt ? "Failed to schedule" : "Failed to send",
        description: apiMsg,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mx-auto max-w-3xl space-y-6"
      >
        <Link
          to="/admin/students"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Students
        </Link>

        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-foreground">Invite Students</h1>
          <p className="text-sm text-muted-foreground">Add new students to your platform</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList className="grid w-full grid-cols-3">
              {(["single", "bulk", "csv"] as const).map((t) => (
                <TabsTrigger key={t} value={t}>
                  {t === "single" ? "Single Email" : t === "bulk" ? "Bulk Invite" : "Import CSV"}
                </TabsTrigger>
              ))}
            </TabsList>

            {/* Single */}
            <TabsContent value="single" className="space-y-5 pt-6">
              <Field label="Email Address">
                <Input
                  type="email"
                  placeholder="student@example.com"
                  value={singleEmail}
                  onChange={(e) => setSingleEmail(e.target.value)}
                />
              </Field>
              <CourseSelector
                courses={courses}
                loading={coursesLoading}
                error={coursesError}
                onRetry={loadCourses}
                selected={suggestedCourseIds}
                onToggle={toggleCourse}
                onClear={() => setSuggestedCourseIds([])}
                label="Suggest a Course (Optional)"
                single
              />
            </TabsContent>

            {/* Bulk */}
            <TabsContent value="bulk" className="space-y-5 pt-6">
              <Field label="Email Addresses (One per line, up to 10)">
                <Textarea
                  rows={5}
                  placeholder={"student@example.com\nstudent2@example.com"}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                />
              </Field>
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Tips:</span> You can paste multiple
                emails from a spreadsheet. Each email will be invited separately.
              </p>
              <CourseSelector
                courses={courses}
                loading={coursesLoading}
                error={coursesError}
                onRetry={loadCourses}
                selected={suggestedCourseIds}
                onToggle={toggleCourse}
                onClear={() => setSuggestedCourseIds([])}
                label="Suggest a Course (Optional)"
                single
              />
            </TabsContent>

            {/* CSV */}
            <TabsContent value="csv" className="space-y-5 pt-6">
              <div className="space-y-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") fileInputRef.current?.click();
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) setCsvFile(f);
                  }}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center hover:border-primary/50"
                >
                  <Folder className="h-6 w-6 text-muted-foreground" />
                  <p className="text-sm text-foreground">
                    {csvFile ? csvFile.name : "Drop CSV file here or click to select"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    File should contain columns: email and Excel should be .csv
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                />
                <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                  Choose File
                </Button>
              </div>
              <CourseSelector
                courses={courses}
                loading={coursesLoading}
                error={coursesError}
                onRetry={loadCourses}
                selected={suggestedCourseIds}
                onToggle={toggleCourse}
                onClear={() => setSuggestedCourseIds([])}
                label="Suggest a Course (Optional)"
                single
              />
            </TabsContent>
          </Tabs>

          {/* Custom message (shared) */}
          <div className="mt-6 space-y-5 border-t border-border pt-6">
            <Field label="Email Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>

            <Field label="Custom Message (HTML)">
              <HtmlEditor
                value={htmlMessage}
                onChange={setHtmlMessage}
                onUploadImage={(file) => inviteStudentsService.uploadPromotionalImage(file)}
                placeholder="Write the welcome message..."
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Content is delivered to the backend as HTML for email rendering. The invitation link
                is appended automatically by the backend.
              </p>
            </Field>

            {/* Schedule block */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-foreground">Schedule (optional)</span>
                  <p className="text-xs text-muted-foreground">
                    {isScheduled
                      ? "Invitations will be queued and sent at the scheduled date & time."
                      : "Leave off to send invitations immediately."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={isScheduled ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsScheduled((s) => !s)}
                >
                  <Clock className="mr-1.5 h-3.5 w-3.5" />
                  {isScheduled ? "Scheduled" : "Schedule for Later"}
                </Button>
              </div>

              {isScheduled && (
                <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                      <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                      Schedule Delivery
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsScheduled(false)}
                      aria-label="Cancel scheduling"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Date">
                      <Input
                        type="date"
                        min={nowInSelectedTz.date}
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Time">
                      <Input
                        type="time"
                        min={
                          scheduleDate === nowInSelectedTz.date
                            ? nowInSelectedTz.time.slice(0, 5)
                            : undefined
                        }
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                      />
                    </Field>
                    <Field label="Timezone">
                      <Select value={timeZone} onValueChange={setTimeZone}>
                        <SelectTrigger>
                          <div className="flex items-center gap-1.5 truncate">
                            <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="Select timezone" />
                          </div>
                        </SelectTrigger>
                        <SelectContent>
                          {timezoneOptions.map((tz) => (
                            <SelectItem key={tz.value} value={tz.value}>
                              {tz.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Detected browser timezone: <span className="font-medium text-foreground">{detectedTimeZone}</span>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-6 flex justify-end gap-2 border-t border-border pt-5">
            <Button variant="outline" asChild>
              <Link to="/admin/students">Cancel</Link>
            </Button>
            <Button onClick={submit} disabled={submitting}>
              {isScheduled ? (
                <Clock className="mr-2 h-4 w-4" />
              ) : (
                <Mail className="mr-2 h-4 w-4" />
              )}
              {submitting
                ? isScheduled
                  ? "Scheduling..."
                  : "Sending..."
                : isScheduled
                  ? "Schedule Invitations"
                  : "Send Invitations"}
            </Button>
          </div>
        </div>
      </motion.div>
    </AdminLayout>
  );
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-medium text-muted-foreground">{label}</label>
    {children}
  </div>
);

const CourseSelector = ({
  courses,
  loading,
  error,
  onRetry,
  selected,
  onToggle,
  onClear,
  label,
  single,
}: {
  courses: InviteProductOption[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selected: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
  label: string;
  single?: boolean;
}) => {
  const value = single ? (selected[0] ?? "") : "";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-muted-foreground">{label}</label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-primary hover:underline"
          >
            Clear
          </button>
        )}
      </div>
      {single ? (
        <Select
          value={value}
          disabled={loading}
          onValueChange={(id) => {
            if (selected[0] === id) return;
            if (selected[0]) onToggle(selected[0]);
            onToggle(id);
          }}
        >
          <SelectTrigger>
            <SelectValue
              placeholder={
                loading
                  ? "Loading courses..."
                  : error
                    ? "Failed to load courses"
                    : "Select a course"
              }
            />
          </SelectTrigger>
          <SelectContent>
            {courses.length === 0 ? (
              <SelectItem value="__empty" disabled>
                {loading ? "Loading courses..." : "No courses available"}
              </SelectItem>
            ) : (
              courses.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.title}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      ) : (
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
          {loading ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">Loading courses...</p>
          ) : courses.length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">No courses available</p>
          ) : (
            courses.map((c) => {
              const active = selected.includes(String(c.id));
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onToggle(String(c.id))}
                  className={`w-full rounded px-2 py-1.5 text-left text-sm transition ${
                    active ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`}
                >
                  {c.title}
                </button>
              );
            })
          )}
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 text-xs text-destructive">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="font-medium text-primary hover:underline"
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};

export default AdminInviteStudents;
