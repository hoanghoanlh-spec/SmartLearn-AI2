import { GoogleGenAI } from "@google/genai";
import { Question } from '../types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
}

export async function sendChatMessage(
  history: ChatMessage[],
  newMessage: string,
  contextQuestions: Question[] = []
): Promise<string> {
  const apiKey = localStorage.getItem('gemini_api_key') || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (!apiKey) throw new Error('Vui lòng cấu hình API Key trong phần Cài đặt.');

  const ai = new GoogleGenAI({ apiKey });

  let contextPrompt = "";
  if (contextQuestions && contextQuestions.length > 0) {
    contextPrompt = `
      Dưới đây là một số câu hỏi trắc nghiệm liên quan đến bối cảnh hiện tại:
      ${contextQuestions.map((q, i) => `Câu ${i + 1}: ${q.content}\nĐáp án đúng: ${q.correctAnswer}\nGiải thích: ${q.explanation}`).join('\n\n')}
      Bạn là một trợ lý ảo gia sư (AI Tutor) tận tâm. Hãy sử dụng thông tin trên (nếu phù hợp) để giải đáp thắc mắc của học sinh một cách dễ hiểu và tích cực.
    `;
  } else {
    contextPrompt = "Bạn là một gia sư AI thân thiện, trả lời ngắn gọn, dễ hiểu và truyền cảm hứng học tập.";
  }

  // Convert history to Gemini format
  const contents = [
    { role: 'user', parts: [{ text: contextPrompt }] },
    { role: 'model', parts: [{ text: "Chào bạn! Tôi là gia sư AI. Tôi có thể giúp gì cho quá trình học tập của bạn?" }] }
  ];

  history.forEach(msg => {
    contents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    });
  });

  contents.push({ role: 'user', parts: [{ text: newMessage }] });

  const userModel = localStorage.getItem('gemini_model') || 'gemini-3-pro-preview';
  
  const fallbackModels = [
    userModel,
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
    'gemini-2.5-flash'
  ].filter((v, i, a) => a.indexOf(v) === i);

  let lastError = null;
  
  for (const model of fallbackModels) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: contents,
      });
      return response.text || "Tôi không có câu trả lời vào lúc này.";
    } catch (error) {
      console.warn(`AI Tutor error using model ${model}, retrying...`, error);
      lastError = error;
    }
  }

  throw new Error(`Không thể kết nối với gia sư AI lúc này. Chi tiết: ${lastError?.toString() || ''}`);
}
