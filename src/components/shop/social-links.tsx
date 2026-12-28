import { InstagramLogoIcon } from "@phosphor-icons/react/InstagramLogo";
import { PinterestLogoIcon } from "@phosphor-icons/react/PinterestLogo";
import { TiktokLogoIcon } from "@phosphor-icons/react/TiktokLogo";
import { z } from "zod";

const profileHandle = z.string().regex(/^\w[\w.-]*$/u);

const profiles = [
  {
    name: "Instagram",
    Icon: InstagramLogoIcon,
    handle: profileHandle.safeParse(import.meta.env.VITE_INSTAGRAM_HANDLE).data,
    base: "https://www.instagram.com/",
  },
  {
    name: "Pinterest",
    Icon: PinterestLogoIcon,
    handle: profileHandle.safeParse(import.meta.env.VITE_PINTEREST_HANDLE).data,
    base: "https://www.pinterest.com/",
  },
  {
    name: "TikTok",
    Icon: TiktokLogoIcon,
    handle: profileHandle.safeParse(import.meta.env.VITE_TIKTOK_HANDLE).data,
    base: "https://www.tiktok.com/@",
  },
].filter(({ handle }) => handle !== undefined);

export function SocialLinks() {
  if (!profiles.length) {
    return null;
  }

  return (
    <nav aria-label="Social media" className="mt-3 -ml-3 flex">
      {profiles.map(({ name, Icon, handle, base }) => (
        <a
          aria-label={name}
          className="text-ink-secondary hover:text-ink grid size-11 place-items-center transition-colors"
          href={base + handle}
          key={name}
          rel="me"
        >
          <Icon aria-hidden="true" className="size-5" />
        </a>
      ))}
    </nav>
  );
}
