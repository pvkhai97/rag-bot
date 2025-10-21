const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');

const DOCS_DIR = path.join(__dirname, 'docs');

async function extractTextFromDocx(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err.message);
    return '';
  }
}

async function main() {
  const files = fs.readdirSync(DOCS_DIR);
  const docxFiles = files.filter(f => f.endsWith('.docx') && !f.startsWith('~$'));
  let allText = '';
  for (const file of docxFiles) {
    const filePath = path.join(DOCS_DIR, file);
    const text = await extractTextFromDocx(filePath);
    console.log(`--- ${file} ---`);
    console.log(text.slice(0, 1000)); // Hiển thị 1000 ký tự đầu tiên
    allText += '\n' + text;
  }
  // Lưu toàn bộ text ra file để tiện phân tích từ khóa
  fs.writeFileSync(path.join(__dirname, 'all_docs_text.txt'), allText);
  console.log('Đã lưu toàn bộ nội dung sang all_docs_text.txt');
}

main();
