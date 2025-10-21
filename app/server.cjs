const path = require('path');
// ...existing code...
const express = require("express");
const OpenAI = require("openai");
const dotenv = require("dotenv");
const { client } = require("./utils/qdrantClient.cjs");
// Danh sách các từ khóa liên quan đến phạm vi tài liệu
const RELEVANT_KEYWORDS = [
  'service','jdatafeed','app','config','máy','dmz','liệu','docker','cập','cài','bước','trên','nhật','tra','thống','hành','mid','sso','start','kiểm','sau','lệnh','vận','chạy','fedmz','dụng','vào','hình','bsc','mục','api','log','tên','hub','giao','link','chọn','trong','tài','phần','file','theo','ứng','server','nếu','cụm','logs','giám','sát','com','clientconfig','đặt','lại','dẫn','thông','lưu','mới','portainer','sudo','rabbitmq','deploy','tin','mềm','dịch','haproxy','cần','yêu','cầu','đến','hướng','công','không','tham','đăng','container','bscopenapi','trị','hiện','ngày','với','socket','thì','kết','swarm','trường','thay','đổi','quản','trạng','động','phục','nối','chủ','bàn','chưa','thành','thị','thực'
];
const { addToHistory, getHistory } = require("./utils/chatHistory.cjs");
const crypto = require('crypto');

dotenv.config();

const app = express();
app.use(express.json());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const COLLECTION = "docs";

