import type { ImageURISource } from "react-native";

import { imageSource } from "./imageSource";

/** Keys a task's content stores artwork under (`imageUrl`, `image_url`, `iconUrl`…). */
const IMAGE_KEY = /^(image|icon|picture)_?url$/i;

/**
 * Every remote picture referenced anywhere in some task content, resolved the
 * way `imageSource` resolves it, without duplicates. Used to warm the image
 * cache when a mission opens, so stepping to the next card or question never
 * waits on the network. Bundled assets and unresolvable paths are skipped.
 */
export function collectImageUris(content: unknown): string[] {
  const found = new Set<string>();

  const visit = (value: unknown, key: string | null) => {
    if (typeof value === "string") {
      if (key && IMAGE_KEY.test(key)) {
        const uri = (imageSource(value) as ImageURISource | null)?.uri;
        if (uri) found.add(uri);
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, key));
      return;
    }
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) visit(v, k);
    }
  };

  visit(content, null);
  return [...found];
}
