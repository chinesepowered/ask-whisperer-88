import { useQuery } from "@tanstack/react-query";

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
  vectorScore?: number;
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

async function fetchQuestions(options: UseQuestionsOptions): Promise<{
  questions: Question[];
  totalCount: number;
}> {
  const response = await fetch("/api/questions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      searchQuery: options.searchQuery,
      minScore: options.minScore,
      dateFrom: options.dateFrom?.toISOString() || null,
      dateTo: options.dateTo?.toISOString() || null,
      sortBy: options.sortBy,
      sortOrder: options.sortOrder,
      page: options.page,
      pageSize: options.pageSize,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to fetch questions");
  }

  return response.json();
}

export function useQuestions(options: UseQuestionsOptions) {
  const { searchQuery, minScore, dateFrom, dateTo, sortBy, sortOrder, page, pageSize } = options;

  return useQuery({
    queryKey: ["questions", searchQuery, minScore, dateFrom, dateTo, sortBy, sortOrder, page, pageSize],
    queryFn: () => fetchQuestions(options),
  });
}
