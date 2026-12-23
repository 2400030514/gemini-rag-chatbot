import assert from "node:assert/strict";
import test from "node:test";
import { chunkText, extractDocument } from "../src/services/document.service.js";

function makeSinglePagePdf(text) {
  const content = `BT /F1 14 Tf 20 100 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

test("chunkText creates bounded chunks with overlap and no empty chunks", () => {
  const text = "word ".repeat(600);
  const chunks = chunkText(text, 100, 20);

  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length <= 100));
  assert.ok(chunks.every(Boolean));
  assert.equal(chunks[0].slice(-20).trim(), chunks[1].slice(0, 20).trim());
});

test("extractDocument reads TXT content and does not invent page numbers", async () => {
  const result = await extractDocument({
    originalname: "notes.txt",
    buffer: Buffer.from("A useful note about retrieval augmented generation."),
  });

  assert.equal(result.fileName, "notes.txt");
  assert.equal(result.chunks.length, 1);
  assert.equal(result.chunks[0].text, "A useful note about retrieval augmented generation.");
  assert.equal(result.chunks[0].pageNumber, undefined);
});

test("extractDocument rejects invalid UTF-8 text", async () => {
  await assert.rejects(
    extractDocument({
      originalname: "broken.txt",
      buffer: Buffer.from([0xc3, 0x28]),
    }),
    { code: "INVALID_TEXT_ENCODING" },
  );
});

test("extractDocument rejects fake PDF uploads", async () => {
  await assert.rejects(
    extractDocument({
      originalname: "document.pdf",
      buffer: Buffer.from("not a PDF"),
    }),
    { code: "INVALID_PDF" },
  );
});

test("extractDocument extracts PDF page text and source page number", async () => {
  const result = await extractDocument({
    originalname: "one-page.pdf",
    buffer: makeSinglePagePdf("A page one extraction test."),
  });

  assert.equal(result.chunks[0].text, "A page one extraction test.");
  assert.equal(result.chunks[0].pageNumber, 1);
});
