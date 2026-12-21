import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import { INOVARE_BRAND } from "@/types/domain";
import type {
  DocBlock,
  RenderedDocument,
  TextRun as DocTextRun,
} from "./templates";

const FONT_FAMILY = "Calibri";
const BODY_SIZE_HP = 21; // 10.5pt
const SMALL_SIZE_HP = 17; // 8.5pt
const COLOR_PRIMARY = INOVARE_BRAND.colors.primary.replace("#", ""); // 0D3B77
const COLOR_SECONDARY = INOVARE_BRAND.colors.secondary.replace("#", ""); // E4770C
const COLOR_TEXT = "1E293B";
const COLOR_MUTED = "4C5E76";
const COLOR_BORDER = "CBD5E1";
const COLOR_ZEBRA = "F8FAFC";

const MM_TO_TWIP = 56.6929;
function mm(value: number): number {
  return Math.round(value * MM_TO_TWIP);
}

// A4: 210mm x 297mm, margins left/right = 20mm -> printable width = 170mm
const A4_WIDTH_TWIP = mm(210);
const A4_HEIGHT_TWIP = mm(297);
const MARGIN_LEFT_MM = 20;
const MARGIN_RIGHT_MM = 20;
const MARGIN_TOP_MM = 24;
const MARGIN_BOTTOM_MM = 22;
const CONTENT_WIDTH_TWIP = mm(210 - MARGIN_LEFT_MM - MARGIN_RIGHT_MM);

