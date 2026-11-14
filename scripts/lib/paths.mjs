import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const BACKEND_DIR = path.join(ROOT_DIR, "be");
export const WEB_DIR = path.join(ROOT_DIR, "parklink-web");
export const ADMIN_DIR = path.join(ROOT_DIR, "parklink-admin");

export const APP_DIRS = Object.freeze([BACKEND_DIR, WEB_DIR, ADMIN_DIR]);
