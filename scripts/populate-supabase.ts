import { createClient } from "@supabase/supabase-js";
import { createReadStream } from "fs";
import { parse } from "csv-parse";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!;
// Use service role key for insert operations (bypasses RLS)
// If not available, fall back to anon key (will fail on insert due to RLS)
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;

const CSV_PATH = path.resolve(__dirname, "../../mongodb_hackathon/stackdata_mini.csv");

interface Question {
  question_id: number;
  title: string;
  question_body: string | null;
  answer_body: string | null;
  tags: string | null;
  score: number;
  view_count: number;
  creation_date: string;
}

async function populate() {
  console.log("Populating Supabase with CSV data...");
  console.log(`CSV Path: ${CSV_PATH}`);
  console.log(`Supabase URL: ${SUPABASE_URL}`);

  if (!process.env.SUPABASE_SERVICE_KEY) {
    console.log("\n⚠️  WARNING: SUPABASE_SERVICE_KEY not set in .env");
    console.log("Using anon key which may fail due to RLS policies.");
    console.log("To get your service role key:");
    console.log("1. Go to https://app.supabase.com/project/xzmjznwsravhhpmmnqvi/settings/api");
    console.log("2. Copy the 'service_role' key (NOT the 'anon' key)");
    console.log("3. Add to .env: SUPABASE_SERVICE_KEY=your_key_here\n");
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  // Check current count
  const { count: existingCount } = await supabase
    .from("questions")
    .select("*", { count: "exact", head: true });

  console.log(`Existing questions in Supabase: ${existingCount ?? 0}`);

  if (existingCount && existingCount > 0) {
    console.log("Supabase already has data. Skipping population.");
    console.log("To repopulate, first delete existing data from Supabase.");
    return;
  }

  // Parse CSV and collect all records
  const records: Question[] = [];

  const parser = createReadStream(CSV_PATH).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
      trim: true,
    })
  );

  for await (const record of parser) {
    records.push({
      question_id: parseInt(record.question_id, 10),
      title: record.title,
      question_body: record.question_body || null,
      answer_body: record.answer_body || null,
      tags: record.tags || null,
      score: parseInt(record.score, 10) || 0,
      view_count: parseInt(record.view_count, 10) || 0,
      creation_date: record.creation_date,
    });
  }

  console.log(`Loaded ${records.length} records from CSV`);

  // Insert in batches
  const BATCH_SIZE = 100;
  let processedCount = 0;

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);

    const { error } = await supabase.from("questions").insert(batch);

    if (error) {
      console.error(`Error inserting batch at offset ${i}:`, error);
      if (error.code === "42501") {
        console.log("\n❌ RLS policy error - you need to use the service_role key.");
        console.log("Add SUPABASE_SERVICE_KEY to your .env file (see instructions above).");
      }
      throw error;
    }

    processedCount += batch.length;
    console.log(`Inserted ${processedCount}/${records.length} records`);
  }

  console.log("\n✅ Population completed successfully!");
  console.log(`Total records inserted: ${processedCount}`);
}

populate().catch((error) => {
  console.error("Population failed:", error);
  process.exit(1);
});
