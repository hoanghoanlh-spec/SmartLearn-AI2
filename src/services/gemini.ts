import { GoogleGenAI } from "@google/genai";

const MODELS = ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];

export interface Question {
  id: string;
  subjectId: string;
  content: string;
  type: 'multiple-choice' | 'essay';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export async function generateQuestionsFromContent(
  content: string,
  subjectId: string,
  difficulty: string,
  count: number = 5
): Promise<Question[]> {
  const apiKey = localStorage.getItem('gemini_api_key') || import.meta.env.VITE_GEMINI_API_KEY;
  const userModel = localStorage.getItem('gemini_model') || 'gemini-3-pro-preview';
  
  if (!apiKey) {
    throw new Error('Vui lòng cấu hình API Key trong phần Cài đặt.');
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    Dựa trên nội dung sau đây, hãy tạo ra ${count} câu hỏi học tập bám sát chương trình giáo dục phổ thông.
    Độ khó: ${difficulty}.
    Môn học ID: ${subjectId}.
    
    Nội dung:
    ${content}
    
    Yêu cầu định dạng JSON trả về là một mảng các đối tượng với cấu trúc:
    {
      "id": "chuỗi ngẫu nhiên",
      "subjectId": "${subjectId}",
      "content": "nội dung câu hỏi",
      "type": "multiple-choice" hoặc "essay",
      "options": ["A...", "B...", "C...", "D..."] (chỉ dành cho multiple-choice),
      "correctAnswer": "đáp án đúng",
      "explanation": "giải thích chi tiết",
      "difficulty": "${difficulty}"
    }
    
    Chỉ trả về JSON, không kèm theo văn bản giải thích nào khác.
  `;

  const fallbackModels = [
    userModel,
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
    'gemini-2.5-flash'
  ].filter((v, i, a) => a.indexOf(v) === i); // Unique models

  let lastError = null;

  for (const model of fallbackModels) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
        }
      });

      let text = response.text;
      if (!text) throw new Error("Không nhận được phản hồi từ AI");
      
      text = text.trim();
      if (text.startsWith("\`\`\`")) {
        const lines = text.split("\\n");
        lines.shift();
        if (lines[lines.length - 1].trim() === "\`\`\`") {
          lines.pop();
        }
        text = lines.join("\\n").trim();
      }
      
      return JSON.parse(text) as Question[];
    } catch (error) {
      console.warn(`Lỗi với model ${model}, tự động retry bằng fallback...`, error);
      lastError = error;
    }
  }

  throw new Error(`Tất cả các model đều thất bại. Chi tiết: ${lastError?.toString()}`);
}

export async function getAIExplanation(question: string, userAnswer: string, correctAnswer: string): Promise<string> {
  const apiKey = localStorage.getItem('gemini_api_key') || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  const userModel = localStorage.getItem('gemini_model') || 'gemini-3-pro-preview';
  if (!apiKey) return "Vui lòng cấu hình API Key để nhận giải thích từ AI.";

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    Câu hỏi: ${question}
    Câu trả lời của người dùng: ${userAnswer}
    Đáp án đúng: ${correctAnswer}
    
    Hãy đóng vai một giáo viên tận tâm, giải thích tại sao đáp án đó là đúng và người dùng đã nhầm lẫn ở đâu (nếu có). Trình bày ngắn gọn, dễ hiểu bằng tiếng Việt.
  `;

  const fallbackModels = [
    userModel,
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
    'gemini-2.5-flash'
  ].filter((v, i, a) => a.indexOf(v) === i); // Unique models

  for (const model of fallbackModels) {
    try {
      const response = await ai.models.generateContent({
        model: model,
        contents: [{ parts: [{ text: prompt }] }],
      });
      return response.text || "Không thể tạo giải thích lúc này.";
    } catch (error) {
      console.warn(`Lỗi giải thích với model ${model}, retry...`);
    }
  }
  return "Tất cả model đều từ chối yêu cầu. Mạng quá tải hoặc API Key hết hạn.";
}
