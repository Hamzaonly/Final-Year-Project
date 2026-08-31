import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import {
  parseResumeProfileLocally,
  type ResumeProfile,
} from '@/src/services/resumeProfileParser';

export type { ResumeProfile };
export { parseResumeProfileLocally };

// Vite-friendly worker so PDF text extraction works in the browser.
GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

/** Extract plain text from a PDF File in the browser. */
export async function extractPdfText(file: File): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await getDocument({ data, useSystemFonts: true }).promise;
  const pages: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ('str' in item ? String(item.str || '') : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (line) pages.push(line);
  }

  return pages.join('\n').trim();
}

export async function extractResumeText(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const isPdf = file.type === 'application/pdf' || extension === 'pdf';
  if (isPdf) return extractPdfText(file);
  return file.text();
}
