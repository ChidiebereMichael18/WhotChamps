import { NextFunction, Request, Response } from "express";

type Bucket = { count: number; resetAt: number };

export function createRateLimiter(opts: { windowMs: number; max: number; message: string }) {
  const buckets = new Map<string, Bucket>();

  // Periodically prune expired entries to prevent unbounded memory growth
  const prune = setInterval(() => {
    const now = Date.now();
    for (const [key, b] of buckets) {
      if (now >= b.resetAt) buckets.delete(key);
    }
  }, Math.min(opts.windowMs, 5 * 60_000));
  prune.unref?.();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = buckets.get(ip);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(ip, bucket);
    }
    bucket.count++;
    if (bucket.count > opts.max) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ message: opts.message });
    }
    next();
  };
}
