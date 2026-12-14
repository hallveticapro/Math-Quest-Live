import type { ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import express, { type ErrorRequestHandler, type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { createRateLimit } from "./lib/rateLimit";
import { precompressedStatic } from "./precompressedStatic";

const app: Express = express();

function readTrustProxy(value: string | undefined): boolean | number | string {
  if (!value || value.toLowerCase() === "false" || value === "0") return false;
  if (value.toLowerCase() === "true") return true;
  const parsed = Number(value);
  if (Number.isInteger(parsed) && parsed > 0) return parsed;
  return value;
}

app.set("trust proxy", readTrustProxy(process.env.TRUST_PROXY));
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const corsOrigin = process.env.CORS_ORIGIN ?? "*";
app.use(cors({ origin: corsOrigin === "*" ? true : corsOrigin }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  "/api/game",
  createRateLimit({
    maxRequestsEnv: "RATE_LIMIT_MAX_REQUESTS",
    defaultMaxRequests: 60,
  }),
);
app.use(
  "/api/images/status",
  createRateLimit({
    maxRequestsEnv: "IMAGE_RATE_LIMIT_MAX_REQUESTS",
    defaultMaxRequests: 20,
  }),
);
app.use("/api", router);
app.use("/api", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(404).json({ error: "not_found" });
});

if (process.env.NODE_ENV === "production") {
  const staticDir = path.resolve(process.env.STATIC_DIR ?? "public");
  const indexPath = path.join(staticDir, "index.html");

  if (fs.existsSync(indexPath)) {
    app.use((_req, res, next) => {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'",
      );
      res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      next();
    });
    const staticOptions = {
      index: false as const,
      setHeaders(res: ServerResponse, filePath: string) {
        const relativePath = path.relative(staticDir, filePath);
        const fingerprinted =
          relativePath.startsWith(`assets${path.sep}`) &&
          /-[A-Za-z0-9_-]{8,}\.[^.]+$/.test(filePath);
        res.setHeader(
          "Cache-Control",
          fingerprinted ? "public, max-age=31536000, immutable" : "no-cache",
        );
      },
    };
    app.use(precompressedStatic(staticDir, staticOptions.setHeaders));
    app.use(express.static(staticDir, staticOptions));

    app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
      let requestPath: string;
      try {
        requestPath = decodeURIComponent(req.path);
      } catch {
        return next();
      }
      if (requestPath.split("/").some((segment) => segment.startsWith(".")))
        return next();
      res.sendFile(
        "index.html",
        {
          root: staticDir,
          headers: { "Cache-Control": "no-cache" },
        },
        (err) => {
          if (err) next(err);
        },
      );
    });
  } else {
    logger.warn({ staticDir }, "Production static frontend not found");
  }
}

const handleError: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const errorStatus =
    error !== null && typeof error === "object" && "status" in error
      ? error.status
      : undefined;
  const status =
    typeof errorStatus === "number" &&
    Number.isInteger(errorStatus) &&
    errorStatus >= 400 &&
    errorStatus < 500
      ? errorStatus
      : 500;
  const code =
    status === 413
      ? "request_too_large"
      : status === 415
        ? "unsupported_media_type"
        : status < 500
          ? "invalid_request"
          : "internal_server_error";
  if (status === 500) req.log.error({ status }, "Request failed");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json({ error: code });
};
app.use(handleError);

export default app;
