import express from "express";
import cors from "cors";
import { MongoClient, Db } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI!;
const MONGODB_DATABASE = process.env.MONGODB_DATABASE || "stackoverflow";
const VOYAGE_API_KEY = process.env.VOYAGE_API_KEY!;

let db: Db;
let client: MongoClient;
let vectorSearchAvailable = true;

async function connectToMongo() {
  if (db) return db;
  client = new MongoClient(MONGODB_URI);
  await client.connect();
  db = client.db(MONGODB_DATABASE);
  console.log("Connected to MongoDB");
  return db;
}

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${VOYAGE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "voyage-3",
      input: text,
      input_type: "query",
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Voyage AI error: ${error}`);
  }

  const data = await response.json();
  return data.data[0].embedding;
}

interface SearchRequest {
  searchQuery?: string;
  minScore?: number | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  sortBy: "score" | "view_count" | "creation_date";
  sortOrder: "asc" | "desc";
  page: number;
  pageSize: number;
}

async function searchWithVectorSearch(
  collection: any,
  searchQuery: string,
  matchConditions: any,
  sortBy: string,
  sortDirection: number,
  skip: number,
  pageSize: number
): Promise<{ questions: any[]; totalCount: number }> {
  const queryEmbedding = await generateEmbedding(searchQuery.trim());

  const pipeline: any[] = [
    {
      $vectorSearch: {
        index: "vector_index",
        path: "embedding",
        queryVector: queryEmbedding,
        numCandidates: 500,
        limit: 500,
      },
    },
    {
      $addFields: {
        vectorScore: { $meta: "vectorSearchScore" },
      },
    },
  ];

  if (Object.keys(matchConditions).length > 0) {
    pipeline.push({ $match: matchConditions });
  }

  pipeline.push({
    $facet: {
      data: [
        { $sort: { vectorScore: -1, [sortBy]: sortDirection } },
        { $skip: skip },
        { $limit: pageSize },
        {
          $project: {
            _id: 0,
            id: { $toString: "$_id" },
            question_id: 1,
            title: 1,
            question_body: 1,
            answer_body: 1,
            tags: 1,
            score: 1,
            view_count: 1,
            creation_date: 1,
            vectorScore: 1,
          },
        },
      ],
      totalCount: [{ $count: "count" }],
    },
  });

  const result = await collection.aggregate(pipeline).toArray();
  return {
    questions: result[0]?.data || [],
    totalCount: result[0]?.totalCount[0]?.count || 0,
  };
}

async function searchWithTextMatch(
  collection: any,
  searchQuery: string,
  matchConditions: any,
  sortBy: string,
  sortDirection: number,
  skip: number,
  pageSize: number
): Promise<{ questions: any[]; totalCount: number }> {
  // Fall back to text search using $regex
  const textMatch = searchQuery.trim()
    ? {
        $or: [
          { title: { $regex: searchQuery.trim(), $options: "i" } },
          { question_body: { $regex: searchQuery.trim(), $options: "i" } },
          { tags: { $regex: searchQuery.trim(), $options: "i" } },
        ],
      }
    : {};

  const combinedMatch = { ...textMatch, ...matchConditions };

  const pipeline: any[] = [
    { $match: Object.keys(combinedMatch).length > 0 ? combinedMatch : {} },
    {
      $facet: {
        data: [
          { $sort: { [sortBy]: sortDirection } },
          { $skip: skip },
          { $limit: pageSize },
          {
            $project: {
              _id: 0,
              id: { $toString: "$_id" },
              question_id: 1,
              title: 1,
              question_body: 1,
              answer_body: 1,
              tags: 1,
              score: 1,
              view_count: 1,
              creation_date: 1,
            },
          },
        ],
        totalCount: [{ $count: "count" }],
      },
    },
  ];

  const result = await collection.aggregate(pipeline).toArray();
  return {
    questions: result[0]?.data || [],
    totalCount: result[0]?.totalCount[0]?.count || 0,
  };
}

app.post("/api/questions", async (req, res) => {
  try {
    const db = await connectToMongo();
    const collection = db.collection("questions");

    const {
      searchQuery,
      minScore,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
      page,
      pageSize,
    }: SearchRequest = req.body;

    const skip = (page - 1) * pageSize;
    const sortDirection = sortOrder === "asc" ? 1 : -1;

    // Build match conditions for filters
    const matchConditions: any = {};

    if (minScore !== null && minScore !== undefined && minScore > 0) {
      matchConditions.score = { $gte: minScore };
    }

    if (dateFrom) {
      matchConditions.creation_date = matchConditions.creation_date || {};
      matchConditions.creation_date.$gte = new Date(dateFrom);
    }

    if (dateTo) {
      matchConditions.creation_date = matchConditions.creation_date || {};
      matchConditions.creation_date.$lte = new Date(dateTo);
    }

    let result: { questions: any[]; totalCount: number };

    // If there's a search query and vector search is available, try vector search
    if (searchQuery && searchQuery.trim() && vectorSearchAvailable) {
      try {
        result = await searchWithVectorSearch(
          collection,
          searchQuery,
          matchConditions,
          sortBy,
          sortDirection,
          skip,
          pageSize
        );
      } catch (error: any) {
        // Vector search failed, fall back to text search
        console.log(
          "Vector search failed, falling back to text search:",
          error.message
        );
        vectorSearchAvailable = false;
        result = await searchWithTextMatch(
          collection,
          searchQuery,
          matchConditions,
          sortBy,
          sortDirection,
          skip,
          pageSize
        );
      }
    } else {
      // No search query or vector search not available - use text match
      result = await searchWithTextMatch(
        collection,
        searchQuery || "",
        matchConditions,
        sortBy,
        sortDirection,
        skip,
        pageSize
      );
    }

    res.json({
      questions: result.questions,
      totalCount: result.totalCount,
    });
  } catch (error) {
    console.error("Error querying questions:", error);
    res.status(500).json({ error: "Failed to query questions" });
  }
});

// Health check endpoint
app.get("/api/health", async (req, res) => {
  try {
    const db = await connectToMongo();
    const count = await db.collection("questions").countDocuments();
    res.json({
      status: "ok",
      questionCount: count,
      vectorSearchAvailable,
    });
  } catch (error) {
    res.status(500).json({ status: "error", error: String(error) });
  }
});

// Endpoint to reset vector search availability check
app.post("/api/reset-vector-search", (req, res) => {
  vectorSearchAvailable = true;
  res.json({ vectorSearchAvailable });
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  if (client) {
    await client.close();
  }
  process.exit(0);
});
