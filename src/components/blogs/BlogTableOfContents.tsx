import React, { useState, useEffect } from "react";
import type { BlogTableOfContentsItem } from "@/types/blogs.types";

interface BlogTableOfContentsProps {
  items?: BlogTableOfContentsItem[];
  className?: string;
  horizontal?: boolean;
}

/**
 * BlogTableOfContents for EDVANZ.
 * Matches the approved EDVANZ Figma visual reference:
 * - Eyebrow: "IN THIS STORY"
 * - Clean numbered horizontal / vertical item list
 * - Active scroll tracking via IntersectionObserver
 * - Smooth anchor scrolling
 */
export const BlogTableOfContents: React.FC<BlogTableOfContentsProps> = ({
  items,
  className = "",
  horizontal = true,
}) => {
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (!items || items.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      {
        rootMargin: "-20% 0% -60% 0%",
        threshold: 0,
      }
    );

    items.forEach((item) => {
      const el = document.getElementById(item.anchor);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [items]);

  if (!items || items.length === 0) {
    return null;
  }

  const handleScrollToAnchor = (
    e: React.MouseEvent<HTMLAnchorElement>,
    anchor: string
  ) => {
    e.preventDefault();
    const target = document.getElementById(anchor);
    if (target) {
      const yOffset = -90;
      const y = target.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveId(anchor);
      window.history.pushState(null, "", `#${anchor}`);
    }
  };

  if (!horizontal) {
    // Vertical layout: used as the sticky sidebar on the blog detail page
    return (
      <nav aria-label="Table of contents" className={className}>
        <span className="block text-[11px] font-bold tracking-[1.8px] uppercase text-slate-500">
          In this story
        </span>

        <ol className="mt-4 border-l border-slate-200">
          {items.map((item, index) => {
            const isActive = activeId === item.anchor;
            const displayNum = item.number || String(index + 1).padStart(2, "0");

            return (
              <li key={item.anchor || index} className="m-0">
                <a
                  href={`#${item.anchor}`}
                  onClick={(e) => handleScrollToAnchor(e, item.anchor)}
                  aria-current={isActive ? "true" : undefined}
                  className={`-ml-px flex gap-3 border-l-2 py-2 pl-4 pr-1 text-[13.5px] leading-[1.45] transition-colors duration-200 ${
                    isActive
                      ? "border-[#2563EB] text-[#0F172A] font-semibold"
                      : "border-transparent text-slate-500 font-medium hover:border-slate-300 hover:text-[#0F172A]"
                  }`}
                >
                  <span
                    className={`shrink-0 tabular-nums text-[12px] font-bold pt-px ${
                      isActive ? "text-[#2563EB]" : "text-slate-400"
                    }`}
                  >
                    {displayNum}
                  </span>
                  <span>{item.title}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    );
  }

  return (
    <nav aria-label="Table of contents" className={className}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 flex-wrap">
        <span className="text-[11px] sm:text-[11.5px] font-bold tracking-[1.5px] uppercase text-slate-500 whitespace-nowrap">
          IN THIS STORY
        </span>

        <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-2.5 sm:gap-5">
          {items.map((item, index) => {
            const isActive = activeId === item.anchor;
            const displayNum = item.number || String(index + 1).padStart(2, "0");

            return (
              <a
                key={item.anchor || index}
                href={`#${item.anchor}`}
                onClick={(e) => handleScrollToAnchor(e, item.anchor)}
                className={`text-[12.5px] sm:text-[13px] transition-colors duration-200 ${
                  isActive
                    ? "text-[#2563EB] font-bold"
                    : "text-slate-600 font-medium hover:text-[#2563EB]"
                }`}
              >
                <span className="text-slate-400 mr-1 font-normal">
                  {displayNum} /
                </span>
                <span>{item.title}</span>
              </a>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default BlogTableOfContents;
