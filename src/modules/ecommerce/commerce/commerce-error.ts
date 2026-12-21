/** A request the commerce module refuses, with a message fit to show Staff or a Customer. */
export class CommerceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "CommerceError";
    this.code = code;
  }
}
