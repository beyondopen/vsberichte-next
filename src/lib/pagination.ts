/** Page numbers to show: first, last, and the current page's neighbours, with gaps as '...'. */
export function paginationItems(currentPage: number, totalPages: number): (number | '...')[] {
  if (totalPages <= 1) return []
  const items: (number | '...')[] = [1]
  if (currentPage > 3) items.push('...')
  for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
    items.push(i)
  }
  if (currentPage < totalPages - 2) items.push('...')
  items.push(totalPages)
  return items
}

export function pageUrl(baseUrl: string, page: number): string {
  const separator = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${separator}seite=${page}`
}
