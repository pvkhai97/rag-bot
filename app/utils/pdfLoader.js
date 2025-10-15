import fs from "fs";
import pdf from "pdf-parse";

export async function loadPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdf(dataBuffer);
  const paragraphs = data.text
    .split("\n")
    .map(t => t.trim())
    .filter(t => t.length > 50);
  return paragraphs;
}