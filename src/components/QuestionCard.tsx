import { useState } from "react";
import { ChevronDown, Eye, ThumbsUp, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import type { Question } from "@/hooks/useQuestions";

interface QuestionCardProps {
  question: Question;
}

export function QuestionCard({ question }: QuestionCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const tags = question.tags
    ? question.tags.replace(/[<>]/g, "").split("|").filter(Boolean)
    : [];

  const truncateText = (text: string | null, maxLength: number) => {
    if (!text) return "";
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + "...";
  };

  // Strip HTML tags for preview
  const stripHtml = (html: string | null) => {
    if (!html) return "";
    return html.replace(/<[^>]*>/g, "");
  };

  const questionPreview = stripHtml(question.question_body);

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex-1 text-left"
          >
            <h3 className="text-lg font-semibold leading-tight text-foreground hover:text-primary transition-colors">
              {question.title}
            </h3>
          </button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsExpanded(!isExpanded)}
            className="shrink-0"
          >
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform duration-200",
                isExpanded && "rotate-180"
              )}
            />
          </Button>
        </div>

        {/* Stats */}
        <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <ThumbsUp className="h-4 w-4" />
            <span>{question.score ?? 0}</span>
          </div>
          <div className="flex items-center gap-1">
            <Eye className="h-4 w-4" />
            <span>{question.view_count?.toLocaleString() ?? 0} views</span>
          </div>
          {question.creation_date && (
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              <span>{format(new Date(question.creation_date), "MMM d, yyyy")}</span>
            </div>
          )}
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {tags.slice(0, 5).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
            {tags.length > 5 && (
              <Badge variant="outline" className="text-xs">
                +{tags.length - 5}
              </Badge>
            )}
          </div>
        )}
      </CardHeader>

      {/* Preview when collapsed */}
      {!isExpanded && questionPreview && (
        <CardContent className="pt-0">
          <p className="text-sm text-muted-foreground line-clamp-2">
            {truncateText(questionPreview, 200)}
          </p>
        </CardContent>
      )}

      {/* Expanded content */}
      {isExpanded && (
        <CardContent className="pt-0 space-y-4">
          {question.question_body && (
            <div>
              <h4 className="text-sm font-medium mb-2 text-muted-foreground">Question</h4>
              <div
                className="prose prose-sm max-w-none text-foreground"
                dangerouslySetInnerHTML={{ __html: question.question_body }}
              />
            </div>
          )}

          {question.answer_body && (
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium mb-2 text-muted-foreground">Top Answer</h4>
              <div
                className="prose prose-sm max-w-none text-foreground"
                dangerouslySetInnerHTML={{ __html: question.answer_body }}
              />
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
