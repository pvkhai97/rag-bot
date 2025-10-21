const fs = require('fs');
const path = require('path');

const TEXT_FILE = path.join(__dirname, 'all_docs_text.txt');

function extractKeywords(text, minLength = 3, minCount = 3) {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\d ]+/gu, ' ') // Loại bỏ ký tự đặc biệt
    .split(/\s+/)
    .filter(w => w.length >= minLength);
  const freq = {};
  words.forEach(w => {
    freq[w] = (freq[w] || 0) + 1;
  });
  // Lấy các từ xuất hiện nhiều nhất
  return Object.entries(freq)
    .filter(([w, c]) => c >= minCount)
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w);
}

function main() {
  const text = fs.readFileSync(TEXT_FILE, 'utf8');
  const keywords = extractKeywords(text, 3, 5); // Từ >=3 ký tự, xuất hiện >=5 lần
  console.log('Các từ khóa xuất hiện nhiều nhất:');
  console.log(keywords);
  fs.writeFileSync(path.join(__dirname, 'keywords.txt'), keywords.join('\n'));
  console.log('Đã lưu danh sách từ khóa ra keywords.txt');
}

main();
