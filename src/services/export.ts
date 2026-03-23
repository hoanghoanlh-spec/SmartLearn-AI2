import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';
import pptxgen from 'pptxgenjs';
import { saveAs } from 'file-saver';
import { Question } from '../types';

export const exportToDocx = async (subjectName: string, questions: Question[]) => {
  const doc = new Document({
    creator: "SmartSheet AI",
    title: `Bài tập ${subjectName}`,
    description: "Ngân hàng câu hỏi trắc nghiệm tự động tạo bởi AI",
    sections: [{
      properties: {},
      children: [
        new Paragraph({
          text: `Bộ Câu Hỏi: ${subjectName}`,
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 }
        }),
        ...questions.flatMap((q, index) => {
          const children = [
            new Paragraph({
              children: [
                new TextRun({ text: `Câu ${index + 1}: `, bold: true }),
                new TextRun({ text: q.content })
              ],
              spacing: { before: 200, after: 100 }
            })
          ];

          if (q.type === 'multiple-choice' && q.options) {
            const labels = ['A', 'B', 'C', 'D'];
            q.options.forEach((opt, idx) => {
              children.push(
                new Paragraph({
                  children: [
                    new TextRun({ text: `${labels[idx]}. `, bold: true }),
                    new TextRun({ text: opt })
                  ],
                  indent: { left: 720 },
                  spacing: { after: 50 }
                })
              );
            });
          }

          return children;
        }),
        // Add Answers Section
        new Paragraph({
          text: `Đáp Án & Giải Thích Chi Tiết`,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 800, after: 400 },
          pageBreakBefore: true
        }),
        ...questions.flatMap((q, index) => {
          const isMultipleChoice = q.type === 'multiple-choice' && q.options;
          let correctAnswerLabel = q.correctAnswer;
          if (isMultipleChoice) {
            const idx = q.options!.indexOf(q.correctAnswer);
            if (idx >= 0) {
              const labels = ['A', 'B', 'C', 'D'];
              correctAnswerLabel = `${labels[idx]}. ${q.correctAnswer}`;
            }
          }
          return [
            new Paragraph({
              children: [
                new TextRun({ text: `Câu ${index + 1} - Đáp án: `, bold: true }),
                new TextRun({ text: correctAnswerLabel })
              ],
              spacing: { before: 200, after: 100 }
            }),
            new Paragraph({
              children: [
                new TextRun({ text: `Giải thích: `, italics: true }),
                new TextRun({ text: q.explanation })
              ],
              indent: { left: 720 },
              spacing: { after: 200 }
            })
          ];
        })
      ]
    }]
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `De_Thi_${subjectName.replace(/\s+/g, '_')}.docx`);
};

export const exportToPptx = async (subjectName: string, questions: Question[]) => {
  const pres = new pptxgen();
  pres.author = 'SmartSheet AI';
  pres.company = 'SmartSheet Education';
  pres.title = `Bài giảng ${subjectName}`;

  // Title Slide
  const slideTitle = pres.addSlide();
  slideTitle.addText(`Bộ Câu Hỏi Tương Tác: ${subjectName}`, {
    x: '10%', y: '40%', w: '80%', h: 1,
    fontSize: 44, bold: true, align: 'center', color: '363636'
  });
  slideTitle.addText('Tạo bởi SmartSheet AI Assistant', {
    x: '10%', y: '60%', w: '80%', h: 1,
    fontSize: 24, align: 'center', color: '666666'
  });

  // Questions
  questions.forEach((q, index) => {
    const slideQ = pres.addSlide();
    
    // Header
    slideQ.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.8, fill: '4A90E2' });
    slideQ.addText(`Câu ${index + 1}`, { x: 0.5, y: 0.1, w: 9, h: 0.6, color: 'FFFFFF', fontSize: 24, bold: true });
    
    // Question Content
    slideQ.addText(q.content, { x: 0.5, y: 1.2, w: 9, h: 1.5, fontSize: 28, bold: true, color: '363636', align: 'left' });

    // Options for Multiple Choice
    if (q.type === 'multiple-choice' && q.options) {
      const labels = ['A', 'B', 'C', 'D'];
      const startY = 3.0;
      q.options.forEach((opt, idx) => {
        const yPos = startY + (idx * 0.8);
        slideQ.addShape(pres.ShapeType.roundRect, { x: 0.5, y: yPos, w: 8.5, h: 0.6, fill: 'F3F4F6', line: { color: 'E5E7EB', width: 1 } });
        slideQ.addText(`${labels[idx]}. ${opt}`, { x: 0.7, y: yPos + 0.05, w: 8, h: 0.5, fontSize: 20, color: '4B5563', align: 'left' });
      });
    }

    // Answer Slide
    const slideA = pres.addSlide();
    slideA.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.8, fill: '10B981' });
    slideA.addText(`Giải Đáp Câu ${index + 1}`, { x: 0.5, y: 0.1, w: 9, h: 0.6, color: 'FFFFFF', fontSize: 24, bold: true });
    
    let correctAnswerLabel = q.correctAnswer;
    if (q.type === 'multiple-choice' && q.options) {
      const idx = q.options.indexOf(q.correctAnswer);
      if (idx >= 0) {
        correctAnswerLabel = `${['A', 'B', 'C', 'D'][idx]}. ${q.correctAnswer}`;
      }
    }

    slideA.addText(`Đáp án đúng: ${correctAnswerLabel}`, { x: 0.5, y: 1.5, w: 9, h: 1, fontSize: 32, bold: true, color: '10B981', align: 'center' });
    
    slideA.addShape(pres.ShapeType.roundRect, { x: 0.5, y: 3.0, w: 9, h: 2, fill: 'F8FAFC', line: { color: 'E2E8F0', width: 1 } });
    slideA.addText('Giải thích:', { x: 0.8, y: 3.2, w: 8.4, h: 0.4, fontSize: 18, bold: true, color: '64748B' });
    slideA.addText(q.explanation, { x: 0.8, y: 3.8, w: 8.4, h: 1, fontSize: 20, color: '334155', align: 'left' });
  });

  pres.writeFile({ fileName: `Bai_Giang_${subjectName.replace(/\s+/g, '_')}.pptx` });
};
