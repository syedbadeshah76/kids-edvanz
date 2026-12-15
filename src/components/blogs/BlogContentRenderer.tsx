import React, { useMemo } from "react";
import type { BlogContent } from "@/types/blogs.types";
import { sanitizeBlogHtml, cleanHeadingTitle } from "./blog-utils";
import "./blog-content.css";

interface BlogContentRendererProps {
  content?: BlogContent | string;
  className?: string;
}

/**
 * Enhances sanitized raw HTML from WordPress to match the EDVANZ design:
 * - Numbered section headings in Edvanz Royal Blue (01, 02, etc.)
 * - Subtle divider lines between major sections
 * - Exact heading IDs matching table of contents anchors
 * - Bold-only paragraphs marked as lead-ins so they can be styled as sub-headings
 *
 * All visual styling lives in ./blog-content.css (scoped to `.blog-content`).
 */
function enhanceHtmlWithFigmaStyling(rawHtml: string): string {
  if (!rawHtml) return "";
  const sanitized = sanitizeBlogHtml(rawHtml);

  let headingCount = 0;
  // Match <h2> and <h3> tags
  const headingRegex = /<(h[23])(\s+[^>]*)?>(.*?)<\/\1>/gis;

  const withHeadings = sanitized.replace(headingRegex, (match, tag, attrs = "", innerContent) => {
    const plainText = innerContent.replace(/<[^>]+>/g, " ").trim();
    if (!plainText) return match;

    headingCount++;
    const sectionNumber = String(headingCount).padStart(2, "0");
    const cleanTitle = cleanHeadingTitle(plainText);

    // Extract existing id if present in attrs
    const idMatch = attrs.match(/id=["']([^"']+)["']/i);
    const existingId = idMatch ? idMatch[1] : `section-${headingCount}`;

    const isFirst = headingCount === 1;
    const dividerHtml = !isFirst
      ? '<div class="blog-section-divider" aria-hidden="true"></div>'
      : "";

    return `${dividerHtml}<div id="${existingId}" class="blog-section-heading"><span class="blog-section-number" aria-hidden="true">${sectionNumber}</span><${tag}>${cleanTitle}</${tag}></div>`;
  });

  // Presentation only: paragraphs whose entire content is bold text
  // (e.g. "<p><strong>The Vision Behind Edvanz</strong>&nbsp;</p>") get a marker attribute.
  return withHeadings.replace(
    /<p(\s[^>]*)?>\s*<(strong|b)>([^<]+)<\/\2>(?:\s|&nbsp;|\u00a0)*<\/p>/gi,
    (_match, attrs = "", tag, text) => `<p${attrs} data-lead-in="true"><${tag}>${text}</${tag}></p>`
  );
}

export const BlogContentRenderer: React.FC<BlogContentRendererProps> = ({
  content,
  className = "",
}) => {
  const processedHtml = useMemo(() => {
    if (!content) return "";
    const raw = typeof content === "string" ? content : content.html || "";
    return enhanceHtmlWithFigmaStyling(raw);
  }, [content]);

  if (!processedHtml) {
    return (
      <div className="py-12 text-center text-slate-400 text-sm italic">
        Article content will be published shortly.
      </div>
    );
  }

  return (
    <div
      className={`blog-content ${className}`}
      dangerouslySetInnerHTML={{ __html: processedHtml }}
    />
  );
};

export default BlogContentRenderer;
