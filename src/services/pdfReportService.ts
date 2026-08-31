export interface PdfMetric {
  label: string;
  value: string;
}

export interface PdfQuestionEvaluation {
  question: string;
  score: number;
  skipped: boolean;
  answer: string;
  feedback: string;
  codeSolution?: string;
  codeLanguage?: string;
  strengths?: string[];
  weaknesses?: string[];
}

export interface InterviewPdfReport {
  filename: string;
  role: string;
  industry: string;
  date: string;
  score: number;
  answeredCount: number;
  totalQuestions: number;
  skippedCount: number;
  coverageScore: number;
  executiveVerdict: string;
  pillars: PdfMetric[];
  metrics: PdfMetric[];
  strengths: string[];
  focusAreas: string[];
  questions: PdfQuestionEvaluation[];
}

const PAGE_MARGIN = 16;
const CONTENT_WIDTH = 210 - PAGE_MARGIN * 2;
const PAGE_BOTTOM = 281;

const pdfSafeText = (value: unknown) => String(value ?? '')
  .replaceAll('\u2013', '-')
  .replaceAll('\u2014', '-')
  .replaceAll('\u2018', "'")
  .replaceAll('\u2019', "'")
  .replaceAll('\u201c', '"')
  .replaceAll('\u201d', '"')
  .replaceAll('\u2022', '-')
  .replaceAll('\u00b7', '-')
  .replaceAll('\u2026', '...');

