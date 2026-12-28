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

// Smoothed pull (xy), pointer presence (z), and the last resume wave (xy, age).
@group(0) @binding(4) var<uniform> pull: vec4f;
@group(0) @binding(5) var<uniform> wave: vec4f;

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

// Work in units of canvas height so a pointer ripple stays circular.
fn bend(p: vec2f, pointer: vec2f, aspect: vec2f) -> vec2f {
  let offset = p - pointer;
  let touch = pull.z * exp(-dot(offset, offset) * 9.0);
  let q = p - (wave.xy - 0.5) * aspect;
  let radius = length(q);
  let front = radius - wave.z * 0.58;
  let ring = sin(front * 34.0) * exp(-60.0 * front * front - wave.z * 1.8);
  return p - pull.xy * touch + 0.024 * ring * q / max(radius, 0.0001);
}

// Broad bias-cut folds carry a finer travelling ripple along the weave.
fn silk(p: vec2f, t: f32) -> f32 {
  let warp = p.y + 0.034 * sin(8.0 * p.x - t);
  let diagonal = p.x + warp;
  let drape = cos(3.0 * p.x + 5.0 * warp + 0.11 * t);
  let ripple = 0.62 * sin(20.0 * diagonal - 1.8 * t);
  return 0.5 + 0.5 * sin(5.0 * (diagonal + drape + 0.02 * t) + ripple);
}

@fragment
fn fs_main(@location(0) uv: vec2f, @builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let aspect = vec2f(params.aspect, 1.0);
  let pointer = (vec2f(params.pointerX, params.pointerY) - 0.5) * aspect;
  let p = (uv - 0.5) * aspect;
  let bent = bend(p, pointer, aspect);
  let unfold = smoothstep(0.0, 2.2, params.time);
  let t = params.time * 0.52 - 1.6 * (1.0 - unfold);
  let scale = 1.26 / sqrt(max(params.aspect, 1.0));
  let coord = vec2f(bent.x, -bent.y) * scale + vec2f(0.32, 0.47);
  let height = mix(0.5, silk(coord, t), 0.25 + 0.75 * unfold);

  // Screen derivatives capture the bent surface in one pass. Undo the
  // pixel footprint so the sheen stays consistent across display densities.
  let slope = vec2f(dpdx(height), dpdy(height)) / (dpdy(uv.y) * scale);
  let normal = normalize(vec3f(-0.043 * slope, 1.0));
  let aim = pointer / max(length(pointer), 0.25);
  let light = normalize(vec3f(mix(vec2f(-0.55, -0.7), aim, 0.58 * pull.z), 0.85));
  let halfway = normalize(light + vec3f(0.0, 0.0, 1.0));
  let relief = dot(normal, light) - light.z;
  let gloss = pow(max(dot(normal, halfway), 0.0), 48.0) * smoothstep(0.25, 0.85, height);
  let crest = pow(height, 5.0);
  let shine = (0.85 * gloss + 0.4 * crest) * (1.0 + 0.25 * pull.z);
  let grain = (hash21(pixel.xy) + hash21(pixel.xy * 0.63 + 17.0) - 1.0) * 0.034;

  let shadow = vec3f(0.755, 0.695, 0.602);
  let pearl = vec3f(0.993, 0.983, 0.958);
  let body = mix(shadow, pearl, smoothstep(0.08, 0.94, height));
  let satin = mix(body * (1.0 + 0.21 * relief), vec3f(1.0), min(shine, 1.0)) + grain;
  // The copy sits closer to the lettering on narrow screens.
  let hem = bounds.y + bounds.w;
  let settle = smoothstep(hem - 0.065, hem + 0.115, uv.y);
  let cloth = mix(satin, vec3f(0.945, 0.93, 0.895), 0.92 * settle);

  // Dye follows the same relief, with displacement limited in cap-height units.
  let mark = (uv - bounds.xy) / bounds.zw;
  let shift = vec2f(0.002, 0.018) * (height - 0.5) + (bent - p) * vec2f(0.04, 0.42);
  let coverage = inkCoverage(mark + shift);
  let carbon = vec3f(0.074, 0.064, 0.055);
  let ink = carbon + vec3f(0.42, 0.34, 0.245) * (0.22 * height + 0.8 * shine) + grain;

  // Fade the fabric into the actual page ground while keeping the ink opaque.
  let fade = smoothstep(0.06, 0.57, uv.y);
  return mix(vec4f(cloth * fade, fade), vec4f(ink, 1.0), coverage);
}
