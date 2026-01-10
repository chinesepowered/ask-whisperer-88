import { useState, useDeferredValue } from "react";
import { SearchBar } from "@/components/SearchBar";
import { SearchFilters } from "@/components/SearchFilters";
import { QuestionList } from "@/components/QuestionList";
import { ResultsPagination } from "@/components/ResultsPagination";
import { useQuestions } from "@/hooks/useQuestions";

const PAGE_SIZE = 20;

const Index = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [minScore, setMinScore] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState<Date | null>(null);
  const [dateTo, setDateTo] = useState<Date | null>(null);
  const [sortBy, setSortBy] = useState<"score" | "view_count" | "creation_date">("score");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  // Defer the search query to avoid too many requests while typing
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const { data, isLoading, error } = useQuestions({
    searchQuery: deferredSearchQuery,
    minScore,
    dateFrom,
    dateTo,
    sortBy,
    sortOrder,
    page,
    pageSize: PAGE_SIZE,
  });

  const totalPages = Math.ceil((data?.totalCount ?? 0) / PAGE_SIZE);

  // Reset to page 1 when filters change
  const handleFilterChange = <T,>(setter: React.Dispatch<React.SetStateAction<T>>) => {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container py-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Stack Overflow Search
          </h1>
          <p className="text-muted-foreground">
            Search through questions and answers with AI-powered semantic search
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6 space-y-6">
        {/* Search Bar */}
        <SearchBar
          value={searchQuery}
          onChange={handleFilterChange(setSearchQuery)}
        />

        {/* Filters */}
        <SearchFilters
          minScore={minScore}
          onMinScoreChange={handleFilterChange(setMinScore)}
          dateFrom={dateFrom}
          onDateFromChange={handleFilterChange(setDateFrom)}
          dateTo={dateTo}
          onDateToChange={handleFilterChange(setDateTo)}
          sortBy={sortBy}
          onSortByChange={handleFilterChange(setSortBy)}
          sortOrder={sortOrder}
          onSortOrderChange={handleFilterChange(setSortOrder)}
        />

        {/* Results count */}
        {data && !isLoading && (
          <p className="text-sm text-muted-foreground">
            {data.totalCount.toLocaleString()} results found
            {deferredSearchQuery && " (sorted by relevance)"}
          </p>
        )}

        {/* Error state */}
        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
            Error loading questions. Please try again.
          </div>
        )}

        {/* Questions list */}
        <QuestionList
          questions={data?.questions ?? []}
          isLoading={isLoading}
        />

        {/* Pagination */}
        <ResultsPagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </main>
    </div>
  );
};

export default Index;