function mapAlignment(align?: "left" | "center" | "right" | "justify") {
  switch (align) {
    case "center":
      return AlignmentType.CENTER;
    case "right":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function mapSpacingAfter(spacing?: "sm" | "md" | "lg"): number {
  switch (spacing) {
    case "sm":
      return 100;
    case "lg":
      return 260;
    default:
      return 160;
  }
}

/**
 * Remove caracteres de controle ilegais no XML 1.0 (mantém tab, LF e CR)
 * para evitar corrupção do arquivo .docx gerado.
 */
export function sanitizeXmlText(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function toDocxRuns(
  runs: DocTextRun[],
  options?: { size?: number; color?: string }
): TextRun[] {
  return runs.map(
    (run) =>
      new TextRun({
        text: sanitizeXmlText(run.text),
        bold: run.bold ?? false,
        italics: run.italic ?? false,
        font: FONT_FAMILY,
        size: options?.size ?? BODY_SIZE_HP,
        color: options?.color ?? COLOR_TEXT,
      })
  );
}

interface ParsedLogoImage {
  type: "png" | "jpg";
  buffer: Buffer;
  width: number;
  height: number;
}

function readPngDimensions(buf: Buffer): { w: number; h: number } | null {
  if (buf.length < 24) return null;
  if (
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return null;
  }
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (w <= 0 || h <= 0) return null;
  return { w, h };
}

function readJpegDimensions(buf: Buffer): { w: number; h: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const h = buf.readUInt16BE(offset + 5);
      const w = buf.readUInt16BE(offset + 7);
      if (w > 0 && h > 0) return { w, h };
      return null;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2) return null;
    offset += 2 + segLen;
  }
  return null;
}

function parseLogoDataUrl(dataUrl: string | null | undefined): ParsedLogoImage | null {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;

  const isPng = match[1] === "png";
  const buffer = Buffer.from(match[2], "base64");
  const dims = isPng ? readPngDimensions(buffer) : readJpegDimensions(buffer);
  const rawW = dims?.w ?? 180;
  const rawH = dims?.h ?? 60;

  const targetMaxH = 38;
  const targetMaxW = 150;
  const scale = Math.min(targetMaxH / rawH, targetMaxW / rawW, 1);

  return {
    type: isPng ? "png" : "jpg",
    buffer,
    width: Math.max(16, Math.round(rawW * scale)),
    height: Math.max(12, Math.round(rawH * scale)),
  };
}

function buildHeader(options?: {
  logoDataUrl?: string | null;
  companyName?: string;
}): Header {
  const parsedLogo = parseLogoDataUrl(options?.logoDataUrl);

  if (parsedLogo) {
    const leftWidth = Math.round(CONTENT_WIDTH_TWIP * 0.42);
    const rightWidth = CONTENT_WIDTH_TWIP - leftWidth;

    return new Header({
      children: [
        new Table({
          width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            bottom: {
              style: BorderStyle.SINGLE,
              size: 14,
              color: COLOR_SECONDARY,
            },
          },
          columnWidths: [leftWidth, rightWidth],
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  width: { size: leftWidth, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 0, bottom: 80, left: 0, right: 80 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0 },
                      children: [
                        new ImageRun({
                          type: parsedLogo.type,
                          data: parsedLogo.buffer,
                          transformation: {
                            width: parsedLogo.width,
                            height: parsedLogo.height,
                          },
                        }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: rightWidth, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 0, bottom: 80, left: 80, right: 0 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 0, after: 20 },
                      children: [
                        new TextRun({
                          text: sanitizeXmlText(
                            (options?.companyName || INOVARE_BRAND.name).toUpperCase()
                          ),
                          bold: true,
                          font: FONT_FAMILY,
                          size: 19,
                          color: COLOR_PRIMARY,
                        }),
                      ],
                    }),
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      spacing: { before: 0, after: 0 },
                      children: [
                        new TextRun({
                          text: INOVARE_BRAND.shortName,
                          italics: true,
                          font: FONT_FAMILY,
                          size: 15,
                          color: COLOR_MUTED,
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });
  }

  return new Header({
    children: [
      new Paragraph({
        spacing: { before: 0, after: 40 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 14, // ~1.75pt
            color: COLOR_SECONDARY,
            space: 6,
          },
        },
        children: [
          new TextRun({
            text: INOVARE_BRAND.name.toUpperCase(),
            bold: true,
            font: FONT_FAMILY,
            size: 20,
            color: COLOR_PRIMARY,
          }),
          new TextRun({
            text: `   ·   ${INOVARE_BRAND.tagline}`,
            font: FONT_FAMILY,
            size: 16,
            color: COLOR_MUTED,
            italics: true,
          }),
        ],
      }),
    ],
  });
}

function buildFooter(): Footer {
  return new Footer({
    children: [
      new Table({
        width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
          bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        },
        columnWidths: [
          Math.round(CONTENT_WIDTH_TWIP * 0.78),
          Math.round(CONTENT_WIDTH_TWIP * 0.22),
        ],
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: {
                  size: Math.round(CONTENT_WIDTH_TWIP * 0.78),
                  type: WidthType.DXA,
                },
                margins: { top: 80, bottom: 0, left: 0, right: 80 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: INOVARE_BRAND.website,
                        bold: true,
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_PRIMARY,
                      }),
                      new TextRun({
                        text: "  ·  Modelo de referência · adapte à convenção coletiva da categoria",
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_MUTED,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: {
                  size: Math.round(CONTENT_WIDTH_TWIP * 0.22),
                  type: WidthType.DXA,
                },
                margins: { top: 80, bottom: 0, left: 0, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: "Página ",
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_MUTED,
                      }),
                      new TextRun({
                        children: [PageNumber.CURRENT],
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_PRIMARY,
                        bold: true,
                      }),
                      new TextRun({
                        text: " de ",
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_MUTED,
                      }),
                      new TextRun({
                        children: [PageNumber.TOTAL_PAGES],
                        font: FONT_FAMILY,
                        size: SMALL_SIZE_HP - 1,
                        color: COLOR_PRIMARY,
                        bold: true,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildStyledTable(
  block: Extract<DocBlock, { type: "table" }>
): Table {
  const colCount = block.headers.length;
  const pcts =
    block.colWidthsPct && block.colWidthsPct.length === colCount
      ? block.colWidthsPct
      : block.headers.map(() => 100 / colCount);
  const pctSum = pcts.reduce((acc, v) => acc + v, 0);
  const colWidths = pcts.map((p) =>
    Math.round((p / pctSum) * CONTENT_WIDTH_TWIP)
  );

  const subtleBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: COLOR_BORDER,
  };

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: block.headers.map((headerText, idx) => {
      return new TableCell({
        width: { size: colWidths[idx], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: {
          type: ShadingType.CLEAR,
          color: "auto",
          fill: COLOR_PRIMARY,
        },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_PRIMARY },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_SECONDARY },
          left: subtleBorder,
          right: subtleBorder,
        },
        margins: { top: 100, bottom: 100, left: 120, right: 120 },
        children: [
          new Paragraph({
            alignment: mapAlignment(block.align?.[idx] ?? "left"),
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: headerText,
                bold: true,
                font: FONT_FAMILY,
                size: 19,
                color: "FFFFFF",
              }),
            ],
          }),
        ],
      });
    }),
  });

  const bodyRows = block.rows.map((cells, rowIdx) => {
    const fill = rowIdx % 2 === 1 ? COLOR_ZEBRA : "FFFFFF";
    return new TableRow({
      cantSplit: true,
      children: cells.map((cellText, colIdx) => {
        return new TableCell({
          width: { size: colWidths[colIdx], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          shading: {
            type: ShadingType.CLEAR,
            color: "auto",
            fill,
          },
          borders: {
            top: subtleBorder,
            bottom: subtleBorder,
            left: subtleBorder,
            right: subtleBorder,
          },
          margins: { top: 90, bottom: 90, left: 120, right: 120 },
          children: [
            new Paragraph({
              alignment: mapAlignment(block.align?.[colIdx] ?? "left"),
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: cellText,
                  font: FONT_FAMILY,
                  size: 19,
                  color: COLOR_TEXT,
                }),
              ],
            }),
          ],
        });
      }),
    });
  });

  return new Table({
    width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    rows: [headerRow, ...bodyRows],
  });
}

function buildSignaturesTable(
  block: Extract<DocBlock, { type: "signatures" }>
): Table {
  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const items = block.items;

  // Se houver apenas 1 assinatura (ex.: Comunicado), centraliza em 1 coluna
  if (items.length === 1) {
    const sig = items[0];
    return new Table({
      width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [CONTENT_WIDTH_TWIP],
      borders: {
        top: noBorder,
        bottom: noBorder,
        left: noBorder,
        right: noBorder,
        insideHorizontal: noBorder,
        insideVertical: noBorder,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
              margins: {
                top: 480,
                bottom: 80,
                left: mm(32),
                right: mm(32),
              },
              children: buildSignatureCellParagraphs(sig),
            }),
          ],
        }),
      ],
    });
  }

  const colWidth = Math.floor(CONTENT_WIDTH_TWIP / 2);
  const rows: TableRow[] = [];

  for (let i = 0; i < items.length; i += 2) {
    const leftItem = items[i];
    const rightItem = items[i + 1];

    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            margins: { top: 440, bottom: 120, left: 60, right: 260 },
            children: buildSignatureCellParagraphs(leftItem),
          }),
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            margins: { top: 440, bottom: 120, left: 260, right: 60 },
            children: rightItem
              ? buildSignatureCellParagraphs(rightItem)
              : [new Paragraph({ children: [] })],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: CONTENT_WIDTH_TWIP, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [colWidth, colWidth],
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows,
  });
}

