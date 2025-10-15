    import express from "express";
import OpenAI from "openai";
import dotenv from "dotenv";
import { client } from "./utils/qdrantClient.js";

dotenv.config();

const app = express();
app.use(express.json());
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const COLLECTION = "docs";

app.post("/chat", async (req, res) => {
  const { question } = req.body;
  if (!question) return res.status(400).send("Missing question");

  const embedding = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: question,
  });

  const search = await client.search(COLLECTION, {
    vector: embedding.data[0].embedding,
    limit: 3,
  });

  const context = search.map(s => s.payload.text).join("\n---\n");

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "Bạn là trợ lý hiểu tài liệu nội bộ công ty." },
      { role: "user", content: `Dựa vào tài liệu sau:\n${context}\n\nTrả lời: ${question}` },
    ],
  });

  res.json({ answer: response.choices[0].message.content });
});

app.listen(process.env.PORT, () =>
  console.log(`✅ Server chạy tại http://localhost:${process.env.PORT}`)
);