// Trang test
app.get("/", (req, res) => {
  // Bật UTF-8 cho trang HTML để gõ/hiển thị tiếng Việt đúng
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`
    <!DOCTYPE html>
    <html lang='vi'>
      <head>
        <meta charset='utf-8'>
        <title>Trợ lý tài liệu nội bộ</title>
        <meta name='viewport' content='width=device-width, initial-scale=1.0'>
        <link href='https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap' rel='stylesheet'>
        <style>
          body {
            font-family: 'Roboto', Arial, sans-serif;
            background: linear-gradient(135deg, #e3f2fd 0%, #f5f5f5 100%);
            min-height: 100vh;
            margin: 0;
            padding: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-start;
          }
          .container {
            max-width: 500px;
            width: 100%;
            margin: 40px auto 0 auto;
            background: #fff;
            border-radius: 18px;
            box-shadow: 0 4px 24px rgba(0,0,0,0.08);
            padding: 32px 24px 16px 24px;
            min-height: 70vh;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            justify-content: flex-end;
            position: relative;
          }
          h1 {
            text-align: center;
            color: #1976d2;
            font-size: 2em;
            margin-bottom: 18px;
            font-weight: 700;
          }
          .chat-container {
            flex: 1 1 auto;
            min-height: 320px;
            max-height: 60vh;
            overflow-y: auto;
            display: flex;
            flex-direction: column-reverse;
            gap: 12px;
            width: 100%;
            background: #f8fbff;
            border-radius: 12px;
            box-shadow: 0 2px 8px rgba(25,118,210,0.04);
            margin-bottom: 12px;
          }
          #chatForm {
            display: flex;
            gap: 10px;
            width: 100%;
            background: #fff;
            padding: 10px 0 0 0;
            position: static;
            box-shadow: none;
          }
          #questionInput {
            flex: 1;
            padding: 14px;
            border-radius: 8px;
            border: 1px solid #bdbdbd;
            font-size: 1em;
            outline: none;
            transition: border 0.2s;
          }
          #questionInput:focus {
            border: 1.5px solid #1976d2;
          }
          button {
            background: linear-gradient(90deg, #1976d2 60%, #64b5f6 100%);
            color: #fff;
            border: none;
            border-radius: 8px;
            padding: 0 22px;
            font-size: 1em;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 2px 8px rgba(25,118,210,0.08);
            transition: background 0.2s;
          }
          button:hover {
            background: linear-gradient(90deg, #1565c0 60%, #42a5f5 100%);
          }
          .message {
            display: flex;
            align-items: flex-start;
            gap: 12px;
            padding: 12px 16px;
            border-radius: 14px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.04);
            font-size: 1em;
            animation: fadeIn 0.4s;
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .question { background: #e3f2fd; border-bottom: 2px solid #90caf9; }
          .answer { background: #f5f5f5; border-bottom: 2px solid #bdbdbd; }
          .error { background: #ffebee; border-bottom: 2px solid #e57373; color: #d32f2f; }
          .avatar { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
          .timestamp { font-size: 0.9em; color: #999; margin-top: 4px; }
          .loading { color: #1976d2; font-style: italic; font-weight: 500; letter-spacing: 0.5px; }
          @media (max-width: 600px) {
            .container {
              max-width: 100vw;
              width: 100vw;
              min-height: 100vh;
              margin: 0;
              border-radius: 0;
              box-shadow: none;
              padding: 0 0 60px 0;
            }
            h1 { font-size: 1.1em; margin-bottom: 10px; }
            .chat-container { min-height: 50vh; max-height: 60vh; }
            #chatForm { padding: 8px 0 0 0; gap: 6px; }
            #questionInput { font-size: 0.95em; padding: 12px 8px; border-radius: 7px; }
            button { font-size: 0.95em; padding: 0 12px; border-radius: 7px; }
            .message { font-size: 0.95em; padding: 10px 8px; gap: 8px; }
            .avatar { width: 22px; height: 22px; }
          }
        </style>
      </head>
      <body>
        <div class='container'>
          <h1>Trợ lý tài liệu nội bộ</h1>
          <form id='chatForm'>
            <input type='text' id='questionInput' placeholder='Nhập câu hỏi về tài liệu nội bộ...'>
            <button type='submit'>Gửi</button>
          </form>
          <div id='chatHistory' class='chat-container'></div>
        </div>
        <script>\n
          const sessionId = localStorage.getItem('sessionId') || Math.random().toString(36).substring(7);\n
          localStorage.setItem('sessionId', sessionId);\n
          function formatTimestamp(date) { return new Date(date).toLocaleTimeString('vi-VN'); }\n
          function addMessageToChat(question, answer, error = false) {\n
            const chatHistory = document.getElementById('chatHistory');\n
            const timestamp = new Date();\n
              const questionDiv = document.createElement('div');
              questionDiv.className = 'message question';
              questionDiv.innerHTML = '<img class="avatar" src="https://i.imgur.com/8fKQ2gk.png" alt="user-anonymous">' +
                '<div><strong>Bạn:</strong> ' + question + '<div class="timestamp">' + formatTimestamp(timestamp) + '</div></div>';
              chatHistory.insertBefore(questionDiv, chatHistory.firstChild);
              // Câu trả lời
              const answerDiv = document.createElement('div');
              answerDiv.className = 'message ' + (error ? 'error' : 'answer');
              let cleanAnswer = answer;
              if (typeof cleanAnswer === 'string' && cleanAnswer.trim().startsWith('Không có trong tài liệu.')) {
                cleanAnswer = 'Không có trong tài liệu.';
              }
              answerDiv.innerHTML = '<img class="avatar" src="https://i.imgur.com/8fKQ2gk.png" alt="bot-anonymous">' +
                '<div><strong>Bot:</strong> ' + cleanAnswer + '<div class="timestamp">' + formatTimestamp(timestamp) + '</div></div>';
              chatHistory.insertBefore(answerDiv, chatHistory.firstChild);
          }\n
          async function loadChatHistory() {\n
            try {\n
              const response = await fetch('/history/' + sessionId);\n
              const history = await response.json();\n
              history.forEach(item => { addMessageToChat(item.question, item.answer); });\n
            } catch (error) { console.error('Lỗi khi tải lịch sử:', error); }\n
          }\n
          document.getElementById('chatForm').onsubmit = async function(e) {\n
            e.preventDefault();\n
            const input = document.getElementById('questionInput');\n
            const question = input.value.trim();\n
            if (!question) return;\n
            input.value = '';\n
            // Loading hiệu ứng\n
            const chatHistory = document.getElementById('chatHistory');\n
            const loadingDiv = document.createElement('div');\n
            loadingDiv.className = 'message answer loading';\n
            loadingDiv.innerHTML = '<img class="avatar" src="https://i.imgur.com/8QfQ8tG.png" alt="bot">' +\n
              '<div>Đang xử lý...</div>';\n
            chatHistory.insertBefore(loadingDiv, chatHistory.firstChild);\n
            try {\n
              const response = await fetch('/chat', {\n
                method: 'POST',\n
                headers: { 'Content-Type': 'application/json', 'X-Session-ID': sessionId },\n
                body: JSON.stringify({ question })\n
              });\n
              const data = await response.json();\n
              chatHistory.removeChild(loadingDiv);\n
              addMessageToChat(question, data.answer);\n
            } catch (error) {\n
              chatHistory.removeChild(loadingDiv);\n
              addMessageToChat(question, 'Có lỗi xảy ra: ' + error.message, true);\n
            }\n
          };\n
          loadChatHistory();\n
        </script>\n
      </body>\n
    </html>\n
  `);
});

