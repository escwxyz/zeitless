"use client";

import { useFormFields } from "@payloadcms/ui";
import { z } from "zod";

const words = z.string().min(1).catch("Piece mention");

/** Shows a Piece mention in the editor by the words Customers read, so the sentence stays legible. */
export function PieceMentionLabel() {
  const text = useFormFields(([fields]) => fields.text?.value);

  return <span>{words.parse(text)}</span>;
}
