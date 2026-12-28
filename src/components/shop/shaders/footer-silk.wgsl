struct Params {
  time: f32,
  aspect: f32,
  pointerX: f32,
  pointerY: f32,
  scroll: f32,
  variant: f32,
}

@group(0) @binding(0) var<uniform> params: Params;

@group(0) @binding(1) var lettering: texture_2d<f32>;
@group(0) @binding(2) var inkSampler: sampler;
@group(0) @binding(3) var<uniform> bounds: vec4f;

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

// Four subpixel taps keep the small-screen wordmark crisp as the fabric moves.
fn inkCoverage(p: vec2f) -> f32 {
  let dx = dpdx(p) * 0.25;
  let dy = dpdy(p) * 0.25;
  return 0.25 * (
    textureSample(lettering, inkSampler, p - dx - dy).a +
    textureSample(lettering, inkSampler, p + dx - dy).a +
    textureSample(lettering, inkSampler, p - dx + dy).a +
    textureSample(lettering, inkSampler, p + dx + dy).a
  );
}

@fragment
fn fs_main(@location(0) uv: vec2f, @builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let centered = vec2f((uv.x - 0.5) * params.aspect, uv.y - 0.5);
  let pointer = vec2f((params.pointerX - 0.5) * params.aspect, params.pointerY - 0.5);

  let pointerDistance = length(centered - pointer);
  let t = params.time * 0.23;
  let touch = exp(-pointerDistance * pointerDistance * 5.0);
  let u = (uv.x - 0.5) * clamp(params.aspect, 1.6, 4.0);
  let wave = 0.28 * sin(2.6 * u + t) + 0.15 * sin(4.7 * u - 0.73 * t + uv.y);
  let phase = (uv.y + wave - 0.46 * u + 0.08 * touch) * 6.4;
  let folds = phase + 1.35 * sin(phase * 0.73 + u + t * 0.5);
  let light = 0.5 + 0.5 * sin(folds);
  let crease = pow(0.5 + 0.5 * cos(folds + 0.8), 6.0);
  let shade = mix(vec3f(0.79, 0.735, 0.65), vec3f(0.993, 0.985, 0.965), light);
  let grain = (hash21(pixel.xy) - 0.5) * 0.048;
  let silk = shade - 0.052 * crease + 0.035 * touch + grain;
  let cloth = mix(vec3f(0.945, 0.93, 0.895), silk, 1.0 - 0.91 * smoothstep(0.53, 0.79, uv.y));

  // Follow the same folds in the lettering and cloth. Scale the displacement
  // with the cap height so the smallest wordmarks stay easy to read.
  let mark = (uv - bounds.xy) / bounds.zw;
  let ripple = 0.016 * sin(folds) + 0.035 * touch * sin(phase + t);
  let sampleAt = mark + vec2f(0.0015 * cos(folds), ripple);
  let coverage = inkCoverage(sampleAt);
  let sheen = pow(light, 2.4);
  let glint = pow(0.5 + 0.5 * sin(folds + 0.55), 12.0);
  let carbon = vec3f(0.07, 0.06, 0.052);
  let satin = vec3f(0.39, 0.318, 0.228);
  let ink = mix(carbon, satin, sheen * 0.85) + grain
    + vec3f(0.26, 0.23, 0.18) * glint * (0.65 + 0.65 * touch);

  // Reveal the actual page ground at the seam. Only the silk fades;
  // the type stays opaque on the premultiplied canvas.
  let fade = smoothstep(0.06, 0.57, uv.y);
  return mix(vec4f(cloth * fade, fade), vec4f(ink, 1.0), coverage);
}