export async function createInterviewPdf(report: InterviewPdfReport): Promise<import('jspdf').jsPDF> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  let cursorY = 18;

  const addPage = () => {
    pdf.addPage();
    cursorY = 18;
  };

  const ensureSpace = (height: number) => {
    if (cursorY + height > PAGE_BOTTOM) addPage();
  };

  const writeWrapped = (
    text: string,
    options: { size?: number; color?: [number, number, number]; indent?: number; lineHeight?: number } = {},
  ) => {
    const size = options.size ?? 10;
    const indent = options.indent ?? 0;
    const lineHeight = options.lineHeight ?? size * 0.42;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...(options.color ?? [55, 65, 81]));
    const lines = pdf.splitTextToSize(pdfSafeText(text), CONTENT_WIDTH - indent);

    for (const line of lines) {
      ensureSpace(lineHeight + 1);
      pdf.text(line, PAGE_MARGIN + indent, cursorY);
      cursorY += lineHeight;
    }
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(12);
    cursorY += 3;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(17, 24, 39);
    pdf.text(pdfSafeText(title), PAGE_MARGIN, cursorY);
    cursorY += 7;
  };

  const writeLabelValueGrid = (items: PdfMetric[], columns = 3) => {
    const gap = 3;
    const boxWidth = (CONTENT_WIDTH - gap * (columns - 1)) / columns;
    const boxHeight = 18;

    items.forEach((item, index) => {
      if (index % columns === 0) ensureSpace(boxHeight + 3);
      const column = index % columns;
      const x = PAGE_MARGIN + column * (boxWidth + gap);
      pdf.setFillColor(249, 250, 251);
      pdf.setDrawColor(229, 231, 235);
      pdf.roundedRect(x, cursorY, boxWidth, boxHeight, 2, 2, 'FD');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(107, 114, 128);
      pdf.text(pdfSafeText(item.label).toUpperCase(), x + 3, cursorY + 5);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.setTextColor(17, 24, 39);
      pdf.text(pdfSafeText(item.value), x + 3, cursorY + 12.5);

      if (column === columns - 1 || index === items.length - 1) cursorY += boxHeight + 3;
    });
  };

  pdf.setFillColor(13, 148, 136);
  pdf.rect(0, 0, 210, 5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(13, 148, 136);
  pdf.text('AURA AI INTERVIEW COACH', PAGE_MARGIN, cursorY);
  cursorY += 8;
  pdf.setFontSize(22);
  pdf.setTextColor(17, 24, 39);
  pdf.text('Candidate Performance Report', PAGE_MARGIN, cursorY);
  cursorY += 7;
  writeWrapped(`${report.role} - ${report.industry} - ${report.date}`, { size: 9, color: [107, 114, 128] });
  cursorY += 3;

  pdf.setFillColor(240, 253, 250);
  pdf.setDrawColor(153, 246, 228);
  pdf.roundedRect(PAGE_MARGIN, cursorY, 34, 27, 3, 3, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(24);
  pdf.setTextColor(13, 148, 136);
  pdf.text(String(report.score), PAGE_MARGIN + 17, cursorY + 13, { align: 'center' });
  pdf.setFontSize(7);
  pdf.setTextColor(75, 85, 99);
  pdf.text('OVERALL SCORE', PAGE_MARGIN + 17, cursorY + 21, { align: 'center' });

  const summaryX = PAGE_MARGIN + 40;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(17, 24, 39);
  pdf.text('Executive assessment', summaryX, cursorY + 4);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(55, 65, 81);
  const verdictLines = pdf.splitTextToSize(pdfSafeText(report.executiveVerdict), CONTENT_WIDTH - 40);
  pdf.text(verdictLines, summaryX, cursorY + 9);
  cursorY += Math.max(29, verdictLines.length * 3.8 + 11);
  writeWrapped(
    `Answered ${report.answeredCount} of ${Math.max(report.totalQuestions, 1)} - `
      + `${report.skippedCount} skipped - Coverage ${report.coverageScore}%`,
    { size: 8.5, color: [107, 114, 128] },
  );

  writeSectionTitle('Evaluation pillars');
  writeLabelValueGrid(report.pillars, 3);

  writeSectionTitle('Measured performance');
  writeLabelValueGrid(report.metrics, 4);

  const writeBulletSection = (title: string, items: string[]) => {
    writeSectionTitle(title);
    if (items.length === 0) {
      writeWrapped('No items recorded.', { size: 9 });
      return;
    }
    items.slice(0, 5).forEach((item) => writeWrapped(`- ${item}`, { size: 9, indent: 2 }));
  };

  writeBulletSection('Key strengths', report.strengths);
  writeBulletSection('Focus areas', report.focusAreas);
  writeSectionTitle('Question-by-question assessment');

  report.questions.forEach((question, index) => {
    ensureSpace(28);
    pdf.setDrawColor(229, 231, 235);
    pdf.line(PAGE_MARGIN, cursorY, PAGE_MARGIN + CONTENT_WIDTH, cursorY);
    cursorY += 6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(17, 24, 39);
    const heading = `Question ${index + 1} - ${question.skipped ? 'Skipped' : `${question.score}%`}`;
    pdf.text(pdfSafeText(heading), PAGE_MARGIN, cursorY);
    cursorY += 5;
    writeWrapped(question.question, { size: 9.5, color: [17, 24, 39] });
    cursorY += 1;
    writeWrapped(`Candidate answer: ${question.answer || 'No answer recorded.'}`, { size: 8.5 });

    if (question.codeSolution) {
      writeWrapped(
        `Code solution${question.codeLanguage ? ` (${question.codeLanguage})` : ''}:\n${question.codeSolution}`,
        { size: 7.5, indent: 2, color: [31, 41, 55] },
      );
    }

    writeWrapped(`How to improve: ${question.feedback || 'No feedback available.'}`, { size: 8.5 });
    if (question.strengths?.length) {
      writeWrapped(`Worked well: ${question.strengths.join(' - ')}`, { size: 8, color: [4, 120, 87] });
    }
    if (question.weaknesses?.length) {
      writeWrapped(`Fix next time: ${question.weaknesses.join(' - ')}`, { size: 8, color: [180, 83, 9] });
    }
    cursorY += 3;
  });

  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(156, 163, 175);
    pdf.text(`Aura AI Interview Coach - Page ${page} of ${pageCount}`, 105, 290, { align: 'center' });
  }

  return pdf;
}

export async function downloadInterviewPdf(report: InterviewPdfReport): Promise<void> {
  const pdf = await createInterviewPdf(report);
  pdf.save(report.filename);
}
