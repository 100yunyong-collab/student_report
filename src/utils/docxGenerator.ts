import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } from "docx";

/**
 * Parses markdown text and generates a beautiful Microsoft Word (.docx) document,
 * then triggers a download in the browser.
 */
export async function downloadReportAsDocx(markdownText: string, studentName: string = "학생") {
  // Clean markdown and split into lines
  const lines = markdownText.split("\n");
  const children: any[] = [];

  // Document Title Page / Header
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 400 },
      children: [
        new TextRun({
          text: "🎓 대입 학종 심층 상담 리포트",
          bold: true,
          size: 48, // 24pt
          font: "Malgun Gothic",
          color: "1E293B", // Deep Slate
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
      children: [
        new TextRun({
          text: `분석 대상: ${studentName} 학생 | 생성일자: ${new Date().toLocaleDateString("ko-KR")}`,
          color: "64748B", // Cool Gray
          size: 20, // 10pt
          font: "Malgun Gothic",
        }),
      ],
    })
  );

  // Helper to parse inline markdown bold text (e.g. "this is **bold** text")
  const parseInlineFormatting = (text: string): TextRun[] => {
    const runs: TextRun[] = [];
    const boldRegex = /\*\*([^*]+)\*\*/g;
    let lastIndex = 0;
    let match;

    // Remove markdown list indicators if present at the very beginning of the string
    let cleanText = text;
    if (cleanText.trim().startsWith("- ")) {
      cleanText = cleanText.trim().substring(2);
    } else if (cleanText.trim().startsWith("* ")) {
      cleanText = cleanText.trim().substring(2);
    }

    while ((match = boldRegex.exec(cleanText)) !== null) {
      const matchIndex = match.index;
      
      // Add plain text before match
      if (matchIndex > lastIndex) {
        runs.push(
          new TextRun({
            text: cleanText.substring(lastIndex, matchIndex),
            font: "Malgun Gothic",
            size: 22, // 11pt
            color: "334155", // Charcoal
          })
        );
      }

      // Add bold text
      runs.push(
        new TextRun({
          text: match[1],
          bold: true,
          color: "0F172A", // Dark Slate
          shading: {
            fill: "FEF08A", // Subtle yellow highlight for bold raw records if needed, or keep clean
          },
          font: "Malgun Gothic",
          size: 22,
        })
      );

      lastIndex = boldRegex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < cleanText.length) {
      runs.push(
        new TextRun({
          text: cleanText.substring(lastIndex),
          font: "Malgun Gothic",
          size: 22,
          color: "334155",
        })
      );
    }

    // If there were no bold parts
    if (runs.length === 0 && cleanText.length > 0) {
      runs.push(
        new TextRun({
          text: cleanText,
          font: "Malgun Gothic",
          size: 22,
          color: "334155",
        })
      );
    }

    return runs;
  };

  // Iterate over lines to build Word elements
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) {
      // Empty line -> space
      children.push(
        new Paragraph({
          spacing: { before: 100 },
        })
      );
      continue;
    }

    // Heading 1
    if (line.startsWith("# ")) {
      const cleanLine = line.substring(2).trim();
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 150 },
          children: [
            new TextRun({
              text: cleanLine,
              bold: true,
              color: "0F172A", // Darkest slate
              size: 32, // 16pt
              font: "Malgun Gothic",
            }),
          ],
        })
      );
    }
    // Heading 2
    else if (line.startsWith("## ")) {
      const cleanLine = line.substring(3).trim();
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 120 },
          children: [
            new TextRun({
              text: cleanLine,
              bold: true,
              color: "1E293B", // Slate
              size: 26, // 13pt
              font: "Malgun Gothic",
            }),
          ],
        })
      );
    }
    // Heading 3
    else if (line.startsWith("### ")) {
      const cleanLine = line.substring(4).trim();
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 200, after: 100 },
          children: [
            new TextRun({
              text: cleanLine,
              bold: true,
              color: "0369A1", // Blue accent
              size: 24, // 12pt
              font: "Malgun Gothic",
            }),
          ],
        })
      );
    }
    // Horizontal rule
    else if (line === "---") {
      children.push(
        new Paragraph({
          spacing: { before: 200, after: 200 },
          border: {
            bottom: {
              color: "E2E8F0",
              space: 1,
              style: BorderStyle.SINGLE,
              size: 6,
            },
          },
        })
      );
    }
    // Bullet lists
    else if (line.startsWith("- ") || line.startsWith("* ")) {
      const lineText = line.startsWith("- ") ? line.substring(2) : line.substring(2);
      children.push(
        new Paragraph({
          bullet: {
            level: 0,
          },
          spacing: { before: 80, after: 80 },
          children: parseInlineFormatting(lineText),
        })
      );
    }
    // Numbered lists or standard body lines
    else {
      // Standard body paragraph
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 100 },
          children: parseInlineFormatting(line),
        })
      );
    }
  }

  // Create document and package it
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: children,
      },
    ],
  });

  // Pack into base64 and trigger download
  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${studentName}_학종_심층_상담_리포트.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
