/**
 * Creates MongoDB Atlas Vector Search and Atlas Search indexes for DocumentChunks.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/setup-atlas-indexes.mjs
 */
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
const vectorIndexName =
  process.env.RAG_VECTOR_INDEX_NAME || "document_chunks_vector_index";
const searchIndexName =
  process.env.RAG_SEARCH_INDEX_NAME || "document_chunks_text_index";
const dimensions = Number(process.env.EMBEDDING_DIMENSIONS || 384);

if (!uri) {
  console.error("ERROR: MONGODB_URI environment variable is required.");
  process.exit(1);
}

const vectorIndexDefinition = {
  fields: [
    {
      type: "vector",
      path: "embedding",
      numDimensions: dimensions,
      similarity: "cosine",
    },
    { type: "filter", path: "businessId" },
    { type: "filter", path: "documentId" },
    { type: "filter", path: "documentVersion" },
    { type: "filter", path: "embeddingModel" },
  ],
};

const searchIndexDefinition = {
  mappings: {
    dynamic: false,
    fields: {
      content: { type: "string", analyzer: "lucene.standard" },
      businessId: { type: "objectId" },
      documentId: { type: "objectId" },
      metadata: {
        type: "document",
        fields: {
          fileName: { type: "string" },
          heading: { type: "string" },
        },
      },
    },
  },
};

async function run() {
  console.log("Connecting to MongoDB Atlas...");
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  // Ensure collection exists
  const collections = await db
    .listCollections({ name: "DocumentChunks" })
    .toArray();
  if (collections.length === 0) {
    await db.createCollection("DocumentChunks");
    console.log("Created DocumentChunks collection.");
  }

  const col = db.collection("DocumentChunks");

  try {
    await col.createSearchIndex({
      name: vectorIndexName,
      type: "vectorSearch",
      definition: vectorIndexDefinition,
    });
    console.log(
      `Vector Search index "${vectorIndexName}" (${dimensions}d cosine) creation initiated.`
    );
  } catch (err) {
    console.warn(`Vector index note: ${err.message}`);
    console.log("Atlas UI JSON definition:\n", JSON.stringify(vectorIndexDefinition, null, 2));
  }

  try {
    await col.createSearchIndex({
      name: searchIndexName,
      type: "search",
      definition: searchIndexDefinition,
    });
    console.log(
      `Atlas Search index "${searchIndexName}" creation initiated.`
    );
  } catch (err) {
    console.warn(`Search index note: ${err.message}`);
    console.log("Atlas UI JSON definition:\n", JSON.stringify(searchIndexDefinition, null, 2));
  }

  await mongoose.disconnect();
  console.log("Done.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