function buildSignatureCellParagraphs(sig: {
  label: string;
  name?: string;
  detail?: string;
}): Paragraph[] {
  const paras: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40 },
      border: {
        top: {
          style: BorderStyle.SINGLE,
          size: 6,
          color: COLOR_PRIMARY,
          space: 4,
        },
      },
      children: [
        new TextRun({
          text: sig.label,
          bold: true,
          font: FONT_FAMILY,
          size: 18,
          color: COLOR_PRIMARY,
        }),
      ],
    }),
  ];

  if (sig.name) {
    paras.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 20 },
        children: [
          new TextRun({
            text: sig.name,
            bold: true,
            font: FONT_FAMILY,
            size: 18,
            color: COLOR_TEXT,
          }),
        ],
      })
    );
  }

  if (sig.detail) {
    paras.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text: sig.detail,
            font: FONT_FAMILY,
            size: 16,
            color: COLOR_MUTED,
          }),
        ],
      })
    );
  }

  return paras;
}

function renderBlock(block: DocBlock): Array<Paragraph | Table> {
  switch (block.type) {
    case "heading":
      return [
        new Paragraph({
          keepNext: true,
          spacing: { before: 220, after: 90 },
          border:
            block.level === 2
              ? {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: 4,
                    color: COLOR_BORDER,
                    space: 3,
                  },
                }
              : undefined,
          children: [
            new TextRun({
              text: block.text,
              bold: true,
              font: FONT_FAMILY,
              size: block.level === 1 ? 24 : BODY_SIZE_HP,
              color: COLOR_PRIMARY,
            }),
          ],
        }),
      ];

    case "paragraph":
      return [
        new Paragraph({
          alignment: mapAlignment(block.align),
          spacing: {
            before: 0,
            after: mapSpacingAfter(block.spacingAfter),
            line: 276, // 1.15x
          },
          children: toDocxRuns(block.runs),
        }),
      ];

    case "bullets":
      return block.items.map(
        (itemRuns, idx) =>
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: 420, hanging: 200 },
            spacing: {
              before: 0,
              after: idx === block.items.length - 1 ? 180 : 80,
              line: 268,
            },
            children: [
              new TextRun({
                text: "•  ",
                bold: true,
                font: FONT_FAMILY,
                size: BODY_SIZE_HP,
                color: COLOR_SECONDARY,
              }),
              ...toDocxRuns(itemRuns),
            ],
          })
      );

    case "table":
      return [
        buildStyledTable(block),
        new Paragraph({
          spacing: { before: 0, after: 140 },
          children: [],
        }),
      ];

    case "signatures":
      return [buildSignaturesTable(block)];
  }
}

