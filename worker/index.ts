import { secureResponse } from "./response-headers";
/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { runEnquiryTick, type EnquirySchedulerEnv } from "./enquiry-scheduler";

import { observeApi, observeTick } from "./outcomes";

interface Env extends EnquirySchedulerEnv {
  ASSETS?: Fetcher;
  DB: D1Database;
  IMAGES?: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async scheduled(event: { cron: string }, env: Env): Promise<void> {
    await observeTick(() => runEnquiryTick(event.cron, env));
  },

  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return observeApi(url.pathname, () => handler.fetch(request, env, ctx));
    }

    if (url.pathname === "/_vinext/image") {
      // Local preview and current Sites configuration do not provide an ASSETS
      // binding. Images are delivered directly by app/site-image.tsx; fail
      // closed for stale optimizer URLs instead of throwing a runtime overlay.
      if (!env.ASSETS || !env.IMAGES) {
        return new Response("Image optimisation is not configured.", {
          status: 404,
          headers: { "cache-control": "no-store" },
        });
      }
      const assets = env.ASSETS;
      const images = env.IMAGES;
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => assets.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await images.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default {
  ...worker,
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    try {
      return secureResponse(await worker.fetch(request, env, ctx));
    } catch {
      return secureResponse(new Response("Internal server error", {
        status: 500, headers: { "cache-control": "no-store" },
      }));
    }
  },
};
