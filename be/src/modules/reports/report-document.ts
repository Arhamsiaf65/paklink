import PDFDocument from "pdfkit";

/**
 * A small layout toolkit over pdfkit so every report looks the same: a branded header, a row of headline figures,
 * titled sections with tables that repeat their header across pages, and a numbered footer. Reports describe what
 * to show; this file decides how it looks.
 */

const INK = "#0D1B30";
const MUTED = "#5B6B7A";
const LINE = "#D5DCE2";
const BRAND = "#0A8379";
const BAND = "#E6F4F2";
const ZEBRA = "#F6F8F9";

const PAGE_MARGIN = 40;
const ROW_HEIGHT = 20;
const FOOTER_SPACE = 36;

export interface Figure {
    label: string;
    value: string;
}

export interface Column {
    header: string;
    /** Share of the table width; the columns of one table should add up to about 1. */
    width: number;
    align?: "left" | "right";
}

export type Row = string[];

export class ReportDocument {
    private readonly doc: InstanceType<typeof PDFDocument>;
    private readonly chunks: Buffer[] = [];

    constructor(
        private readonly title: string,
        subtitle: string,
    ) {
        this.doc = new PDFDocument({ size: "A4", margin: PAGE_MARGIN, bufferPages: true, info: { Title: title, Author: "PakLink" } });
        this.doc.on("data", (chunk: Buffer) => this.chunks.push(chunk));
        this.drawHeader(subtitle);
    }

    private get contentWidth() {
        return this.doc.page.width - PAGE_MARGIN * 2;
    }

    private get bottomLimit() {
        return this.doc.page.height - PAGE_MARGIN - FOOTER_SPACE;
    }

    private drawHeader(subtitle: string) {
        const { doc } = this;
        doc.rect(0, 0, doc.page.width, 6).fill(BRAND);
        doc.fillColor(BRAND).font("Helvetica-Bold").fontSize(20).text("PakLink", PAGE_MARGIN, 26, { continued: true });
        doc.fillColor(MUTED).font("Helvetica").fontSize(10).text("   Smart Vehicle Network", { baseline: "alphabetic" });
        doc.fillColor(INK).font("Helvetica-Bold").fontSize(18).text(this.title, PAGE_MARGIN, 62);
        doc.fillColor(MUTED).font("Helvetica").fontSize(10).text(subtitle, PAGE_MARGIN, doc.y + 2);
        doc.moveTo(PAGE_MARGIN, doc.y + 10).lineTo(PAGE_MARGIN + this.contentWidth, doc.y + 10).strokeColor(LINE).lineWidth(1).stroke();
        doc.y += 22;
    }

    private ensureSpace(height: number) {
        if (this.doc.y + height > this.bottomLimit) {
            this.doc.addPage();
            this.doc.y = PAGE_MARGIN;
        }
    }

    /** A row of headline figures, up to four to a line. */
    figures(items: Figure[]) {
        const perRow = 4;
        const gap = 10;
        const boxWidth = (this.contentWidth - gap * (perRow - 1)) / perRow;
        const boxHeight = 52;
        for (let start = 0; start < items.length; start += perRow) {
            this.ensureSpace(boxHeight + 10);
            const top = this.doc.y;
            items.slice(start, start + perRow).forEach((item, index) => {
                const left = PAGE_MARGIN + index * (boxWidth + gap);
                this.doc.roundedRect(left, top, boxWidth, boxHeight, 6).fill(BAND);
                this.doc.fillColor(MUTED).font("Helvetica").fontSize(8.5).text(item.label.toUpperCase(), left + 10, top + 9, { width: boxWidth - 20, characterSpacing: 0.4 });
                this.doc.fillColor(INK).font("Helvetica-Bold").fontSize(15).text(item.value, left + 10, top + 25, { width: boxWidth - 20, lineBreak: false, ellipsis: true });
            });
            this.doc.y = top + boxHeight + 10;
        }
        this.doc.moveDown(0.4);
    }

