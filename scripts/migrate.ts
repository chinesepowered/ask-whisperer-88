import { MongoClient } from "mongodb";
import { createReadStream } from "fs";
import { parse } from "csv-parse";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MONGODB_URI = process.env.MONGODB_URI!;
const MONGODB_DATABASE = process.env.MONGODB_DATABASE || "stackoverflow";
const VOYAGE_API_KEY = process.env.VOYAGE_API_KEY!;

const CSV_PATH = path.resolve(__dirname, "../../mongodb_hackathon/stackdata_mini.csv");

interface Question {
  question_id: number;
  title: string;
  question_body: string | null;
  answer_body: string | null;
  tags: string | null;
  score: number;
  view_count: number;
  creation_date: Date;
  embedding?: number[];
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateEmbeddings(texts: string[], retries = 3): Promise<number[][]> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${VOYAGE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "voyage-3",
        input: texts,
        input_type: "document",
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.data.map((item: any) => item.embedding);
    }

    const errorText = await response.text();

    // Check for rate limiting
    if (response.status === 429 || errorText.includes("rate limit")) {
      const waitTime = Math.pow(2, attempt + 1) * 20000; // 40s, 80s, 160s
      console.log(`Rate limited. Waiting ${waitTime / 1000}s before retry ${attempt + 1}/${retries}...`);
      await sleep(waitTime);
      continue;
    }

    // For other errors, throw immediately
    throw new Error(`Voyage AI error (${response.status}): ${errorText}`);
  }

  throw new Error("Max retries exceeded for Voyage AI API");
}

async function createVectorSearchIndex(db: any) {
  const collection = db.collection("questions");

  // Check if index already exists
  const indexes = await collection.listSearchIndexes().toArray();
  const existingIndex = indexes.find((idx: any) => idx.name === "vector_index");

  if (existingIndex) {
    console.log("Vector search index already exists");
    return;
  }

  console.log("Creating vector search index...");

  try {
    await collection.createSearchIndex({
      name: "vector_index",
      definition: {
        mappings: {
          dynamic: true,
          fields: {
            embedding: {
              type: "knnVector",
              dimensions: 1024,
              similarity: "cosine",
            },
          },
        },
      },
    });
    console.log("Vector search index created");
  } catch (error: any) {
    if (error.message?.includes("already exists")) {
      console.log("Vector search index already exists");
    } else {
      throw error;
    }
  }
}

async function migrate() {
  console.log("Starting migration...");
  console.log(`CSV Path: ${CSV_PATH}`);

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  console.log("Connected to MongoDB");

  const db = client.db(MONGODB_DATABASE);
  const collection = db.collection("questions");

  // Clear existing data
  await collection.deleteMany({});
  console.log("Cleared existing questions");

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
      creation_date: new Date(record.creation_date),
    });
  }

  console.log(`Loaded ${records.length} records from CSV`);

  // Process in batches - increased limits after API upgrade
  const BATCH_SIZE = 100; // Larger batches for faster processing
  const DELAY_BETWEEN_BATCHES = 500; // 0.5 second delay between batches
  let processedCount = 0;

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);

    // Create text for embedding: combine title and question body
    const texts = batch.map((q) => {
      const parts = [q.title];
      if (q.question_body) {
        // Strip HTML tags for cleaner embedding
        const cleanBody = q.question_body.replace(/<[^>]*>/g, " ").substring(0, 1000);
        parts.push(cleanBody);
      }
      return parts.join(" ");
    });

    // Generate embeddings with retry logic
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(records.length / BATCH_SIZE);
    console.log(`Generating embeddings for batch ${batchNum}/${totalBatches}...`);

    const embeddings = await generateEmbeddings(texts);

    // Add embeddings to records
    for (let j = 0; j < batch.length; j++) {
      batch[j].embedding = embeddings[j];
    }

    // Insert batch into MongoDB
    await collection.insertMany(batch);
    processedCount += batch.length;
    console.log(`Inserted ${processedCount}/${records.length} records`);

    // Delay between batches to respect rate limits (3 RPM = 1 request per 20s)
    if (i + BATCH_SIZE < records.length) {
      console.log(`Waiting ${DELAY_BETWEEN_BATCHES / 1000}s before next batch...`);
      await sleep(DELAY_BETWEEN_BATCHES);
    }
  }

  // Create indexes
  console.log("Creating indexes...");
  await collection.createIndex({ score: -1 });
  await collection.createIndex({ creation_date: -1 });
  await collection.createIndex({ view_count: -1 });
  await collection.createIndex({ question_id: 1 }, { unique: true });

  // Create vector search index
  await createVectorSearchIndex(db);

  console.log("Migration completed successfully!");
  console.log(`Total records imported: ${processedCount}`);

  await client.close();
}

migrate().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
