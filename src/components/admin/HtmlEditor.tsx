import { useRef, useEffect, useState, useCallback } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Subscript,
  Superscript,
  List,
  ListOrdered,
  Indent,
  Outdent,
  Link as LinkIcon,
  Unlink,
  ExternalLink,
  Edit3,
  Image as ImageIcon,
  Upload,
  Globe,
  Table as TableIcon,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo,
  Redo,
  Palette,
  Highlighter,
  Eraser,
  Columns2,
  Eye,
  FileCode,
  Sparkles,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";

export interface HtmlEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  className?: string;
  onUploadImage?: (file: File) => Promise<string>;
}

type ViewMode = "visual" | "split" | "code";

const TEXT_COLORS = [
  { label: "Default", value: "#0f172a" },
  { label: "Muted", value: "#64748b" },
  { label: "Blue", value: "#2563eb" },
  { label: "Indigo", value: "#4f46e5" },
  { label: "Purple", value: "#7c3aed" },
  { label: "Pink", value: "#db2777" },
  { label: "Red", value: "#dc2626" },
  { label: "Orange", value: "#ea580c" },
  { label: "Amber", value: "#d97706" },
  { label: "Green", value: "#16a34a" },
  { label: "Teal", value: "#0d9488" },
];

const HIGHLIGHT_COLORS = [
  { label: "None", value: "transparent" },
  { label: "Yellow", value: "#fef08a" },
  { label: "Green", value: "#bbf7d0" },
  { label: "Blue", value: "#bfdbfe" },
  { label: "Orange", value: "#fed7aa" },
  { label: "Pink", value: "#fbcfe8" },
  { label: "Purple", value: "#e9d5ff" },
  { label: "Gray", value: "#e2e8f0" },
];

/**
 * Compress an image file to a lightweight web-friendly JPEG data URL.
 * Email clients and backend SMTP servers reject large 2MB-5MB base64 strings.
 * This resizes down to max 800px width and ~35KB-50KB size so it sends cleanly.
 */
function compressImageForEmail(file: File, maxWidth = 800, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Draw crisp white background for email compatibility
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to optimized JPEG data URL
        const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(compressedDataUrl);
      };
      img.onerror = () => resolve(e.target?.result as string);
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Format and indent HTML string cleanly for the source code editor
 */
function beautifyHtml(raw: string): string {
  if (!raw) return "";
  let formatted = "";
  let indent = 0;
  const tab = "  ";

  // Normalize spacing around tags
  const normalized = raw
    .replace(/>\s*</g, "><")
    .replace(/(<[^\/>]+>)/g, "\n$1\n")
    .replace(/(<\/[^>]+>)/g, "\n$1\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  for (const token of normalized) {
    if (token.startsWith("</")) {
      indent = Math.max(0, indent - 1);
      formatted += tab.repeat(indent) + token + "\n";
    } else if (
      token.startsWith("<") &&
      !token.startsWith("<!") &&
      !token.endsWith("/>") &&
      !token.match(/^<(img|hr|br|input|meta|link)/i)
    ) {
      formatted += tab.repeat(indent) + token + "\n";
      indent++;
    } else {
      formatted += tab.repeat(indent) + token + "\n";
    }
  }

  return formatted.trim();
}

/**
 * Clean redundant empty tags and formatting (like wysiwyghtml.com cleanup)
 */
function cleanUpHtml(raw: string): string {
  if (!raw) return "";
  const cleaned = raw
    // Remove empty paragraphs/divs/spans that contain nothing or only &nbsp;
    .replace(/<(p|div|span|h[1-6]|b|i|u|strong|em)[^>]*>\s*(?:&nbsp;|\s)*<\/\1>/gi, "")
    // Collapse 3+ breaks into two
    .replace(/(<br\s*\/?>\s*){3,}/gi, "<br /><br />")
    .trim();
  return beautifyHtml(cleaned);
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);
}

/**
 * Enhanced WYSIWYG HTML editor inspired by https://wysiwyghtml.com/
 * Features:
 * - Dual-view layout (Visual, Split side-by-side, HTML Code)
 * - Full image support: URL, upload, auto-compression, clipboard paste, drag & drop
 * - Image Link Manager: Click any image (uploaded or pasted) to add/edit/remove clickable destination URL
 * - Formatting: headings, bold, italic, underline, strikethrough, sub/sup, clean format
 * - Colors: text color & background highlight
 * - Lists, indentation, alignments, blockquotes, horizontal rules
 * - Responsive tables for emails
 * - Clean HTML / Beautify utility
 * - Fullscreen mode
 */
