const OpenAI = require("openai");
const dotenv = require("dotenv");
const { client } = require("./utils/qdrantClient.cjs");
const path = require("path");
const fs = require("fs");
const mammoth = require("mammoth");
const { loadPDF } = require("./utils/pdfLoader.cjs");
const crypto = require('crypto');
// Đường dẫn file cache embedding
const CACHE_PATH = path.join(__dirname, 'embedding-cache.json');

// Đọc cache embedding từ file
function loadCache() {
  if (fs.existsSync(CACHE_PATH)) {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf-8'));
  }
  return {};
}

// Ghi cache embedding ra file
function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

async function loadDocx(filePath) {
  const result = await mammoth.extractRawText({ path: filePath });
  const text = result.value;
  // Tách thành các đoạn dài >= 50 ký tự
  return text.split(/\n+/)
    .map(t => t.trim())
    .filter(t => t.length >= 50)
    .map((t, idx) => ({ text: t, section: `Phần ${idx + 1}` }));
}

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const COLLECTION = "docs";


async function ingestFolder(folderPath) {
  await client.recreateCollection(COLLECTION, {
    vectors: { size: 1536, distance: "Cosine" },
  });

  let id = 1;
  const files = fs.readdirSync(folderPath);
  const cache = loadCache();
  let cacheChanged = false;
  for (const file of files) {
    const filePath = path.join(folderPath, file);
    let chunks = [];
    let fileType = '';
    if (file.endsWith('.md')) {
      chunks = await loadPDF(filePath);
      fileType = 'markdown';
    } else if (file.endsWith('.docx')) {
      chunks = await loadDocx(filePath);
      fileType = 'word';
    } else {
      continue;
    }
    // Kiểm tra mtime file để chỉ ingest lại khi thay đổi
    const mtime = fs.statSync(filePath).mtimeMs;
    const fileCacheKey = `${file}-${mtime}`;
    if (cache[fileCacheKey]) {
      console.log(`✅ Đã có embedding cache cho ${file}, bỏ qua ingest.`);
      continue;
    }
    // Batch embedding và upsert
    let batchPoints = [];
    for (const chunk of chunks) {
      const hash = crypto.createHash('sha256').update(chunk.text).digest('hex');
      let embedding = cache[hash];
      if (!embedding) {
        const result = await openai.embeddings.create({
          model: "text-embedding-ada-002",
          input: chunk.text,
        });
        embedding = result.data[0].embedding;
        cache[hash] = embedding;
        cacheChanged = true;
      }
      batchPoints.push({
        id: id++,
        vector: embedding,
        payload: {
          text: chunk.text,
          section: chunk.section,
          source_file: file,
          file_type: fileType
        }
      });
      // Batch upsert mỗi 50 điểm
      if (batchPoints.length >= 50) {
        await client.upsert(COLLECTION, { points: batchPoints });
        batchPoints = [];
      }
    }
    if (batchPoints.length > 0) {
      await client.upsert(COLLECTION, { points: batchPoints });
    }
    cache[fileCacheKey] = true;
    cacheChanged = true;
    console.log(`✅ Ingested ${file}: ${chunks.length} chunks`);
  }
  if (cacheChanged) saveCache(cache);
  console.log("✅ Ingest done for all files.");
}

const folder = path.join(__dirname, 'docs');
ingestFolder(folder);
