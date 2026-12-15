import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, AlertCircle, CalendarDays, Clock3 } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { blogsService } from "@/services/blogs.service";
import type { BlogDetail as IBlogDetail } from "@/types/blogs.types";
import { BlogTableOfContents } from "@/components/blogs/BlogTableOfContents";
import { BlogContentRenderer } from "@/components/blogs/BlogContentRenderer";
import { BlogShareButtons } from "@/components/blogs/BlogShareButtons";
import { BlogRelatedSection } from "@/components/blogs/BlogRelatedSection";
import { BlogCTASection } from "@/components/blogs/BlogCTASection";
import {
  formatBlogDate,
  calculateReadingTime,
  splitHeroTitle,
  resolvePublicAuthorName,
} from "@/components/blogs/blog-utils";
import { usePageMeta } from "@/lib/use-page-meta";

export const BlogDetail: React.FC = () => {
  const { slug = "" } = useParams<{ slug: string }>();

  const [blog, setBlog] = useState<IBlogDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    blogsService
      .getBlogBySlug(slug)
      .then((data) => {
        if (isMounted) {
          setBlog(data);
        }
      })
      .catch((err: any) => {
        if (isMounted) {
          console.error("Error loading blog details:", err);
          setError(err?.message || "Blog article could not be found.");
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const seoTitle = blog?.seo?.title || (blog?.title ? `${blog.title} | Edvanz` : "Edvanz Blog");
  const seoDesc = blog?.seo?.description || blog?.excerpt || "";

  usePageMeta({
    title: seoTitle,
    description: seoDesc,
    path: `/blogs/${slug}`,
    keywords: blog?.seo?.focusKeyword,
    schema: blog
      ? {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: blog.title,
          description: seoDesc,
          image: blog.featuredImage?.url ? [blog.featuredImage.url] : [],
          datePublished: blog.date,
          dateModified: blog.modified || blog.date,
          author: {
            "@type": "Person",
            name: blog.author?.name?.trim()
              ? resolvePublicAuthorName(blog.author.name, blog.author.slug)
              : "Edvanz Team",
          },
          publisher: {
            "@type": "Organization",
            name: "Edvanz",
            url: "https://edvanz.co",
          },
        }
      : undefined,
  });

  const dateFormatted = formatBlogDate(blog?.date);
  const readingTime = blog ? calculateReadingTime(blog.content?.html || blog.excerpt) : 1;
  const authorName = blog?.author?.name?.trim()
    ? resolvePublicAuthorName(blog.author.name, blog.author.slug)
    : "Edvanz Editorial";
  const { primary: titlePrimary, highlight: titleHighlight } = splitHeroTitle(blog?.title || "");
  const primaryCategory = blog?.categories?.[0]?.name || "DIGITAL LEARNING";

  // Display-only helpers (no effect on data or behaviour)
  const categoryLabel = /^uncategori[sz]ed$/i.test(primaryCategory.trim())
    ? "Digital Learning"
    : primaryCategory;
  const authorInitials =
    authorName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "E";
  const hasToc = !!(blog?.tableOfContents && blog.tableOfContents.length > 0);
  const hasFeaturedImage = !!blog?.featuredImage?.url;

  return (
    <MainLayout>
      <div className="w-full bg-white min-h-screen text-[#0F172A]">
        {/* Loading Skeleton */}
        {isLoading && (
          <div className="w-full" aria-busy="true" aria-live="polite">
            <div className="w-full bg-[#060C18] pt-12 pb-40">
              <div className="max-w-[1140px] mx-auto px-5 sm:px-8 animate-pulse">
                <div className="h-3 w-40 rounded-full bg-white/10" />
                <div className="mt-8 h-6 w-32 rounded-full bg-white/10" />
                <div className="mt-6 h-12 w-full max-w-[820px] rounded-xl bg-white/10" />
                <div className="mt-3 h-12 w-2/3 max-w-[560px] rounded-xl bg-white/10" />
                <div className="mt-8 h-4 w-1/2 max-w-[420px] rounded-full bg-white/10" />
              </div>
            </div>
            <div className="max-w-[1140px] mx-auto px-5 sm:px-8 -mt-28 animate-pulse">
              <div className="aspect-[16/8] w-full rounded-3xl bg-slate-200" />
              <div className="mt-14 max-w-[720px] lg:ml-auto space-y-4">
                <div className="h-4 w-full rounded-full bg-slate-100" />
                <div className="h-4 w-11/12 rounded-full bg-slate-100" />
                <div className="h-4 w-4/5 rounded-full bg-slate-100" />
              </div>
            </div>
          </div>
        )}

        {/* Error / Not Found State */}
        {!isLoading && (error || !blog) && (
          <div className="max-w-xl mx-auto px-5 py-24 sm:py-32 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600 mb-6 ring-8 ring-red-50/50">
              <AlertCircle className="h-7 w-7" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] mb-3">
              Article Not Found
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-500 mb-8">
              {error || "The requested blog post does not exist or may have been unpublished."}
            </p>
            <Link
              to="/blogs"
              className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8] transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to All Articles
            </Link>
          </div>
        )}

        {/* Blog Detail View */}
        {!isLoading && blog && (
          <>
            {/* 1. Hero */}
            <header
              className={`relative w-full overflow-hidden bg-[#060C18] text-white px-5 sm:px-8 pt-10 sm:pt-14 ${
                hasFeaturedImage ? "pb-36 sm:pb-48 lg:pb-56" : "pb-16 sm:pb-20"
              }`}
            >
              {/* Decorative background */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_0%,rgba(37,99,235,0.28),transparent_70%),radial-gradient(40%_60%_at_0%_100%,rgba(59,130,246,0.12),transparent_70%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.07] bg-[linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
              />

              <div className="relative z-10 w-full max-w-[1140px] mx-auto">
                {/* Breadcrumb */}
                <nav
                  aria-label="Breadcrumb"
                  className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-slate-400"
                >
                  <Link to="/" className="hover:text-white transition-colors duration-200">
                    Home
                  </Link>
                  <span className="text-slate-600" aria-hidden="true">/</span>
                  <Link to="/blogs" className="hover:text-white transition-colors duration-200">
                    Blogs
                  </Link>
                  <span className="text-slate-600" aria-hidden="true">/</span>
                  <span className="text-slate-300 truncate max-w-[200px] sm:max-w-[360px]" aria-current="page">
                    {categoryLabel}
                  </span>
                </nav>

                <div className="mt-8 sm:mt-10 max-w-[900px]">
                  {/* Category + tagline pills */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center rounded-full bg-[#2563EB] px-3.5 py-1 text-[11px] font-bold uppercase tracking-[1.5px] text-white">
                      {categoryLabel}
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[1.5px] text-blue-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                      Learning without limits
                    </span>
                  </div>

                  {/* Headline (two-tone) */}
                  <h1 className="mt-6 text-[32px] sm:text-[44px] lg:text-[54px] leading-[1.1] tracking-[-0.025em] font-extrabold text-white break-words text-balance">
                    {titlePrimary ? (
                      <>
                        <span>{titlePrimary}</span>{" "}
                        <span className="text-[#60A5FA]">{titleHighlight}</span>
                      </>
                    ) : (
                      <span className="text-[#60A5FA]">{titleHighlight || blog.title}</span>
                    )}
                  </h1>

                  {/* Excerpt / standfirst */}
                  {blog.excerpt && (
                    <p className="mt-6 max-w-[720px] text-[16px] sm:text-[18px] leading-[1.65] text-slate-300 line-clamp-3">
                      {blog.excerpt}
                    </p>
                  )}

                  {/* Meta row */}
                  <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] text-slate-400">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-[13px] font-bold text-white ring-2 ring-white/10">
                        {authorInitials}
                      </span>
                      <div className="leading-tight">
                        <span className="block text-[11px] uppercase tracking-[1.2px] text-slate-500">
                          Written by
                        </span>
                        <span className="block font-semibold text-white">{authorName}</span>
                      </div>
                    </div>

                    <span className="hidden sm:block h-8 w-px bg-white/10" aria-hidden="true" />

                    {dateFormatted && (
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                        <time dateTime={blog.date}>{dateFormatted}</time>
                      </span>
                    )}

                    <span className="inline-flex items-center gap-2">
                      <Clock3 className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                      {readingTime} min read
                    </span>
                  </div>
                </div>
              </div>
            </header>

            {/* 2. Featured image overlapping the hero */}
            {hasFeaturedImage && blog.featuredImage && (
              <div className="relative z-10 px-5 sm:px-8 -mt-24 sm:-mt-36 lg:-mt-44">
                <figure className="max-w-[1140px] mx-auto overflow-hidden rounded-2xl sm:rounded-[28px] bg-slate-100 shadow-[0_30px_60px_-20px_rgba(6,12,24,0.45)] ring-1 ring-black/5">
                  <img
                    src={blog.featuredImage.url}
                    srcSet={blog.featuredImage.srcset || undefined}
                    sizes={
                      blog.featuredImage.srcset
                        ? blog.featuredImage.sizes || "(min-width: 1140px) 1028px, 100vw"
                        : undefined
                    }
                    width={blog.featuredImage.width || undefined}
                    height={blog.featuredImage.height || undefined}
                    loading="eager"
                    decoding="async"
                    {...({ fetchpriority: "high" } as React.ImgHTMLAttributes<HTMLImageElement>)}
                    alt={blog.featuredImage.alt || blog.title}
                    className="block w-full aspect-[16/9] lg:aspect-[16/9] object-cover object-center"
                  />
                </figure>
              </div>
            )}

            {/* 3. Article body with sticky sidebar */}
            <main className="w-full px-5 sm:px-8 pt-12 sm:pt-16 pb-16 sm:pb-20">
              <div
                className={`max-w-[1140px] mx-auto ${
                  hasToc
                    ? "lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14 xl:gap-20"
                    : ""
                }`}
              >
                {/* Sidebar: Table of contents + share (sticky on desktop) */}
                {hasToc && (
                  <aside className="mb-10 lg:mb-0">
                    <div className="lg:sticky lg:top-28 space-y-8">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 lg:border-0 lg:bg-transparent lg:p-0">
                        <BlogTableOfContents items={blog.tableOfContents} horizontal={false} />
                      </div>

                      <div className="hidden lg:block border-t border-slate-200 pt-8">
                        <BlogShareButtons title={blog.title} url={blog.url} />
                      </div>
                    </div>
                  </aside>
                )}

                <div className={`min-w-0 ${hasToc ? "" : "max-w-[760px] mx-auto"}`}>
                  {/* Article Content */}
                  <article className="max-w-[740px]">
                    <BlogContentRenderer content={blog.content} />
                  </article>

                  {/* Footer: back link + share */}
                  <div className="mt-14 max-w-[740px] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-6 border-t border-slate-200 pt-8">
                    <Link
                      to="/blogs"
                      className="inline-flex items-center gap-2 text-[13px] font-bold uppercase tracking-[1.2px] text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back to all insights</span>
                    </Link>

                    <BlogShareButtons
                      title={blog.title}
                      url={blog.url}
                      className="sm:flex-row sm:items-center"
                    />
                  </div>
                </div>
              </div>

              {/* CTA banner */}
              <div className="max-w-[1140px] mx-auto mt-16 sm:mt-20">
                <BlogCTASection variant="blue" />
              </div>
            </main>

            {/* 4. Related Insights & Stories */}
            {blog.relatedBlogs && blog.relatedBlogs.length > 0 && (
              <BlogRelatedSection relatedBlogs={blog.relatedBlogs} />
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default BlogDetail;
