import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";

export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    console.error("Error encountered:", err);

    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: err.message,
            ...(err.details && { details: err.details }),
        });
        return;
    }

    if (err instanceof ZodError) {
        res.status(400).json({
            error: "Validation failed",
            details: err.flatten().fieldErrors,
        });
        return;
    }

    // Default to 500 internal server error
    res.status(500).json({
        error: "Internal server error",
        message: process.env.NODE_ENV === "development" ? err.message : undefined,
    });
};
