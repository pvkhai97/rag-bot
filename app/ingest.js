import OpenAI from "openai";
import dotenv from "dotenv";
import { client } from "./utils/qdrantClient.js";
import { loadPDF } from "./utils/pdfLoader.js";

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const COLLECTION = "docs";

async function embedAndStore(filePath) {
  const chunks = await loadPDF(filePath);

  await client.recreateCollection(COLLECTION, {
    vectors: { size: 1536, distance: "Cosine" },
  });

  let id = 1;
  for (const text of chunks) {
    const embedding = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });

    await client.upsert(COLLECTION, {
      points: [{ id: id++, vector: embedding.data[0].embedding, payload: { text } }],
    });
  }

  console.log("✅ Ingest done:", chunks.length, "chunks");
}

const file = process.argv[2];
if (!file) console.error("Usage: node ingest.js path/to/file.pdf");
else embedAndStore(file);
