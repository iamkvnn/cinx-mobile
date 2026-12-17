import { queryOptions } from "@tanstack/react-query";
import { CategoryApi, CourseApi } from "@/shared/api/endpoints/course-api";
import { RecommendationApi } from "@/shared/api/endpoints/recommendation-api";
import type { CourseResponse, PaginatedApiResponse } from "@/shared/types";
import type { CourseSearchParams, CourseSearchResult, CourseSearchSort } from "@/shared/types/course-recommendation";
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
/** "relevance" is the hybrid search's own order, so only a query has it. */
export type CatalogSort = SortKey | "relevance";

export const PAGE_SIZE = 12;
const HYBRID_LIMIT = 24;
/** The hybrid search waits this long before the list falls back to the keyword search (a cold model can be slow). */
const HYBRID_TIMEOUT_MS = 8_000;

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
  relevance: "sort.relevance",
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

export const defaultSort = (query?: string): CatalogSort => (query ? "relevance" : "rating,desc");

export function initialFilters(seed: { query?: string; categoryId?: string; instructorId?: string }): CatalogFilters {
  const query = seed.query?.trim() || undefined;
  return { query, sort: defaultSort(query), categoryId: seed.categoryId || undefined, instructorId: seed.instructorId || undefined, cert: false, sale: false };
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
function sortParam(sort: SortKey) {
  const [field, direction] = sort.split(",");
  return JSON.stringify({ [field === "price" ? "discountedPrice" : field]: direction.toUpperCase() });
}

const durationOf = (f: CatalogFilters) => DURATION_PRESETS.find((d) => d.id === f.duration);

function listParams(f: CatalogFilters, page: number) {
  return {
    page,
    size: PAGE_SIZE,
    query: f.query,
    sort: sortParam(f.sort === "relevance" ? "rating,desc" : f.sort),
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

const SEARCH_SORTS: Record<CatalogSort, CourseSearchSort> = {
  relevance: "relevance",
  "rating,desc": "rating",
  "enrollmentCount,desc": "popular",
  "createdAt,desc": "newest",
  "price,asc": "priceAsc",
  "price,desc": "priceDesc",
};

/** A query goes to the hybrid search unless a filter it lacks is set (an instructor's courses, a length bucket). */
function usesHybridSearch(f: CatalogFilters) {
  return Boolean(f.query) && !f.instructorId && !f.duration;
}

function searchParams(f: CatalogFilters): CourseSearchParams {
  return {
    query: f.query ?? "",
    categoryId: f.categoryId,
    minRating: f.rating,
    minPrice: f.priceFrom,
    maxPrice: f.priceTo,
    hasCertificate: f.cert || undefined,
    onSale: f.sale || undefined,
    sort: SEARCH_SORTS[f.sort],
    limit: HYBRID_LIMIT,
  };
}

export type CatalogPage = PaginatedApiResponse<CourseResponse> & { hybrid?: boolean };

/** Runs `run` with a signal that aborts after `ms` or when `outer` aborts (Hermes has no AbortSignal.timeout). */
async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>, ms: number, outer: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  outer.addEventListener("abort", abort);
  const timer = setTimeout(abort, ms);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
    outer.removeEventListener("abort", abort);
  }
}

function toCourse(hit: CourseSearchResult): CourseResponse {
  return {
    id: hit.courseId,
    title: hit.title,
    description: hit.description ?? undefined,
    category: hit.categoryId ? { id: hit.categoryId, name: hit.categoryName ?? undefined } : undefined,
    instructor: hit.instructorId ? { id: hit.instructorId, name: hit.instructorName ?? undefined } : undefined,
    images: hit.imageUrls.map((imageUrl) => ({ imageUrl })),
    price: hit.price ?? undefined,
    discountedPrice: hit.discountedPrice ?? undefined,
    rating: hit.rating ?? undefined,
    enrollmentCount: hit.enrollmentCount ?? undefined,
    duration: hit.duration ?? undefined,
    hasCertificate: hit.hasCertificate,
    certificateTitle: hit.certificateTitle ?? undefined,
    isInSubscription: hit.isInSubscription,
    status: "PUBLISHED",
  };
}

/**
 * One page of the catalog. A query goes to the hybrid search first (relevance, up to 24, no pages); any failure,
 * or nothing matching the words, falls back to learning's keyword list, so search never breaks the screen.
 */
export async function loadCatalogPage(f: CatalogFilters, page: number, signal: AbortSignal): Promise<CatalogPage> {
  if (page === 1 && usesHybridSearch(f)) {
    try {
      const found = await withTimeout((s) => RecommendationApi.search(searchParams(f), s), HYBRID_TIMEOUT_MS, signal);
      if (found.topicMatched) {
        const data = found.results.map(toCourse);
        return { success: true, message: "", data, meta: { page: 1, limit: data.length, totalElements: data.length, totalPages: 1 }, hybrid: true };
      }
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  return CourseApi.getAllCourses(listParams(f, page), { signal });
}

/** The price a card shows, and the list price when it is higher. */
export function pricesOf(course: CourseResponse) {
  const price = course.price ?? 0;
  const sale = course.discountedPrice;
  const effective = sale != null && sale < price ? sale : price;
  const off = sale != null && price > sale ? Math.round((1 - sale / price) * 100) : 0;
  return { price, effective, off, was: off > 0 ? price : null };
}
