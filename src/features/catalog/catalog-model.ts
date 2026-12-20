import { queryOptions } from "@tanstack/react-query";
import { CategoryApi, CourseApi } from "@/shared/api/endpoints/course-api";
import type { CourseResponse } from "@/shared/types";
import { courseKeys } from "@/shared/query/keys";

/** The topics, with their course counts; the catalogue's filter sheet, the explore tiles and the search screen share it. */
export const categoriesQuery = queryOptions({
  queryKey: courseKeys.categories,
  queryFn: async () => (await CategoryApi.getAllCategories()).data ?? [],
  staleTime: 10 * 60_000,
});

/** Topics worth offering as a shortcut: those with published courses, the fullest first. */
export function populatedTopics<T extends { id?: string; courseCount?: number }>(categories: T[], max: number): T[] {
  return categories.filter((c) => c.id && (c.courseCount ?? 0) > 0).sort((a, b) => (b.courseCount ?? 0) - (a.courseCount ?? 0)).slice(0, max);
}

export const SORT_KEYS =["rating,desc", "enrollmentCount,desc", "createdAt,desc", "price,asc", "price,desc"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type CatalogSort = SortKey;

export const PAGE_SIZE = 12;

/** Course length buckets, in minutes; the upper bound is exclusive. */
export const DURATION_PRESETS = [
  { id: "lt2", from: undefined, to: 120, labelKey: "filters.durationLt2" },
  { id: "2to5", from: 120, to: 300, labelKey: "filters.duration2to5" },
  { id: "5to10", from: 300, to: 600, labelKey: "filters.duration5to10" },
  { id: "gt10", from: 600, to: undefined, labelKey: "filters.durationGt10" },
] as const;
export type DurationId = (typeof DURATION_PRESETS)[number]["id"];

export const PRICE_PRESETS = [
  { id: "under300", from: undefined, to: 300000, labelKey: "filters.priceUnder300" },
  { id: "300to500", from: 300000, to: 500000, labelKey: "filters.price300to500" },
  { id: "over500", from: 500000, to: undefined, labelKey: "filters.priceOver500" },
] as const;

export const SORT_LABEL: Record<CatalogSort, string> = {
  "rating,desc": "sort.rating",
  "enrollmentCount,desc": "sort.learners",
  "createdAt,desc": "sort.newest",
  "price,asc": "sort.priceAsc",
  "price,desc": "sort.priceDesc",
};

export interface CatalogFilters {
  query?: string;
  sort: CatalogSort;
  rating?: number;
  priceFrom?: number;
  priceTo?: number;
  categoryId?: string;
  instructorId?: string;
  cert: boolean;
  sale: boolean;
  duration?: DurationId;
}

export function initialFilters(seed: { query?: string; categoryId?: string; instructorId?: string }): CatalogFilters {
  const query = seed.query?.trim() || undefined;
  return { query, sort: "rating,desc", categoryId: seed.categoryId || undefined, instructorId: seed.instructorId || undefined, cert: false, sale: false };
}

/** Filters other than the query and the sort: the ones "Xoá tất cả" clears. */
export function activeCount(f: CatalogFilters) {
  return [f.rating, f.priceFrom !== undefined || f.priceTo !== undefined, f.duration, f.cert, f.sale, f.instructorId].filter(Boolean).length;
}

export function withoutFilters(f: CatalogFilters): CatalogFilters {
  return { ...f, categoryId: undefined, instructorId: undefined, rating: undefined, priceFrom: undefined, priceTo: undefined, duration: undefined, cert: false, sale: false };
}

export function hasAnyFilter(f: CatalogFilters) {
  return activeCount(f) > 0 || Boolean(f.categoryId);
}

/** The backend's JSON sort; the price shorthands sort on `discountedPrice`. */
export function sortParam(sort: SortKey) {
  const [field, direction] = sort.split(",");
  return JSON.stringify({ [field === "price" ? "discountedPrice" : field]: direction.toUpperCase() });
}

const durationOf = (f: CatalogFilters) => DURATION_PRESETS.find((d) => d.id === f.duration);

function listParams(f: CatalogFilters, page: number) {
  return {
    page,
    size: PAGE_SIZE,
    query: f.query,
    sort: sortParam(f.sort),
    rating: f.rating,
    priceFrom: f.priceFrom,
    priceTo: f.priceTo,
    categoryId: f.categoryId,
    instructorId: f.instructorId,
    hasCertificate: f.cert || undefined,
    onSale: f.sale || undefined,
    durationFrom: durationOf(f)?.from,
    durationTo: durationOf(f)?.to,
  };
}

export function loadCatalogPage(f: CatalogFilters, page: number, signal: AbortSignal) {
  return CourseApi.getAllCourses(listParams(f, page), { signal });
}

/** The price a card shows, and the list price when it is higher. */
export function pricesOf(course: CourseResponse) {
  const price = course.price ?? 0;
  const sale = course.discountedPrice;
  const effective = sale != null && sale > 0 && sale < price ? sale : price;
  const off = effective < price ? Math.round((1 - effective / price) * 100) : 0;
  return { price, effective, off, was: effective < price ? price : null };
}