// Endpoint để lấy lịch sử chat
app.get("/history/:sessionId", (req, res) => {
  const { sessionId } = req.params;
  const history = getHistory(sessionId);
  res.json(history);
});

app.post("/chat", async (req, res) => {
  try {
    let { question } = req.body;
    const sessionId = req.headers['x-session-id'] || crypto.randomBytes(16).toString('hex');
    if (!question) return res.status(400).json({ error: "Missing question" });

    // Xử lý ngôn ngữ tự nhiên đầu vào
    question = question
      .replace(/[\r\n]+/g, ' ') // loại bỏ xuống dòng thừa
      .replace(/\s+/g, ' ') // loại bỏ khoảng trắng thừa
      .replace(/["'`~!@#$%^&*()_+=\[\]{};:<>|\\/]+/g, '') // loại bỏ ký tự đặc biệt
      .trim();
    // Viết hoa đầu câu
    if (question.length > 0) question = question[0].toUpperCase() + question.slice(1);

    // Nhận diện chủ đề/section từ câu hỏi
    let detectedSection = null;
    const sectionKeywords = [
      { key: /làm việc từ xa|WFH|remote/i, section: 'Chính sách làm việc từ xa' },
      { key: /nghỉ phép|leave|holiday/i, section: 'Quy định về nghỉ phép' },
      { key: /giờ giấc|thời gian|check-in|check-out/i, section: 'Quy định về giờ giấc' },
      { key: /thiết bị|internet|hỗ trợ/i, section: 'Điều kiện về trang thiết bị' },
      { key: /an toàn|bảo mật|VPN/i, section: 'An toàn thông tin' },
      { key: /đánh giá|KPI|review/i, section: 'Đánh giá hiệu suất' },
      { key: /quy trình xin phép|xin phép WFH/i, section: 'Quy trình xin phép WFH' }
    ];
    for (const item of sectionKeywords) {
      if (item.key.test(question)) {
        detectedSection = item.section;
        break;
      }
    }

    // Tạo embedding cho câu hỏi
    const embedding = await openai.embeddings.create({
      model: "text-embedding-ada-002",
      input: question,
    });

    // Tăng số lượng context, nới lỏng score
    let search = await client.search(COLLECTION, {
      vector: embedding.data[0].embedding,
      limit: 80,
      score_threshold: 0.7
    });

    // Ưu tiên loại file phù hợp
    let preferredType = null;
    if (/word|docx|quy trình|biểu mẫu|form/i.test(question)) {
      preferredType = 'word';
    } else if (/markdown|md|hướng dẫn|handbook/i.test(question)) {
      preferredType = 'markdown';
    } else if (/pdf|báo cáo|report/i.test(question)) {
      preferredType = 'pdf';
    }
    if (preferredType) {
      const filtered = search.filter(s => s.payload.file_type === preferredType);
      if (filtered.length > 0) search = filtered;
    }

    // Ưu tiên context theo section nếu nhận diện được
    if (detectedSection) {
      const sectionFiltered = search.filter(s => s.payload.section && s.payload.section.includes(detectedSection));
      if (sectionFiltered.length > 0) search = sectionFiltered;
    }

    // Loại trùng lặp context
    const uniqueTexts = new Set();
    let sources = search.filter(result => {
      if (!result.payload.text) return false;
      if (uniqueTexts.has(result.payload.text)) return false;
      uniqueTexts.add(result.payload.text);
      return true;
    }).map((s, index) => ({
      text: s.payload.text,
      score: s.score,
      section: s.payload.section || `Đoạn ${index + 1}`,
      source_file: s.payload.source_file || 'Không rõ',
      file_type: s.payload.file_type || 'Không rõ'
    }));

    // Sắp xếp theo điểm giảm dần để lấy các đoạn liên quan nhất
    sources = sources.sort((a, b) => (b.score || 0) - (a.score || 0));

    // Nếu câu hỏi là lời chào, trả lời thân thiện
    if (/^(hello|hi|xin chào|chào|hey|alo)$/i.test(question.trim())) {
      const answer = "Xin chào, tôi có thể giúp gì cho bạn về tài liệu nội bộ?";
      addToHistory(sessionId, question, answer);
      return res.json({ answer, sessionId });
    }

    // Nếu không có context phù hợp, trả về thông báo ngắn gọn kèm nguồn như trước
    // Nếu điểm cao nhất nhỏ hơn ngưỡng thì thử chuẩn hóa câu hỏi rồi tìm lại
    const topScoreThreshold = 0.8;
    let highestScore = sources.length > 0 ? (sources[0].score || 0) : 0;
    if (sources.length === 0 || highestScore < topScoreThreshold) {
      // Chuẩn hóa câu hỏi: loại bỏ các từ như 'hướng dẫn', 'quy trình', 'cách', 'bước', chỉ giữ lại từ khóa chính
      let normalizedQuestion = question.replace(/hướng dẫn|quy trình|cách|bước|bước thực hiện|bước làm|bước cấu hình|bước setup|bước config|bước hướng dẫn|bước sử dụng|bước vận hành/gi, '').replace(/\s+/g, ' ').trim();
      if (normalizedQuestion !== question && normalizedQuestion.length > 0) {
        // Tạo lại embedding cho câu hỏi đã chuẩn hóa
        const embedding2 = await openai.embeddings.create({
          model: "text-embedding-ada-002",
          input: normalizedQuestion,
        });
        let search2 = await client.search(COLLECTION, {
          vector: embedding2.data[0].embedding,
          limit: 80,
          score_threshold: 0.7
        });
        // Loại trùng lặp context
        const uniqueTexts2 = new Set();
        let sources2 = search2.filter(result => {
          if (!result.payload.text) return false;
          if (uniqueTexts2.has(result.payload.text)) return false;
          uniqueTexts2.add(result.payload.text);
          return true;
        }).map((s, index) => ({
          text: s.payload.text,
          score: s.score,
          section: s.payload.section || `Đoạn ${index + 1}`,
          source_file: s.payload.source_file || 'Không rõ',
          file_type: s.payload.file_type || 'Không rõ'
        }));
        sources2 = sources2.sort((a, b) => (b.score || 0) - (a.score || 0));
        highestScore = sources2.length > 0 ? (sources2[0].score || 0) : 0;
        if (sources2.length > 0 && highestScore >= topScoreThreshold) {
          // Dùng lại logic context và citation cho câu hỏi đã chuẩn hóa
          const topK = 3;
          const topSources = sources2.slice(0, topK);
          const context = topSources.map(s => s.text).join("\n---\n");
          const citationCount = 2;
          const topCitations = topSources.slice(0, citationCount);
          const sourceDetails = topCitations.map(s => {
            let detail = `Nguồn: ${s.source_file} (${s.file_type})`;
            if (s.section) detail += `, ${s.section}`;
            return detail;
          }).join("\n");
          let sourceSummary = sourceDetails;
          let systemPrompt = "Bạn là trợ lý tài liệu nội bộ công ty. Chỉ trả lời đúng nội dung tài liệu bên dưới, tuyệt đối không bịa thêm, không suy diễn, không tổng hợp ngoài context, không dùng từ 'chúng ta' nếu không có trong tài liệu. Nếu không đủ thông tin, hãy trả lời 'Không có trong tài liệu'. Nếu context có đủ các bước, hãy liệt kê đầy đủ các bước theo thứ tự, không bỏ sót. Trả lời rõ ràng, súc tích, có dẫn nguồn, section, và highlight ý quan trọng.";
          let userPrompt = `Dựa vào tài liệu sau:\n${context}\n\nCâu hỏi: ${normalizedQuestion}\n\nYêu cầu:\n- Chỉ trả lời đúng nội dung tài liệu, tuyệt đối không bịa thêm, không suy diễn, không tổng hợp ngoài context, không dùng từ 'chúng ta' nếu không có trong tài liệu.\n- Nếu là quy trình, hãy trả lời từng bước rõ ràng, liệt kê đầy đủ các bước nếu context có đủ.\n- Nếu là chính sách, hãy liệt kê các quy định cụ thể.\n- Nếu là hướng dẫn, hãy trả lời chi tiết từng thao tác.\n- Luôn trích dẫn nguồn, section, và highlight ý chính.`;
          const response = await openai.chat.completions.create({
            model: "gpt-4",
            temperature: 0.7,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            max_tokens: 1500
          });
          let formattedAnswer = response.choices[0].message.content
            .replace(/\s*\d+\. /g, match => `\n${match}`)
            .replace(/\s*- /g, match => `\n- `)
            .replace(/\n{2,}/g, '\n')
            .replace(/Nguồn:/g, '\n> **Nguồn:**');
          let answerWithSource = formattedAnswer;
          if (sourceSummary && sourceSummary.trim().length > 0) {
            answerWithSource = `${formattedAnswer}\n\n---\n${sourceSummary}`;
          }
          addToHistory(sessionId, normalizedQuestion, answerWithSource);
          res.setHeader('Content-Type', 'application/json');
          return res.send(JSON.stringify({ answer: answerWithSource, sessionId }, null, 2));
        } else {
          // Nếu không có context phù hợp ở nhánh fallback thì chỉ trả về "Không có trong tài liệu." và không show nguồn
          const answer = `Không có trong tài liệu.`;
          addToHistory(sessionId, question, answer, true);
          res.setHeader('Content-Type', 'application/json');
          return res.send(JSON.stringify({ answer, sessionId, isOutOfScope: true }, null, 2));
        }
      }
      // Nếu vẫn không có thì trả lời như cũ
  const answer = `Không có trong tài liệu.`;
  addToHistory(sessionId, question, answer, true);
  res.setHeader('Content-Type', 'application/json');
  return res.send(JSON.stringify({ answer, sessionId, isOutOfScope: true }, null, 2));
    }

  // Lấy top-3 đoạn có điểm cao nhất làm context (đã được dedupe trước đó)
  const topK = 3;
    const topSources = sources.slice(0, topK);
    const context = topSources.map(s => s.text).join("\n---\n");
    // Chỉ trích dẫn top-2 nguồn trong câu trả lời để tránh show quá nhiều
    const citationCount = 2;
    const topCitations = topSources.slice(0, citationCount);
    const sourceDetails = topCitations.map(s => {
      let detail = `Nguồn: ${s.source_file} (${s.file_type})`;
      if (s.section) detail += `, ${s.section}`;
      return detail;
    }).join("\n");
    let sourceSummary = sourceDetails;

    // Prompt tối ưu hơn
    // Prompt động theo loại câu hỏi
  let systemPrompt = "Bạn là trợ lý tài liệu nội bộ công ty. Chỉ trả lời đúng nội dung tài liệu bên dưới, tuyệt đối không bịa thêm, không suy diễn, không tổng hợp ngoài context, không dùng từ 'chúng ta' nếu không có trong tài liệu. Nếu không đủ thông tin, hãy trả lời 'Không có trong tài liệu'. Nếu context có đủ các bước, hãy liệt kê đầy đủ các bước theo thứ tự, không bỏ sót. Trả lời rõ ràng, súc tích, có dẫn nguồn, section, và highlight ý quan trọng.";
  let userPrompt = `Dựa vào tài liệu sau:\n${context}\n\nCâu hỏi: ${question}\n\nYêu cầu:\n- Chỉ trả lời đúng nội dung tài liệu, tuyệt đối không bịa thêm, không suy diễn, không tổng hợp ngoài context, không dùng từ 'chúng ta' nếu không có trong tài liệu.\n- Nếu là quy trình, hãy trả lời từng bước rõ ràng, liệt kê đầy đủ các bước nếu context có đủ.\n- Nếu là chính sách, hãy liệt kê các quy định cụ thể.\n- Nếu là hướng dẫn, hãy trả lời chi tiết từng thao tác.\n- Luôn trích dẫn nguồn, section, và highlight ý chính.`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      temperature: 0.7,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 1500
    });

    // Chỉ gắn thông tin nguồn tóm tắt vào câu trả lời
    // Format lại câu trả lời: tự động xuống dòng cho các bước/quy định
    let formattedAnswer = response.choices[0].message.content
      .replace(/\s*\d+\. /g, match => `\n${match}`)
      .replace(/\s*- /g, match => `\n- `)
      .replace(/\n{2,}/g, '\n')
      .replace(/Nguồn:/g, '\n> **Nguồn:**');

    let answerWithSource = formattedAnswer;
    if (sourceSummary && sourceSummary.trim().length > 0) {
      answerWithSource = `${formattedAnswer}\n\n---\n${sourceSummary}`;
    }
    addToHistory(sessionId, question, answerWithSource);
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify({ answer: answerWithSource, sessionId }, null, 2));
  } catch (error) {
    console.error('Error details:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(process.env.PORT, () =>
  console.log(`✅ Server chạy tại http://localhost:${process.env.PORT}`)
);
