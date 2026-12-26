struct Params {
  time: f32,
  aspect: f32,
  pointerX: f32,
  pointerY: f32,
  scroll: f32,
  variant: f32,
}

@group(0) @binding(0) var<uniform> params: Params;

fn hash21(p: vec2f) -> f32 {
  var q = fract(p * vec2f(123.34, 456.21));
  q += dot(q, q + 45.32);
  return fract(q.x * q.y);
}

fn valueNoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);

  let a = hash21(i);
  let b = hash21(i + vec2f(1.0, 0.0));
  let c = hash21(i + vec2f(0.0, 1.0));
  let d = hash21(i + vec2f(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn fbm(p: vec2f) -> f32 {
  var value = 0.0;
  var amp = 0.52;
  var pos = p;
  let rot = mat2x2f(0.8, 0.6, -0.6, 0.8);

  for (var i = 0; i < 4; i = i + 1) {
    value += amp * valueNoise(pos);
    pos = rot * pos * 2.04 + vec2f(1.7, 2.3);
    amp *= 0.48;
  }

  return value;
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let centered = vec2f((uv.x - 0.5) * params.aspect, uv.y - 0.5);
  let pointer = vec2f((params.pointerX - 0.5) * params.aspect, params.pointerY - 0.5);

  let t = params.time * 0.14;
  let scrollShift = params.scroll * 0.35;

  // Two calm, interlaced domain-warped silk folds in morning studio light
  let p = centered * 2.1 + vec2f(scrollShift * 0.4, -scrollShift * 0.25);
  let q = vec2f(
    fbm(p + vec2f(t * 0.6, t * 0.35)),
    fbm(p + vec2f(-t * 0.45 + 3.1, t * 0.5 + 1.4))
  );

  let distToPointer = length(centered - pointer);
  let pointerInfluence = exp(-distToPointer * distToPointer * 3.8);

  let r = fbm(p + q * 1.45 + pointer * 0.18 * pointerInfluence + vec2f(t * 0.2, -t * 0.25));

  // Subtle diagonal optical light-fold (draped linen / gallery skylight)
  let fold = 0.5 + 0.5 * sin((centered.x * 3.2 - centered.y * 2.1 + r * 3.6 - t * 0.9));
  let sheen = smoothstep(0.22, 0.88, fold * 0.68 + r * 0.32);

  // Fine woven textile warp/weft micro-grain
  let weaveU = sin(uv.x * 520.0 + r * 4.0) * 0.5 + 0.5;
  let weaveV = sin(uv.y * 520.0 - r * 4.0) * 0.5 + 0.5;
  let weave = (weaveU * weaveV - 0.25) * 0.012;

  // Daylight alabaster & warm stone palette (Hero variant 0 vs Drop variant 1)
  let heroBase = vec3f(0.968, 0.963, 0.946);
  let heroStone = vec3f(0.916, 0.906, 0.882);
  let heroHighlight = vec3f(0.992, 0.989, 0.978);
  let heroWarmth = vec3f(0.948, 0.918, 0.892);

  let dropBase = vec3f(0.948, 0.940, 0.918);
  let dropStone = vec3f(0.875, 0.862, 0.834);
  let dropHighlight = vec3f(0.982, 0.976, 0.962);
  let dropWarmth = vec3f(0.918, 0.858, 0.822);

  let v = clamp(params.variant, 0.0, 1.0);
  let baseCol = mix(heroBase, dropBase, v);
  let stoneCol = mix(heroStone, dropStone, v);
  let highCol = mix(heroHighlight, dropHighlight, v);
  let warmCol = mix(heroWarmth, dropWarmth, v);

  var color = mix(stoneCol, baseCol, smoothstep(0.15, 0.72, sheen));
  color = mix(color, highCol, smoothstep(0.68, 0.98, sheen) * 0.65);
  color = mix(color, warmCol, pointerInfluence * 0.36);

  // Gentle edge vignette into the page ground so the stage sits seamlessly in the layout
  let edgeFade = smoothstep(0.0, 0.28, uv.y) * smoothstep(1.0, 0.76, uv.y);
  color = mix(baseCol, color + vec3f(weave), mix(0.45, 1.0, edgeFade));

  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)), 1.0);
}
