import { Calendar, ArrowUpDown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface SearchFiltersProps {
  minScore: number | null;
  onMinScoreChange: (value: number | null) => void;
  dateFrom: Date | null;
  onDateFromChange: (date: Date | null) => void;
  dateTo: Date | null;
  onDateToChange: (date: Date | null) => void;
  sortBy: "score" | "view_count" | "creation_date";
  onSortByChange: (value: "score" | "view_count" | "creation_date") => void;
  sortOrder: "asc" | "desc";
  onSortOrderChange: (value: "asc" | "desc") => void;
}

export function SearchFilters({
  minScore,
  onMinScoreChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
}: SearchFiltersProps) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      {/* Min Score Filter */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="min-score" className="text-sm text-muted-foreground">
          Min Score
        </Label>
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          <Input
            id="min-score"
            type="number"
            placeholder="0"
            value={minScore ?? ""}
            onChange={(e) => onMinScoreChange(e.target.value ? Number(e.target.value) : null)}
            className="w-24"
          />
        </div>
      </div>

      {/* Date From */}
      <div className="flex flex-col gap-1.5">
        <Label className="text-sm text-muted-foreground">From Date</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-[160px] justify-start text-left font-normal",
                !dateFrom && "text-muted-foreground"
              )}
            >
              <Calendar className="mr-2 h-4 w-4" />
              {dateFrom ? format(dateFrom, "MMM d, yyyy") : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarComponent
              mode="single"
              selected={dateFrom ?? undefined}
              onSelect={(date) => onDateFromChange(date ?? null)}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Date To */}
      <div className="flex flex-col gap-1.5">
        <Label className="text-sm text-muted-foreground">To Date</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-[160px] justify-start text-left font-normal",
                !dateTo && "text-muted-foreground"
              )}
            >
              <Calendar className="mr-2 h-4 w-4" />
              {dateTo ? format(dateTo, "MMM d, yyyy") : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarComponent
              mode="single"
              selected={dateTo ?? undefined}
              onSelect={(date) => onDateToChange(date ?? null)}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Sort By */}
      <div className="flex flex-col gap-1.5">
        <Label className="text-sm text-muted-foreground">Sort By</Label>
        <Select value={sortBy} onValueChange={onSortByChange}>
          <SelectTrigger className="w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="score">Score</SelectItem>
            <SelectItem value="view_count">Views</SelectItem>
            <SelectItem value="creation_date">Date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Sort Order */}
      <div className="flex flex-col gap-1.5">
        <Label className="text-sm text-muted-foreground">Order</Label>
        <Button
          variant="outline"
          size="icon"
          onClick={() => onSortOrderChange(sortOrder === "asc" ? "desc" : "asc")}
          className="h-10 w-10"
        >
          <ArrowUpDown className={cn("h-4 w-4 transition-transform", sortOrder === "asc" && "rotate-180")} />
        </Button>
      </div>

      {/* Clear Filters */}
      {(minScore || dateFrom || dateTo) && (
        <Button
          variant="ghost"
          onClick={() => {
            onMinScoreChange(null);
            onDateFromChange(null);
            onDateToChange(null);
          }}
          className="text-muted-foreground"
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
