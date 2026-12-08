import Link from "next/link";
import { paginationItems, pageUrl as buildPageUrl } from "@/lib/pagination";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  baseUrl: string;
}

export default function Pagination({
  currentPage,
  totalPages,
  baseUrl,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = paginationItems(currentPage, totalPages);
  const pageUrl = (page: number) => buildPageUrl(baseUrl, page);

  return (
    <nav aria-label="Seitennavigation" className="flex items-center gap-1">
      {currentPage > 1 && (
        <Link
          href={pageUrl(currentPage - 1)}
          className="px-3 py-2 text-sm rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="Vorherige Seite"
        >
          &larr;
        </Link>
      )}
      {pages.map((page, i) =>
        page === "..." ? (
          <span
            key={`ellipsis-${i}`}
            className="px-2 py-2 text-sm text-gray-400 dark:text-gray-600"
          >
            &hellip;
          </span>
        ) : (
          <Link
            key={page}
            href={pageUrl(page)}
            className={`px-3 py-2 text-sm rounded-lg transition-colors ${
              page === currentPage
                ? "bg-blue-700 text-white font-medium"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
            aria-current={page === currentPage ? "page" : undefined}
          >
            {page}
          </Link>
        )
      )}
      {currentPage < totalPages && (
        <Link
          href={pageUrl(currentPage + 1)}
          className="px-3 py-2 text-sm rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          aria-label="Nächste Seite"
        >
          &rarr;
        </Link>
      )}
    </nav>
  );
}
