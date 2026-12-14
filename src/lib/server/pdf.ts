import { extractText } from "unpdf";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

/**
 * Extracts readable text from a PDF binary buffer while enforcing size and header checks.
 */
export async function extractPdfText(buffer: Uint8Array): Promise<string> {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error("The uploaded PDF file is empty.");
  }
  if (buffer.byteLength > MAX_PDF_BYTES) {
    throw new Error("PDFs must be smaller than 10MB.");
  }

  const header = Buffer.from(buffer.subarray(0, 5)).toString("ascii");
  if (!header.startsWith("%PDF-")) {
    throw new Error("The uploaded file does not appear to be a valid PDF.");
  }

  const { text } = await extractText(buffer, { mergePages: true });
  const cleaned = text
    .replace(/\u0000/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  if (cleaned.length < 40) {
    throw new Error(
      "Could not extract readable text from this PDF. It may be scanned or image-only—try pasting your notes instead.",
    );
  }

  return cleaned;
}
