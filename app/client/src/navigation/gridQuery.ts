// Shared by the server loaders and the browser grids so both request the same first page.
export type GridFilters = { "Content Type": readonly string[]; Satributes: readonly string[]; Charms: readonly string[] };

const filters = (contentTypes: readonly string[]): GridFilters => ({ "Content Type": contentTypes, Satributes: [], Charms: [] });

// Explore and block grids default to images, which keeps BRC-20 and other text spam out.
export const IMAGE_FILTERS = filters(["image"]);
// Address grids show everything except JSON by default.
export const ADDRESS_FILTERS = filters(["text", "image", "gif", "audio", "video", "html"]);

export function gridQuery(sort: string, filters?: GridFilters) {
  const query = new URLSearchParams({ sort_by: sort });
  if (filters?.["Content Type"].length) query.set("content_types", filters["Content Type"].join(","));
  if (filters?.Satributes.length) query.set("satributes", filters.Satributes.join(","));
  if (filters?.Charms.length) query.set("charms", filters.Charms.join(","));
  return query.toString();
}
