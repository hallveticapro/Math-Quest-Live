import { lstatSync, readdirSync } from "node:fs";
import type { ServerResponse } from "node:http";
import path from "node:path";
import type { RequestHandler } from "express";

export function precompressedStatic(
  staticDir: string,
  setHeaders: (res: ServerResponse, filePath: string) => void,
): RequestHandler {
  const assetsDir = path.join(staticDir, "assets");
  const assets = new Map<string, { encoding: string; filePath: string }[]>();
  try {
    if (lstatSync(assetsDir).isDirectory()) {
      const files = new Set(
        readdirSync(assetsDir, { withFileTypes: true })
          .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
          .map((entry) => entry.name),
      );
      for (const name of files) {
        if (!/\.(?:js|css)$/.test(name)) continue;
        assets.set(
          `/assets/${name}`,
          [
            { encoding: "br", filePath: `${name}.br` },
            { encoding: "gzip", filePath: `${name}.gz` },
          ].filter((variant) => files.has(variant.filePath)),
        );
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    let requestPath: string;
    try {
      requestPath = decodeURIComponent(req.path);
    } catch {
      return next();
    }
    const variants = assets.get(requestPath);
    if (!variants) return next();
    res.vary("Accept-Encoding");
    const encoding = req.acceptsEncodings(
      ...variants.map((variant) => variant.encoding),
      "identity",
    );
    if (!encoding) {
      res.status(406).end();
      return;
    }
    const variant = variants.find(
      (candidate) => candidate.encoding === encoding,
    );
    if (!variant) return next();
    res.type(path.extname(requestPath));
    res.setHeader("Content-Encoding", variant.encoding);
    setHeaders(res, path.join(staticDir, requestPath));
    res.sendFile(
      variant.filePath,
      { root: assetsDir, dotfiles: "ignore" },
      (error) => {
        if (error) next(error);
      },
    );
  };
}