    section(heading: string, note?: string) {
        this.ensureSpace(60);
        this.doc.fillColor(INK).font("Helvetica-Bold").fontSize(12.5).text(heading, PAGE_MARGIN, this.doc.y + 6);
        if (note) this.doc.fillColor(MUTED).font("Helvetica").fontSize(9).text(note, PAGE_MARGIN, this.doc.y + 1);
        this.doc.y += 6;
    }

    paragraph(text: string) {
        this.ensureSpace(24);
        this.doc.fillColor(MUTED).font("Helvetica").fontSize(10).text(text, PAGE_MARGIN, this.doc.y, { width: this.contentWidth });
        this.doc.moveDown(0.6);
    }

    /** A table whose header repeats on every page it spans. An empty table says so instead of drawing nothing. */
    table(columns: Column[], rows: Row[], emptyText = "Nothing to show for this period.") {
        const { doc } = this;
        const totalShare = columns.reduce((sum, column) => sum + column.width, 0);
        const widths = columns.map((column) => (column.width / totalShare) * this.contentWidth);

        const drawRow = (cells: string[], options: { header?: boolean; zebra?: boolean }) => {
            const top = doc.y;
            if (options.header) doc.rect(PAGE_MARGIN, top, this.contentWidth, ROW_HEIGHT).fill(BRAND);
            else if (options.zebra) doc.rect(PAGE_MARGIN, top, this.contentWidth, ROW_HEIGHT).fill(ZEBRA);
            let left = PAGE_MARGIN;
            cells.forEach((cell, index) => {
                const column = columns[index]!;
                doc.fillColor(options.header ? "#FFFFFF" : INK).font(options.header ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
                doc.text(cell, left + 6, top + 6, { width: widths[index]! - 12, height: ROW_HEIGHT - 8, align: column.align ?? "left", lineBreak: false, ellipsis: true });
                left += widths[index]!;
            });
            doc.y = top + ROW_HEIGHT;
        };

        this.ensureSpace(ROW_HEIGHT * 3);
        drawRow(columns.map((column) => column.header), { header: true });
        if (rows.length === 0) {
            doc.fillColor(MUTED).font("Helvetica-Oblique").fontSize(9).text(emptyText, PAGE_MARGIN + 6, doc.y + 7);
            doc.y += 24;
            return;
        }
        rows.forEach((row, index) => {
            if (doc.y + ROW_HEIGHT > this.bottomLimit) {
                doc.addPage();
                doc.y = PAGE_MARGIN;
                drawRow(columns.map((column) => column.header), { header: true });
            }
            drawRow(row, { zebra: index % 2 === 1 });
        });
        doc.moveTo(PAGE_MARGIN, doc.y).lineTo(PAGE_MARGIN + this.contentWidth, doc.y).strokeColor(LINE).lineWidth(0.8).stroke();
        doc.y += 14;
    }

    /** Adds the footer to every page and returns the finished PDF. */
    finish(): Promise<Buffer> {
        const { doc } = this;
        const range = doc.bufferedPageRange();
        for (let index = 0; index < range.count; index++) {
            doc.switchToPage(range.start + index);
            const footerTop = doc.page.height - PAGE_MARGIN - 8;
            doc.page.margins.bottom = 0; // writing below the content area must not add a page
            doc.fillColor(MUTED).font("Helvetica").fontSize(8);
            doc.text("PakLink platform report · Confidential", PAGE_MARGIN, footerTop, { width: this.contentWidth / 2, lineBreak: false });
            doc.text(`Page ${index + 1} of ${range.count}`, PAGE_MARGIN + this.contentWidth / 2, footerTop, { width: this.contentWidth / 2, align: "right", lineBreak: false });
        }
        return new Promise((resolve, reject) => {
            doc.on("end", () => resolve(Buffer.concat(this.chunks)));
            doc.on("error", reject);
            doc.end();
        });
    }
}
