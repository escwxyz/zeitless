// Payload imports this to generate types, which never happens inside a test Worker
export function compile(): never {
  throw new Error("Type generation is not available in tests");
}
