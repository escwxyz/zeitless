import { waitUntil } from "cloudflare:workers";
import { APIError } from "payload";
import { PostHog } from "posthog-node";
import { ZodError } from "zod";

import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import type { AnalyticsProject } from "@/modules/system/analytics/analytics";
import { analyticsProject } from "@/modules/system/analytics/analytics.server";

import { rootCause } from "./root-cause";

async function send(error: Error, where: string, project: AnalyticsProject) {
  // One per report: a Worker may stop right after responding, so nothing can be queued
  const client = new PostHog(project.token, {
    host: project.host,
    flushAt: 1,
    flushInterval: 0,
  });

  try {
    await client.captureExceptionImmediate(rootCause(error), {
      properties: { where },
    });
  } catch (error_) {
    console.error("Could not report an error", error_);
  }
}

/** Whether the shop refused a request, which is an answer with a message to show, not a fault. */
export const isRefusal = (error: Error) =>
  error instanceof CommerceError ||
  error instanceof ZodError ||
  (error instanceof APIError && error.isPublic);

/**
 * Reports a fault on the server to PostHog, without holding up the response. It says where it
 * happened and nothing about the visitor, so it needs no consent.
 */
export function reportServerError(error: Error, where: string) {
  const project = analyticsProject();

  if (project !== null && !isRefusal(error)) {
    waitUntil(send(error, where, project));
  }
}
