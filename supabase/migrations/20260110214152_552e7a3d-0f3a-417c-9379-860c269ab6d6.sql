-- Create the questions table
CREATE TABLE public.questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question_id BIGINT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  question_body TEXT,
  answer_body TEXT,
  tags TEXT,
  score INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  creation_date TIMESTAMP WITH TIME ZONE,
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(question_body, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(answer_body, '')), 'C')
  ) STORED
);

-- Create indexes for performance
CREATE INDEX idx_questions_search_vector ON public.questions USING GIN(search_vector);
CREATE INDEX idx_questions_score ON public.questions(score DESC);
CREATE INDEX idx_questions_creation_date ON public.questions(creation_date DESC);
CREATE INDEX idx_questions_view_count ON public.questions(view_count DESC);

-- Enable Row Level Security (public read-only)
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read questions
CREATE POLICY "Questions are publicly readable" 
ON public.questions 
FOR SELECT 
USING (true);