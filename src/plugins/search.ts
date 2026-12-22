import { searchPlugin } from "@payloadcms/plugin-search";

export const configSearchPlugin = () =>
  searchPlugin({
    collections: ["pieces", "brands"],
    // defaultPriorities: {
    //   pages: 10,
    //   posts: 20,
    // },
  });
