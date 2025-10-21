const fs = require('fs');

async function loadPDF(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Tách thành các đoạn có ý nghĩa
  const lines = content.split("\n");
  let currentSection = "";
  const sections = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Xử lý tiêu đề
    if (line.startsWith('#')) {
      currentSection = line.replace(/#/g, '').trim();
      continue;
    }

    // Bỏ qua dòng trống
    if (!line) continue;

    // Thu thập các dòng cho đến khi gặp tiêu đề tiếp theo
    let paragraph = line;
    while (i + 1 < lines.length && !lines[i + 1].startsWith('#') && lines[i + 1].trim()) {
      i++;
      paragraph += ' ' + lines[i].trim();
    }

    // Chỉ thêm đoạn văn đủ dài và có ý nghĩa
    if (paragraph.length >= 50) {
      sections.push({
        text: paragraph,
        section: currentSection
      });
    }
  }

  const paragraphs = sections.filter(s => s.text.length >= 50);

  return paragraphs.map(p => ({
    text: p.text,
    section: p.section || "Phần chưa phân loại"
  }));
}

module.exports = { loadPDF };