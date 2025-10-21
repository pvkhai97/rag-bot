const chatHistory = new Map();

function addToHistory(sessionId, question, answer) {
  if (!chatHistory.has(sessionId)) {
    chatHistory.set(sessionId, []);
  }
  chatHistory.get(sessionId).push({ question, answer, timestamp: new Date() });
  // Giữ tối đa 10 cuộc hội thoại gần nhất
  if (chatHistory.get(sessionId).length > 10) {
    chatHistory.get(sessionId).shift();
  }
}

function getHistory(sessionId) {
  return chatHistory.get(sessionId) || [];
}

module.exports = { addToHistory, getHistory };