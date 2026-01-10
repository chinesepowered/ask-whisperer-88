import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Question {
  id: string;
  question_id: number;
  title: string;
  question_body: string | null;
  answer_body: string | null;
  tags: string | null;
  score: number | null;
  view_count: number | null;
  creation_date: string | null;
}

export interface SearchFilters {
  searchQuery: string;
  minScore: number | null;
  dateFrom: Date | null;
  dateTo: Date | null;
  sortBy: "score" | "view_count" | "creation_date";
  sortOrder: "asc" | "desc";
}

export interface UseQuestionsOptions extends SearchFilters {
  page: number;
  pageSize: number;
}

export function useQuestions(options: UseQuestionsOptions) {
  const { searchQuery, minScore, dateFrom, dateTo, sortBy, sortOrder, page, pageSize } = options;

  return useQuery({
    queryKey: ["questions", searchQuery, minScore, dateFrom, dateTo, sortBy, sortOrder, page, pageSize],
    queryFn: async () => {
      let query = supabase
        .from("questions")
        .select("*", { count: "exact" });

      // Full-text search
      if (searchQuery.trim()) {
        const searchTerms = searchQuery.trim().split(/\s+/).join(" & ");
        query = query.textSearch("search_vector", searchTerms, {
          type: "websearch",
          config: "english",
        });
      }

      // Score filter
      if (minScore !== null && minScore > 0) {
        query = query.gte("score", minScore);
      }

      // Date range filter
      if (dateFrom) {
        query = query.gte("creation_date", dateFrom.toISOString());
      }
      if (dateTo) {
        query = query.lte("creation_date", dateTo.toISOString());
      }

      // Sorting
      query = query.order(sortBy, { ascending: sortOrder === "asc" });

      // Pagination
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      return {
        questions: data as Question[],
        totalCount: count ?? 0,
      };
    },
  });
}
