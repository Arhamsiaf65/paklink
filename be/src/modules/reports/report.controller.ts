import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { REPORT_FILENAMES, REPORT_TYPES, buildReport, parseReportPeriod, type ReportType } from "./report.service.js";

const isReportType = (value: string): value is ReportType => (REPORT_TYPES as readonly string[]).includes(value);

/** GET /admin/reports/:type?from=YYYY-MM-DD&to=YYYY-MM-DD, answered with the PDF as a download. */
export const downloadReport = async (req: Request, res: Response) => {
    const type = req.params.type as string;
    if (!isReportType(type)) throw new AppError("Unknown report", 404);

    const period = parseReportPeriod(typeof req.query.from === "string" ? req.query.from : undefined, typeof req.query.to === "string" ? req.query.to : undefined);
    const pdf = await buildReport(type, period);

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="paklink-${REPORT_FILENAMES[type]}-${stamp}.pdf"`);
    res.setHeader("Content-Length", String(pdf.length));
    res.send(pdf);
};
