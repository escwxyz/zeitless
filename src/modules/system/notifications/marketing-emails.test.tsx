import { render, toPlainText } from "react-email";
import { describe, expect, it } from "vite-plus/test";

import DropAnnouncement from "@/emails/drop-announcement";
import Newsletter from "@/emails/newsletter";

const announcement = DropAnnouncement.PreviewProps;
const newsletter = Newsletter.PreviewProps;

describe("marketing emails", () => {
  it("keep Resend's unsubscribe placeholder intact, in HTML and plain text", async () => {
    const emails = await Promise.all([
      render(<DropAnnouncement {...announcement} />),
      render(<Newsletter {...newsletter} />),
    ]);

    expect(
      emails.every(
        (html) =>
          html.includes('href="{{{RESEND_UNSUBSCRIBE_URL}}}"') &&
          html.includes(`href="${newsletter.imprintUrl}"`) &&
          toPlainText(html).includes("{{{RESEND_UNSUBSCRIBE_URL}}}")
      )
    ).toBeTruthy();
  });

  it("announce when a Drop is released, and its Drop Limit if it has one", async () => {
    const limited = toPlainText(
      await render(<DropAnnouncement {...announcement} />)
    );

    const unlimited = toPlainText(
      await render(<DropAnnouncement {...announcement} dropLimit={null} />)
    );

    expect(limited).toMatch(/Mar 5, 2027, 6:00\sPM UTC/u);
    expect(limited).toContain("up to 2 from this Drop");
    expect(unlimited).not.toContain("up to");
  });

  it("show every Piece, also when their number is odd", async () => {
    const html = await render(<Newsletter {...newsletter} />);

    expect(newsletter.pieces).toHaveLength(3);
    expect(
      newsletter.pieces.every(({ url }) => html.includes(`href="${url}"`))
    ).toBeTruthy();
  });

  it("leave out the newsletter's empty sections", async () => {
    const html = await render(
      <Newsletter {...newsletter} articles={[]} pieces={[]} />
    );

    expect(html).not.toContain("Selected Pieces");
    expect(html).not.toContain("From the Journal");
  });
});
