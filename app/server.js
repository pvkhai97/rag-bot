const express = require("express");
const OpenAI = require("openai");
const dotenv = require("dotenv");
const { client } = require("./utils/qdrantClient");

dotenv.config();

const app = express();
app.use(express.json());
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const COLLECTION = "docs";

app.post("/chat", async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).send("Missing question");

    const embedding = await openai.embeddings.create({
      model: "text-embedding-ada-002",
      input: question,
    });

    // Tăng số lượng context, lọc theo điểm số
    const search = await client.search(COLLECTION, {
      vector: embedding.data[0].embedding,
      limit: 15,
    });
    const topResults = search.filter(s => s.score >= 0.8);
    const context = (topResults.length > 0 ? topResults : search)
      .map(s => s.payload.text)
      .join("\n---\n");

    // Nếu không có context liên quan, trả lời rõ ràng
    if (!context || context.trim().length < 30) {
      return res.json({ answer: "Xin lỗi, tôi không tìm thấy thông tin liên quan đến câu hỏi của bạn trong tài liệu nội bộ. Vui lòng hỏi về các chủ đề có trong tài liệu." });
    }

    const response = await openai.chat.completions.create({
  model: "gpt-4-1106-preview",
      messages: [
        { role: "system", content: "Bạn là trợ lý tài liệu nội bộ công ty. Chỉ trả lời dựa trên nội dung tài liệu bên dưới, không bịa thêm. Nếu không đủ thông tin, hãy trả lời 'không có trong tài liệu'." },
        { role: "user", content: `Dựa vào tài liệu sau:\n${context}\n\nCâu hỏi: ${question}` },
      ],
      max_tokens: 700
    });

    res.json({ answer: response.choices[0].message.content });
  } catch (error) {
    console.error('Error details:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(process.env.PORT, () =>
  console.log(`✅ Server chạy tại http://localhost:${process.env.PORT}`)
);