/**
 * Gera um arquivo .docx editável (Buffer) a partir do documento estruturado RenderedDocument.
 * Mantém fidelidade visual com o Preview HTML e aplica a identidade visual Inovare Contabilidade.
 */
export interface BuildDocxOptions {
  logoDataUrl?: string | null;
  companyName?: string;
}

export async function buildDocxBuffer(
  doc: RenderedDocument,
  options?: BuildDocxOptions
): Promise<Buffer> {
  const titleBlock: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 60 },
      children: [
        new TextRun({
          text: doc.title,
          bold: true,
          font: FONT_FAMILY,
          size: 28, // 14pt
          color: COLOR_PRIMARY,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 220 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 8,
          color: COLOR_SECONDARY,
          space: 8,
        },
      },
      children: [
        new TextRun({
          text: doc.subtitle,
          italics: true,
          font: FONT_FAMILY,
          size: 19,
          color: COLOR_MUTED,
        }),
      ],
    }),
  ];

  const bodyChildren: Array<Paragraph | Table> = [...titleBlock];
  for (const block of doc.blocks) {
    bodyChildren.push(...renderBlock(block));
  }

  const wordDoc = new Document({
    creator: INOVARE_BRAND.name,
    title: doc.title,
    description: `${doc.subtitle} - ${INOVARE_BRAND.name}`,
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: BODY_SIZE_HP,
            color: COLOR_TEXT,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIP,
              height: A4_HEIGHT_TWIP,
            },
            margin: {
              top: mm(MARGIN_TOP_MM),
              bottom: mm(MARGIN_BOTTOM_MM),
              left: mm(MARGIN_LEFT_MM),
              right: mm(MARGIN_RIGHT_MM),
              header: mm(10),
              footer: mm(10),
            },
          },
        },
        headers: {
          default: buildHeader(options),
        },
        footers: {
          default: buildFooter(),
        },
        children: bodyChildren,
      },
    ],
  });

  const buffer = await Packer.toBuffer(wordDoc);
  return Buffer.from(buffer);
}