export const HtmlEditor = ({
  value,
  onChange,
  placeholder = "Write your HTML message here...",
  minHeight = 220,
  className,
  onUploadImage,
}: HtmlEditorProps) => {
  const { toast } = useToast();
  const visualRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("visual");
  const [fullscreen, setFullscreen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [copied, setCopied] = useState(false);

  // Stored cursor range when opening dialogs
  const savedRangeRef = useRef<Range | null>(null);

  // Insert Image modal state
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageTab, setImageTab] = useState<"url" | "upload">("url");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageWidth, setImageWidth] = useState("100%");
  const [imageAlign, setImageAlign] = useState<"center" | "left" | "right">("center");
  const [imageLink, setImageLink] = useState("");
  const [uploadedImageData, setUploadedImageData] = useState<string | null>(null);
  const [uploadedImageName, setUploadedImageName] = useState<string>("");
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Selected image state & controls (when clicking any image in the visual editor)
  const [selectedImageEl, setSelectedImageEl] = useState<HTMLImageElement | null>(null);
  const [selectedImageHref, setSelectedImageHref] = useState<string>("");

  // Image Link Dialog state (dedicated modal to set or edit URL on any clicked image)
  const [imageLinkDialogOpen, setImageLinkDialogOpen] = useState(false);
  const [targetImageLinkUrl, setTargetImageLinkUrl] = useState("");
  const [targetImageLinkNewTab, setTargetImageLinkNewTab] = useState(true);

  // Image Source Edit Dialog state (to view or change the image source URL)
  const [imageSrcDialogOpen, setImageSrcDialogOpen] = useState(false);
  const [targetImageSrcUrl, setTargetImageSrcUrl] = useState("");

  // General Text Link dialog state
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkNewTab, setLinkNewTab] = useState(true);

  // Table dialog state
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableHasHeader, setTableHasHeader] = useState(true);

  // Custom Colors
  const [customTextColor, setCustomTextColor] = useState("#2563eb");
  const [customBgColor, setCustomBgColor] = useState("#fef08a");

  // Keep DOM in sync only when incoming value differs
  useEffect(() => {
    if (visualRef.current && visualRef.current.innerHTML !== value) {
      visualRef.current.innerHTML = value || "";
    }
  }, [value]);

  // Save selection before opening any dialog
  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (visualRef.current && visualRef.current.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
        return;
      }
    }
    savedRangeRef.current = null;
  }, []);

  // Restore selection
  const restoreSelection = useCallback(() => {
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    } else if (visualRef.current) {
      visualRef.current.focus();
    }
  }, []);

  // Execute standard execCommand
  const exec = useCallback(
    (command: string, arg?: string) => {
      document.execCommand(command, false, arg);
      if (visualRef.current) {
        onChange(visualRef.current.innerHTML);
      }
      visualRef.current?.focus();
    },
    [onChange]
  );

  // Insert arbitrary HTML fragment at current selection
  const insertHtmlAtSelection = useCallback(
    (html: string) => {
      restoreSelection();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        let range = sel.getRangeAt(0);
        if (visualRef.current && visualRef.current.contains(range.commonAncestorContainer)) {
          range.deleteContents();
          const temp = document.createElement("div");
          temp.innerHTML = html;
          const frag = document.createDocumentFragment();
          let node: ChildNode | null = null;
          let lastNode: ChildNode | null = null;
          while ((node = temp.firstChild)) {
            lastNode = frag.appendChild(node);
          }
          range.insertNode(frag);
          if (lastNode) {
            range = range.cloneRange();
            range.setStartAfter(lastNode);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          if (visualRef.current) {
            onChange(visualRef.current.innerHTML);
          }
          return;
        }
      }
      // Fallback: append
      if (visualRef.current) {
        visualRef.current.innerHTML += html;
        onChange(visualRef.current.innerHTML);
      } else {
        onChange((value || "") + html);
      }
    },
    [onChange, restoreSelection, value]
  );

  // Handle format block (Heading / Paragraph / Quote / Pre)
  const handleFormatBlock = (tag: string) => {
    if (tag === "p") {
      exec("formatBlock", "<p>");
    } else if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      exec("formatBlock", `<${tag.toUpperCase()}>`);
    } else if (tag === "blockquote") {
      exec("formatBlock", "<blockquote>");
    } else if (tag === "pre") {
      exec("formatBlock", "<PRE>");
    }
  };

  // Open Link Modal (Smart: if an image is selected, open Image Link dialog instead!)
  const openLinkModal = () => {
    if (selectedImageEl) {
      openImageLinkModal(selectedImageEl);
      return;
    }
    saveSelection();
    const sel = window.getSelection();
    const selected = sel ? sel.toString() : "";
    setLinkText(selected);
    setLinkUrl("");
    setLinkNewTab(true);
    setLinkDialogOpen(true);
  };

  // Insert Link for text
  const handleInsertLink = () => {
    if (!linkUrl.trim()) return;
    const href =
      linkUrl.startsWith("http://") || linkUrl.startsWith("https://") || linkUrl.startsWith("mailto:")
        ? linkUrl.trim()
        : `https://${linkUrl.trim()}`;
    const text = linkText.trim() || href;
    const targetAttr = linkNewTab ? ' target="_blank" rel="noopener noreferrer"' : "";
    insertHtmlAtSelection(
      `<a href="${href}"${targetAttr} style="color: #2563eb; text-decoration: underline;">${text}</a>`
    );
    setLinkDialogOpen(false);
  };

  // Open Image Insertion Modal
  const openImageModal = () => {
    saveSelection();
    setImageTab("url");
    setImageUrl("");
    setImageAlt("");
    setImageWidth("100%");
    setImageAlign("center");
    setImageLink("");
    setUploadedImageData(null);
    setUploadedImageName("");
    setUploadError(null);
    setIsCompressing(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setImageDialogOpen(true);
  };

  // Process selected file via presigned cloud upload (when provided) or local canvas compression
  const handleFileSelect = async (file: File) => {
    if (!isImageFile(file)) {
      toast({
        title: "Invalid file",
        description: "Please select an image file (PNG, JPG, SVG, WebP, GIF).",
        variant: "destructive",
      });
      return;
    }

    setUploadError(null);
    setUploadedImageData(null);
    setUploadedImageName("");

    try {
      setIsCompressing(true);
      const resolvedSrc = onUploadImage
        ? await onUploadImage(file)
        : await compressImageForEmail(file);

      setUploadedImageData(resolvedSrc);
      setUploadedImageName(file.name);
      if (!imageAlt) {
        setImageAlt(file.name.replace(/\.[^/.]+$/, ""));
      }
      if (onUploadImage) {
        toast({
          title: "Image uploaded",
          description: "Ready to insert into your email.",
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Could not process image. Please try again.";
      setUploadError(msg);
      toast({
        title: onUploadImage ? "Image upload failed" : "Compression failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Insert Image into Editor
  const handleInsertImage = () => {
    if (isCompressing) return;

    const src =
      imageTab === "upload" ? (uploadedImageData ?? "").trim() : imageUrl.trim();
    if (!src) {
      toast({
        title: "Image required",
        description:
          imageTab === "upload"
            ? "Please upload an image file first."
            : "Please enter a valid image URL.",
        variant: "destructive",
      });
      return;
    }

    const alt = escapeHtmlAttr(imageAlt.trim() || "Image");
    const safeSrc = escapeHtmlAttr(src);
    const maxWidthStyle = imageWidth === "100%" ? "100%" : imageWidth;
    const widthStyle = imageWidth === "100%" ? "100%" : imageWidth;

    let alignmentStyle = "display: block; margin: 12px auto; text-align: center;";
    if (imageAlign === "left") {
      alignmentStyle = "display: block; margin: 12px 16px 12px 0; text-align: left;";
    } else if (imageAlign === "right") {
      alignmentStyle = "display: block; margin: 12px 0 12px 16px; text-align: right;";
    }

    let imgHtml = `<img src="${safeSrc}" alt="${alt}" style="max-width: ${maxWidthStyle}; width: ${widthStyle}; height: auto; border-radius: 6px; display: inline-block; object-fit: contain;" />`;

    if (imageLink.trim()) {
      const rawHref = imageLink.trim();
      const href =
        rawHref.startsWith("http://") ||
        rawHref.startsWith("https://") ||
        rawHref.startsWith("mailto:")
          ? rawHref
          : `https://${rawHref}`;
      imgHtml = `<a href="${escapeHtmlAttr(href)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; text-decoration: none; cursor: pointer;">${imgHtml}</a>`;
    }

    const wrapperHtml = `<div style="${alignmentStyle}">${imgHtml}</div><p></p>`;
    insertHtmlAtSelection(wrapperHtml);
    setImageDialogOpen(false);
  };

  // Open Image Link Dialog for any selected image
  const openImageLinkModal = (img: HTMLImageElement) => {
    const parentAnchor = img.closest("a");
    const currentHref = parentAnchor ? parentAnchor.getAttribute("href") || "" : "";
    setTargetImageLinkUrl(currentHref);
    setTargetImageLinkNewTab(parentAnchor ? parentAnchor.target === "_blank" : true);
    setImageLinkDialogOpen(true);
  };

  // Save Link on the selected image (Dynamic URL, no hardcoding!)
  const handleSaveImageLink = () => {
    if (!selectedImageEl) return;
    const url = targetImageLinkUrl.trim();
    if (!url) {
      // If URL is empty, remove link
      handleRemoveImageLink();
      setImageLinkDialogOpen(false);
      return;
    }

    const formattedUrl =
      url.startsWith("http://") || url.startsWith("https://") || url.startsWith("mailto:")
        ? url
        : `https://${url}`;

    const parentAnchor = selectedImageEl.closest("a");
    if (parentAnchor) {
      // Update existing anchor
      parentAnchor.href = formattedUrl;
      if (targetImageLinkNewTab) {
        parentAnchor.target = "_blank";
        parentAnchor.rel = "noopener noreferrer";
      } else {
        parentAnchor.removeAttribute("target");
        parentAnchor.removeAttribute("rel");
      }
      setSelectedImageHref(formattedUrl);
    } else {
      // Wrap image in a new anchor tag
      const a = document.createElement("a");
      a.href = formattedUrl;
      if (targetImageLinkNewTab) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      a.style.display = "inline-block";
      a.style.textDecoration = "none";
      a.style.cursor = "pointer";

      const parent = selectedImageEl.parentNode;
      if (parent) {
        parent.insertBefore(a, selectedImageEl);
        a.appendChild(selectedImageEl);
      }
      setSelectedImageHref(formattedUrl);
    }

    if (visualRef.current) {
      onChange(visualRef.current.innerHTML);
    }
    setImageLinkDialogOpen(false);
    toast({ title: "Image link set successfully", description: formattedUrl });
  };

  // Remove Link from selected image
  const handleRemoveImageLink = () => {
    if (!selectedImageEl) return;
    const parentAnchor = selectedImageEl.closest("a");
    if (parentAnchor && parentAnchor.parentNode) {
      parentAnchor.parentNode.insertBefore(selectedImageEl, parentAnchor);
      parentAnchor.remove();
      setSelectedImageHref("");
      if (visualRef.current) {
        onChange(visualRef.current.innerHTML);
      }
      toast({ title: "Image link removed" });
    }
  };

  // Open Image Source Dialog
  const openImageSrcModal = () => {
    if (!selectedImageEl) return;
    setTargetImageSrcUrl(selectedImageEl.getAttribute("src") || "");
    setImageSrcDialogOpen(true);
  };

  // Save new Image Source URL
  const handleSaveImageSrc = () => {
    if (!selectedImageEl || !targetImageSrcUrl.trim()) return;
    selectedImageEl.setAttribute("src", targetImageSrcUrl.trim());
    if (visualRef.current) {
      onChange(visualRef.current.innerHTML);
    }
    setImageSrcDialogOpen(false);
    toast({ title: "Image source updated" });
  };

  // Insert Table
  const handleInsertTable = () => {
    const r = Math.max(1, Math.min(tableRows, 15));
    const c = Math.max(1, Math.min(tableCols, 10));

    let html = `<table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px; border: 1px solid #e2e8f0;">`;
    if (tableHasHeader) {
      html += `<thead><tr style="background-color: #f8fafc;">`;
      for (let j = 1; j <= c; j++) {
        html += `<th style="border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; font-weight: 600;">Header ${j}</th>`;
      }
      html += `</tr></thead>`;
    }
    html += `<tbody>`;
    for (let i = 1; i <= r; i++) {
      html += `<tr>`;
      for (let j = 1; j <= c; j++) {
        html += `<td style="border: 1px solid #e2e8f0; padding: 8px 12px;">Data ${i}-${j}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table><p></p>`;

    insertHtmlAtSelection(html);
    setTableDialogOpen(false);
  };

  // Shared helper for clipboard paste and drag-and-drop image insertion
  const insertDirectImageFile = async (file: File, action: "pasted" | "dropped") => {
    saveSelection();
    const fallbackAlt = action === "pasted" ? "Pasted image" : file.name;

    if (onUploadImage) {
      toast({ title: "Uploading image...", description: file.name || "Please wait" });
      try {
        const hostedUrl = await onUploadImage(file);
        insertHtmlAtSelection(
          `<div style="text-align: center; margin: 12px 0;"><img src="${escapeHtmlAttr(hostedUrl)}" alt="${escapeHtmlAttr(fallbackAlt)}" style="max-width: 100%; height: auto; border-radius: 6px; display: inline-block;" /></div><p></p>`
        );
        toast({ title: "Image uploaded and inserted" });
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : "Could not upload image.";
        toast({
          title: "Image upload failed",
          description: msg,
          variant: "destructive",
        });
      }
      return;
    }

    try {
      const optimizedDataUrl = await compressImageForEmail(file);
      insertHtmlAtSelection(
        `<div style="text-align: center; margin: 12px 0;"><img src="${optimizedDataUrl}" alt="${escapeHtmlAttr(fallbackAlt)}" style="max-width: 100%; height: auto; border-radius: 6px; display: inline-block;" /></div><p></p>`
      );
      toast({
        title:
          action === "pasted"
            ? "Image pasted and optimized for email"
            : "Image dropped and optimized for email",
      });
    } catch {
      const reader = new FileReader();
      reader.onload = (loadEv) => {
        const dataUrl = loadEv.target?.result as string;
        insertHtmlAtSelection(
          `<div style="text-align: center; margin: 12px 0;"><img src="${dataUrl}" alt="${escapeHtmlAttr(fallbackAlt)}" style="max-width: 100%; height: auto; border-radius: 6px; display: inline-block;" /></div><p></p>`
        );
      };
      reader.readAsDataURL(file);
    }
  };

  // Clipboard Paste handler (supports direct screenshot / image paste)
  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          e.preventDefault();
          const file = items[i].getAsFile();
          if (file) {
            await insertDirectImageFile(file, "pasted");
            return;
          }
        }
      }
    }
  };

  // Drag and Drop handler for local image files
  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const files = e.dataTransfer.files;
    if (files && files.length > 0 && isImageFile(files[0])) {
      e.preventDefault();
      await insertDirectImageFile(files[0], "dropped");
    }
  };

  // Click handler to inspect image and show selected image controls
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target && target.tagName === "IMG") {
      const img = target as HTMLImageElement;
      setSelectedImageEl(img);
      const parentAnchor = img.closest("a");
      setSelectedImageHref(parentAnchor ? parentAnchor.getAttribute("href") || "" : "");
    } else {
      setSelectedImageEl(null);
      setSelectedImageHref("");
    }
  };

  // Double click on image directly opens the Link dialog
  const handleEditorDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target && target.tagName === "IMG") {
      const img = target as HTMLImageElement;
      setSelectedImageEl(img);
      openImageLinkModal(img);
    }
  };

  // Update selected image styling
  const updateSelectedImage = (styles: Partial<CSSStyleDeclaration>) => {
    if (!selectedImageEl) return;
    Object.assign(selectedImageEl.style, styles);
    if (visualRef.current) {
      onChange(visualRef.current.innerHTML);
    }
  };

  // Delete selected image
  const deleteSelectedImage = () => {
    if (!selectedImageEl) return;
    const parentAnchor = selectedImageEl.closest("a");
    if (parentAnchor && parentAnchor.parentNode) {
      parentAnchor.remove();
    } else {
      selectedImageEl.remove();
    }
    setSelectedImageEl(null);
    setSelectedImageHref("");
    if (visualRef.current) {
      onChange(visualRef.current.innerHTML);
    }
    toast({ title: "Image removed" });
  };

  // Clean HTML
  const handleCleanHtml = () => {
    const cleaned = cleanUpHtml(value);
    onChange(cleaned);
    if (visualRef.current) {
      visualRef.current.innerHTML = cleaned;
    }
    toast({ title: "HTML cleaned & formatted" });
  };

  // Copy HTML to clipboard
  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "HTML copied to clipboard" });
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          "rounded-xl border border-input bg-card shadow-sm transition-all duration-200 overflow-hidden flex flex-col",
          focused && "ring-2 ring-primary/20 border-primary",
          fullscreen && "fixed inset-3 z-50 rounded-xl border-2 border-primary shadow-2xl bg-background",
          className
        )}
      >
        {/* Top Header Bar: View Mode Switcher, Clean, Copy, Fullscreen */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-foreground tracking-tight flex items-center gap-1.5 mr-1">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" />
              EDVANZ EDITOR
            </span>

            <div className="inline-flex rounded-lg border border-border bg-background/80 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("visual")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                  viewMode === "visual"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="h-3 w-3" />
                <span>Visual</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                  viewMode === "split"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                title="Split Side-by-Side View (like wysiwyghtml.com)"
              >
                <Columns2 className="h-3 w-3" />
                <span>Split</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("code")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                  viewMode === "code"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <FileCode className="h-3 w-3" />
                <span>HTML Code</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCleanHtml}
              className="h-7 text-xs text-muted-foreground hover:text-foreground"
              title="Clean empty tags, redundant spaces and format HTML"
            >
              <Sparkles className="mr-1 h-3 w-3 text-amber-500" />
              Clean HTML
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopyHtml}
              className="h-7 text-xs text-muted-foreground hover:text-foreground"
              title="Copy raw HTML to clipboard"
            >
              {copied ? <Check className="mr-1 h-3 w-3 text-green-500" /> : <Copy className="mr-1 h-3 w-3" />}
              {copied ? "Copied" : "Copy HTML"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setFullscreen((s) => !s)}
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              title={fullscreen ? "Minimize" : "Fullscreen"}
            >
              {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>

        {/* Toolbar: Formatting, Insertion, Headings, Colors */}
        {(viewMode === "visual" || viewMode === "split") && (
          <div className="flex flex-wrap items-center gap-1 border-b border-border bg-card px-2.5 py-1.5">
            {/* History */}
            <ToolbarButton icon={Undo} label="Undo (Ctrl+Z)" onClick={() => exec("undo")} />
            <ToolbarButton icon={Redo} label="Redo (Ctrl+Y)" onClick={() => exec("redo")} />

            <ToolbarDivider />

            {/* Paragraph / Headings dropdown */}
            <Select onValueChange={handleFormatBlock} defaultValue="p">
              <SelectTrigger className="h-7 w-28 text-xs border-muted font-medium bg-muted/30">
                <SelectValue placeholder="Style" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="p">Paragraph</SelectItem>
                <SelectItem value="h1">Heading 1</SelectItem>
                <SelectItem value="h2">Heading 2</SelectItem>
                <SelectItem value="h3">Heading 3</SelectItem>
                <SelectItem value="h4">Heading 4</SelectItem>
                <SelectItem value="blockquote">Quote</SelectItem>
                <SelectItem value="pre">Code Block</SelectItem>
              </SelectContent>
            </Select>

            <ToolbarDivider />

            {/* Typography */}
            <ToolbarButton icon={Bold} label="Bold (Ctrl+B)" onClick={() => exec("bold")} />
            <ToolbarButton icon={Italic} label="Italic (Ctrl+I)" onClick={() => exec("italic")} />
            <ToolbarButton icon={Underline} label="Underline (Ctrl+U)" onClick={() => exec("underline")} />
            <ToolbarButton icon={Strikethrough} label="Strikethrough" onClick={() => exec("strikeThrough")} />
            <ToolbarButton icon={Subscript} label="Subscript" onClick={() => exec("subscript")} />
            <ToolbarButton icon={Superscript} label="Superscript" onClick={() => exec("superscript")} />
            <ToolbarButton icon={Eraser} label="Clear Formatting" onClick={() => exec("removeFormat")} />

            <ToolbarDivider />

            {/* Text Color Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  title="Text Color"
                >
                  <Palette className="h-3.5 w-3.5 text-primary" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-2.5" align="start">
                <p className="mb-2 text-xs font-semibold text-foreground">Text Color</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {TEXT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => exec("foreColor", c.value)}
                      className="h-6 w-6 rounded border border-border transition hover:scale-110"
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex items-center gap-2 pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground">Custom:</span>
                  <input
                    type="color"
                    value={customTextColor}
                    onChange={(e) => {
                      setCustomTextColor(e.target.value);
                      exec("foreColor", e.target.value);
                    }}
                    className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                  />
                </div>
              </PopoverContent>
            </Popover>

            {/* Highlight Background Color Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  title="Highlight Background Color"
                >
                  <Highlighter className="h-3.5 w-3.5 text-amber-500" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-2.5" align="start">
                <p className="mb-2 text-xs font-semibold text-foreground">Highlight Color</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => exec("hiliteColor", c.value)}
                      className="h-6 w-8 rounded border border-border text-[10px] transition hover:scale-105 flex items-center justify-center font-medium"
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    >
                      {c.label === "None" ? "X" : ""}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex items-center gap-2 pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground">Custom:</span>
                  <input
                    type="color"
                    value={customBgColor}
                    onChange={(e) => {
                      setCustomBgColor(e.target.value);
                      exec("hiliteColor", e.target.value);
                    }}
                    className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                  />
                </div>
              </PopoverContent>
            </Popover>

            <ToolbarDivider />

            {/* Alignment */}
            <ToolbarButton icon={AlignLeft} label="Align Left" onClick={() => exec("justifyLeft")} />
            <ToolbarButton icon={AlignCenter} label="Align Center" onClick={() => exec("justifyCenter")} />
            <ToolbarButton icon={AlignRight} label="Align Right" onClick={() => exec("justifyRight")} />
            <ToolbarButton icon={AlignJustify} label="Justify" onClick={() => exec("justifyFull")} />

            <ToolbarDivider />

            {/* Lists & Indent */}
            <ToolbarButton icon={List} label="Bulleted List" onClick={() => exec("insertUnorderedList")} />
            <ToolbarButton icon={ListOrdered} label="Numbered List" onClick={() => exec("insertOrderedList")} />
            <ToolbarButton icon={Outdent} label="Decrease Indent" onClick={() => exec("outdent")} />
            <ToolbarButton icon={Indent} label="Increase Indent" onClick={() => exec("indent")} />

            <ToolbarDivider />

            {/* Links */}
            <ToolbarButton icon={LinkIcon} label="Insert Link (or Link Image)" onClick={openLinkModal} />
            <ToolbarButton icon={Unlink} label="Remove Link" onClick={() => exec("unlink")} />

            {/* Core Feature: Insert Image */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openImageModal}
              className="h-7 gap-1 px-2.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/10 shadow-xs"
              title="Insert Image (Upload file or URL)"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Image</span>
            </Button>

            {/* Insert Table */}
            <ToolbarButton icon={TableIcon} label="Insert Table" onClick={() => setTableDialogOpen(true)} />

            {/* Horizontal Line */}
            <ToolbarButton icon={Minus} label="Horizontal Divider" onClick={() => exec("insertHorizontalRule")} />
          </div>
        )}

        {/* =========================================================================
            SELECTED IMAGE FLOATING HELPER BAR (Appears when ANY image is clicked)
           ========================================================================= */}
        {selectedImageEl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/40 bg-primary/10 px-3 py-2 text-xs shadow-xs animate-in fade-in-50 duration-150">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-primary flex items-center gap-1">
                <ImageIcon className="h-3.5 w-3.5" /> Selected Image:
              </span>

              {/* LINK STATUS & BUTTON (Primary Requirement from User) */}
              {selectedImageHref ? (
                <div className="flex items-center gap-1.5 rounded-md border border-primary/30 bg-background/90 px-2 py-0.5">
                  <span className="text-[11px] text-muted-foreground">🔗 Link:</span>
                  <a
                    href={selectedImageHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="max-w-[140px] truncate font-medium text-primary underline hover:text-primary/80 text-[11px]"
                    title={selectedImageHref}
                  >
                    {selectedImageHref}
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 px-1 text-[11px] text-primary"
                    onClick={() => openImageLinkModal(selectedImageEl)}
                    title="Change Destination Link"
                  >
                    <Edit3 className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-5 px-1 text-[11px] text-muted-foreground hover:text-destructive"
                    onClick={handleRemoveImageLink}
                    title="Remove Link"
                  >
                    <Unlink className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  className="h-6 px-2.5 text-[11px] font-semibold gap-1 bg-primary text-primary-foreground shadow-xs hover:bg-primary/90"
                  onClick={() => openImageLinkModal(selectedImageEl)}
                  title="Make this image clickable by adding a URL"
                >
                  <LinkIcon className="h-3 w-3" />
                  <span>Set Click URL / Link</span>
                </Button>
              )}

              <span className="h-3.5 w-px bg-border mx-0.5" />

              {/* Alignments */}
              <div className="flex items-center gap-0.5 rounded-md border border-border bg-background/80 p-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px]"
                  onClick={() => updateSelectedImage({ display: "block", margin: "12px auto", textAlign: "center" })}
                >
                  Center
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px]"
                  onClick={() => updateSelectedImage({ display: "block", margin: "12px 16px 12px 0", float: "none" })}
                >
                  Left
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px]"
                  onClick={() => updateSelectedImage({ display: "block", margin: "12px 0 12px 16px", float: "none" })}
                >
                  Right
                </Button>
              </div>

              {/* Resize */}
              <div className="flex items-center gap-0.5 rounded-md border border-border bg-background/80 p-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-[10px]"
                  onClick={() => updateSelectedImage({ width: "25%", maxWidth: "25%" })}
                >
                  25%
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-[10px]"
                  onClick={() => updateSelectedImage({ width: "50%", maxWidth: "50%" })}
                >
                  50%
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-[10px]"
                  onClick={() => updateSelectedImage({ width: "75%", maxWidth: "75%" })}
                >
                  75%
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1 text-[10px]"
                  onClick={() => updateSelectedImage({ width: "100%", maxWidth: "100%" })}
                >
                  100%
                </Button>
              </div>

              {/* View / Change Image Source URL */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[11px] gap-1 bg-background"
                onClick={openImageSrcModal}
                title="Change Image Source URL"
              >
                <Globe className="h-3 w-3" />
                <span>Image Source</span>
              </Button>
            </div>

            <div className="flex items-center gap-1 ml-auto">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={deleteSelectedImage}
                title="Delete Image"
              >
                <Trash2 className="h-3 w-3 mr-1" /> Delete
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSelectedImageEl(null);
                  setSelectedImageHref("");
                }}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>
        )}

        {/* Editor Body: Visual / Split / Code */}
        <div className={cn("flex-1 min-h-0", fullscreen && "h-full")}>
          {viewMode === "visual" && (
            <div
              ref={visualRef}
              contentEditable
              role="textbox"
              aria-multiline="true"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onInput={(e) => onChange((e.target as HTMLDivElement).innerHTML)}
              onPaste={handlePaste}
              onDrop={handleDrop}
              onClick={handleEditorClick}
              onDoubleClick={handleEditorDoubleClick}
              data-placeholder={placeholder}
              className={cn(
                "prose prose-sm max-w-none px-4 py-3 focus:outline-none text-sm text-foreground break-words [overflow-wrap:anywhere] [word-break:break-word] max-w-full min-w-0 overflow-y-auto",
                "[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:my-3",
                "[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:my-2.5",
                "[&_h3]:text-lg [&_h3]:font-medium [&_h3]:my-2",
                "[&_p]:my-2 leading-relaxed",
                "[&_a]:text-primary [&_a]:underline font-normal",
                "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2",
                "[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2",
                "[&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:my-2",
                "[&_pre]:bg-muted [&_pre]:p-2.5 [&_pre]:rounded-md [&_pre]:font-mono [&_pre]:text-xs [&_pre]:my-2",
                "[&_hr]:my-4 [&_hr]:border-border",
                "[&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-md [&_img]:inline-block [&_img]:cursor-pointer hover:[&_img]:ring-2 hover:[&_img]:ring-primary/80 transition-all",
                "[&_a_img]:hover:ring-primary [&_a_img]:cursor-pointer",
                "[&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_th]:bg-muted/40 [&_td]:border [&_td]:border-border [&_td]:p-2",
                "empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground"
              )}
              style={{ minHeight: fullscreen ? "calc(100vh - 120px)" : minHeight }}
              suppressContentEditableWarning
            />
          )}

          {viewMode === "code" && (
            <div className="relative h-full flex flex-col bg-muted/20">
              <textarea
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Enter raw HTML here..."
                className="w-full h-full p-4 font-mono text-xs text-foreground bg-transparent resize-y focus:outline-none focus:ring-0 leading-relaxed border-0"
                style={{ minHeight: fullscreen ? "calc(100vh - 120px)" : minHeight }}
                spellCheck={false}
              />
            </div>
          )}

          {viewMode === "split" && (
            <div
              className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border h-full"
              style={{ minHeight: fullscreen ? "calc(100vh - 120px)" : minHeight }}
            >
              {/* Left pane: Visual */}
              <div className="flex flex-col h-full bg-background">
                <div className="border-b border-border bg-muted/30 px-3 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Visual Editor
                </div>
                <div
                  ref={visualRef}
                  contentEditable
                  role="textbox"
                  aria-multiline="true"
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onInput={(e) => onChange((e.target as HTMLDivElement).innerHTML)}
                  onPaste={handlePaste}
                  onDrop={handleDrop}
                  onClick={handleEditorClick}
                  onDoubleClick={handleEditorDoubleClick}
                  data-placeholder={placeholder}
                  className={cn(
                    "flex-1 prose prose-sm max-w-none px-4 py-3 focus:outline-none text-sm text-foreground break-words [overflow-wrap:anywhere] [word-break:break-word] overflow-y-auto",
                    "[&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold",
                    "[&_img]:max-w-full [&_img]:rounded [&_img]:cursor-pointer hover:[&_img]:ring-2 hover:[&_img]:ring-primary/80 transition-all",
                    "empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground"
                  )}
                  style={{ minHeight: fullscreen ? "calc(100vh - 150px)" : minHeight }}
                  suppressContentEditableWarning
                />
              </div>

              {/* Right pane: Live HTML Code */}
              <div className="flex flex-col h-full bg-muted/15">
                <div className="border-b border-border bg-muted/30 px-3 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                  <span>HTML Source Code</span>
                  <span className="text-[10px] text-muted-foreground lowercase">live sync</span>
                </div>
                <textarea
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className="flex-1 w-full p-4 font-mono text-xs text-foreground bg-transparent resize-none focus:outline-none leading-relaxed overflow-y-auto"
                  style={{ minHeight: fullscreen ? "calc(100vh - 150px)" : minHeight }}
                  spellCheck={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer info bar */}
        <div className="flex flex-wrap items-center justify-between border-t border-border bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>
              {value.replace(/<[^>]*>/g, "").trim().split(/\s+/).filter(Boolean).length} words
            </span>
            <span>{value.length} characters</span>
            {value.includes("<img") && (
              <span className="text-primary font-medium flex items-center gap-1">
                <ImageIcon className="h-3 w-3" /> Includes Images
              </span>
            )}
          </div>
          <span className="hidden sm:inline">
            Click any image in editor to set its redirect link or resize
          </span>
        </div>
      </div>

      {/* =========================================================================
          IMAGE LINK MODAL (Set / Edit URL on ANY clicked image)
         ========================================================================= */}
      <Dialog open={imageLinkDialogOpen} onOpenChange={setImageLinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              Set Image Link (URL)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <p className="text-xs text-muted-foreground leading-relaxed">
              When students click this image in their email invitation, they will be redirected to
              this URL.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center justify-between">
                <span>Destination Web URL</span>
                {targetImageLinkUrl && (
                  <a
                    href={targetImageLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-primary hover:underline flex items-center gap-1 font-normal"
                  >
                    Test URL <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </label>
              <Input
                placeholder="https://edvanz.co/demo-class"
                value={targetImageLinkUrl}
                onChange={(e) => setTargetImageLinkUrl(e.target.value)}
                className="h-9 text-xs"
                autoFocus
              />
              <p className="text-[11px] text-muted-foreground">
                Enter any registration, demo class, or platform link (not hardcoded).
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={targetImageLinkNewTab}
                onChange={(e) => setTargetImageLinkNewTab(e.target.checked)}
                className="rounded border-border text-primary"
              />
              Open link in a new tab (_blank)
            </label>
          </div>

          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            {selectedImageHref ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  handleRemoveImageLink();
                  setImageLinkDialogOpen(false);
                }}
              >
                Remove Link
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setImageLinkDialogOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveImageLink}>
                Save Link
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          IMAGE SOURCE MODAL (View or Change the actual Image src URL)
         ========================================================================= */}
      <Dialog open={imageSrcDialogOpen} onOpenChange={setImageSrcDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              Edit Image Source URL
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <p className="text-xs text-muted-foreground">
              For 100% email deliverability across Gmail and Outlook, public image URLs
              (https://...) are recommended.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Image Source (src)</label>
              <Input
                placeholder="https://example.com/banner.jpg"
                value={targetImageSrcUrl}
                onChange={(e) => setTargetImageSrcUrl(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => setImageSrcDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveImageSrc}>
              Update Source
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          INSERT IMAGE MODAL (Upload from computer or Enter Web URL)
         ========================================================================= */}
      <Dialog
        open={imageDialogOpen}
        onOpenChange={(open) => {
          if (!isCompressing || open) setImageDialogOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-primary" />
              Insert Image
            </DialogTitle>
          </DialogHeader>

          <Tabs
            value={imageTab}
            onValueChange={(v) => setImageTab(v as "url" | "upload")}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="url" className="text-xs">
                Image Web URL (Recommended for Email)
              </TabsTrigger>
              <TabsTrigger value="upload" className="text-xs">
                Upload Image File
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: Direct URL (Gold standard for email) */}
            <TabsContent value="url" className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Image URL</label>
                <Input
                  type="url"
                  placeholder="https://edvanz.co/assets/course-flyer.png"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Paste the public link of any hosted image, flyer, or banner.
                </p>
              </div>

              {imageUrl && (
                <div className="rounded-lg border border-border p-2 bg-muted/10 max-h-40 overflow-hidden flex items-center justify-center">
                  <img
                    src={imageUrl}
                    alt="Preview"
                    className="max-h-36 max-w-full rounded object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              )}
            </TabsContent>

            {/* TAB 2: Upload from local file */}
            <TabsContent value="upload" className="space-y-4 pt-3">
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isCompressing) fileInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isCompressing) fileInputRef.current?.click();
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (isCompressing) return;
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileSelect(file);
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-center transition hover:border-primary/60 bg-muted/20",
                  isCompressing && "pointer-events-none opacity-75",
                  uploadedImageData && "border-primary bg-primary/5",
                  uploadError && "border-destructive/60 bg-destructive/5"
                )}
              >
                {isCompressing ? (
                  <>
                    <Loader2 className="h-8 w-8 text-primary animate-spin" />
                    <p className="text-xs font-semibold text-primary">
                      {onUploadImage
                        ? "Uploading image to server..."
                        : "Optimizing image for email..."}
                    </p>
                  </>
                ) : uploadedImageData ? (
                  <>
                    <Upload className="h-8 w-8 text-primary" />
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-primary">{uploadedImageName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {onUploadImage
                          ? "Uploaded to cloud storage. Click to choose another image."
                          : "Optimized for email. Click to choose another image."}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-foreground">
                        Click to upload or drag image here
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {onUploadImage
                          ? "PNG, JPG, WebP, GIF or SVG (hosted for reliable email delivery)"
                          : "Auto-compressed to email-safe size (<50KB)"}
                      </p>
                    </div>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
                }}
              />

              {uploadError && (
                <p className="text-xs text-destructive font-medium">{uploadError}</p>
              )}

              {uploadedImageData && (
                <div className="rounded-lg border border-border p-2 bg-muted/10 max-h-40 overflow-hidden flex items-center justify-center">
                  <img
                    src={uploadedImageData}
                    alt="Preview"
                    className="max-h-36 max-w-full rounded object-contain"
                  />
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* Common image attributes */}
          <div className="space-y-3 border-t border-border pt-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Alignment</label>
                <Select
                  value={imageAlign}
                  onValueChange={(v) => setImageAlign(v as "center" | "left" | "right")}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Width / Size</label>
                <Select value={imageWidth} onValueChange={setImageWidth}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="100%">100% (Responsive)</SelectItem>
                    <SelectItem value="75%">75%</SelectItem>
                    <SelectItem value="50%">50%</SelectItem>
                    <SelectItem value="350px">350px</SelectItem>
                    <SelectItem value="200px">200px</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Clickable Destination Link */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                <LinkIcon className="h-3 w-3 text-primary" />
                <span>Click Destination Link (Optional)</span>
              </label>
              <Input
                placeholder="https://edvanz.co/register"
                value={imageLink}
                onChange={(e) => setImageLink(e.target.value)}
                className="h-8 text-xs"
              />
              <p className="text-[10px] text-muted-foreground">
                When students click this image in their email, they will be taken to this link.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Alt Text (Description)</label>
              <Input
                placeholder="e.g. DevOps Engineer Course Flyer"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImageDialogOpen(false)}
              disabled={isCompressing}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleInsertImage}
              disabled={isCompressing || (imageTab === "upload" && !uploadedImageData)}
            >
              {isCompressing
                ? onUploadImage
                  ? "Uploading..."
                  : "Optimizing..."
                : "Insert Image"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          HYPERLINK MODAL (For Text)
         ========================================================================= */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              Insert Hyperlink
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">URL</label>
              <Input
                placeholder="https://edvanz.co"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Text to Display</label>
              <Input
                placeholder="Click here"
                value={linkText}
                onChange={(e) => setLinkText(e.target.value)}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={linkNewTab}
                onChange={(e) => setLinkNewTab(e.target.checked)}
                className="rounded border-border text-primary"
              />
              Open link in a new tab
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => setLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleInsertLink}>
              Insert Link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* =========================================================================
          TABLE MODAL
         ========================================================================= */}
      <Dialog open={tableDialogOpen} onOpenChange={setTableDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TableIcon className="h-5 w-5 text-primary" />
              Insert Table
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Rows</label>
                <Input
                  type="number"
                  min={1}
                  max={15}
                  value={tableRows}
                  onChange={(e) => setTableRows(parseInt(e.target.value) || 1)}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Columns</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={tableCols}
                  onChange={(e) => setTableCols(parseInt(e.target.value) || 1)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={tableHasHeader}
                onChange={(e) => setTableHasHeader(e.target.checked)}
                className="rounded border-border text-primary"
              />
              Include table header row
            </label>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => setTableDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleInsertTable}>
              Insert Table
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
};

// Simple reusable toolbar button with tooltip
const ToolbarButton = ({
  icon: Icon,
  label,
  onClick,
  active,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  active?: boolean;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        type="button"
        variant={active ? "secondary" : "ghost"}
        size="icon"
        className={cn(
          "h-7 w-7 text-muted-foreground hover:text-foreground",
          active && "bg-secondary text-secondary-foreground"
        )}
        onClick={onClick}
        aria-label={label}
      >
        <Icon className="h-3.5 w-3.5" />
      </Button>
    </TooltipTrigger>
    <TooltipContent side="bottom" className="text-[11px] px-2 py-1">
      {label}
    </TooltipContent>
  </Tooltip>
);

const ToolbarDivider = () => <span className="mx-0.5 h-4 w-px bg-border/80" />;

export default HtmlEditor;