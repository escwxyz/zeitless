import type { Gpu } from "vgpu";

/** Rasterise the same tracked type as the fallback SVG once, at 2× its viewBox. */
export async function paintWordmark(svg: SVGSVGElement) {
  const text = svg.querySelector("text");

  if (!text || text.textContent === null || text.textContent === "") {
    return null;
  }

  const style = getComputedStyle(text);
  const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const name = text.textContent;
  await document.fonts.load(font, name);

  const mask = document.createElement("canvas");
  const box = svg.viewBox.baseVal;
  mask.width = box.width * 2;
  mask.height = box.height * 2;
  const ctx = mask.getContext("2d");

  if (!ctx) {
    return null;
  }

  ctx.font = font;
  ctx.letterSpacing = style.letterSpacing;
  const scale = text.textLength.baseVal.value / ctx.measureText(name).width;
  ctx.scale(2, 2);
  ctx.translate(
    text.x.baseVal.getItem(0).value,
    text.y.baseVal.getItem(0).value
  );
  ctx.scale(scale, 1);
  ctx.fillText(name, 0, 0);

  return mask;
}

export function wordmarkBindings(
  renderer: typeof import("vgpu"),
  gpu: Gpu,
  mask: HTMLCanvasElement
) {
  const { width, height } = mask;

  const lettering = renderer.texture(gpu, {
    label: "footer-wordmark",
    kind: "2d",
    size: [width, height],
    format: "rgba8unorm",
    usage: ["copy_dst", "texture_binding", "render_attachment"],
  });

  gpu.gpu.queue.copyExternalImageToTexture(
    { source: mask },
    { texture: lettering.gpu },
    [width, height]
  );

  return {
    lettering,
    inkSampler: renderer.sampler(gpu, {
      minFilter: "linear",
      magFilter: "linear",
    }),
  };
}

/** Map the responsive SVG into the full-bleed canvas, independent of pixel density. */
export function wordmarkBounds(svg: SVGSVGElement, container: HTMLElement) {
  const stage = container.getBoundingClientRect();
  const box = svg.getBoundingClientRect();

  return [
    (box.left - stage.left) / stage.width,
    (box.top - stage.top) / stage.height,
    box.width / stage.width,
    box.height / stage.height,
  ];
}
