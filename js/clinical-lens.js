(() => {
  const section = document.getElementById('clinical-expertise');
  if (!section) return;

  const figure = section.querySelector('.intro-split-visual');
  const scene = figure.querySelector('.intro-optics');
  const canvas = scene.querySelector('canvas');
  const photo = scene.querySelector('img');
  const heading = section.querySelector('.intro-split-head');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stacked = window.matchMedia('(max-width: 820px)');

  const vertexSource = `
    attribute vec2 position;

    void main() {
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;

    uniform sampler2D photograph;
    uniform sampler2D softened;
    uniform vec2 resolution;
    uniform vec4 angles;
    uniform vec2 center;
    uniform float focus;
    uniform float fieldFocus;
    uniform float highlight;

    const float radius = 0.71;
    const float curvature = 1.84;
    const float offset = 1.66;
    const float glassIndex = 1.47;
    const vec3 front = vec3(0.0, 0.0, -offset);
    const vec3 back = vec3(0.0, 0.0, offset);
    const vec2 empty = vec2(100.0, -100.0);

    vec3 inLens(vec3 world) {
      vec3 yaw = vec3(angles.x * world.x - angles.y * world.z,
                      world.y,
                      angles.y * world.x + angles.x * world.z);
      return vec3(yaw.x, angles.z * yaw.y + angles.w * yaw.z,
                  -angles.w * yaw.y + angles.z * yaw.z);
    }

    vec3 inWorld(vec3 local) {
      vec3 pitch = vec3(local.x,
                        angles.z * local.y - angles.w * local.z,
                        angles.w * local.y + angles.z * local.z);
      return vec3(angles.x * pitch.x + angles.y * pitch.z, pitch.y,
                  -angles.y * pitch.x + angles.x * pitch.z);
    }

    vec2 sphere(vec3 origin, vec3 ray, vec3 middle) {
      vec3 delta = origin - middle;
      float projected = dot(delta, ray);
      float span = projected * projected - dot(delta, delta) + curvature * curvature;
      if (span <= 0.0) return empty;
      return -projected + vec2(-1.0, 1.0) * sqrt(span);
    }

    vec2 barrel(vec3 origin, vec3 ray) {
      float slope = dot(ray.xy, ray.xy);
      float distance = dot(origin.xy, origin.xy) - radius * radius;
      if (slope < 0.00001) return distance <= 0.0 ? -empty : empty;
      float projected = dot(origin.xy, ray.xy);
      float span = projected * projected - distance * slope;
      if (span <= 0.0) return empty;
      return (-projected + vec2(-1.0, 1.0) * sqrt(span)) / slope;
    }

    // Two convex faces and a polished edge form the actual glass volume.
    vec2 lens(vec3 origin, vec3 ray) {
      vec2 a = sphere(origin, ray, front);
      vec2 b = sphere(origin, ray, back);
      vec2 edge = barrel(origin, ray);
      return vec2(max(max(a.x, b.x), edge.x), min(min(a.y, b.y), edge.y));
    }

    vec3 normalAt(vec3 point) {
      float a = length(point - front) - curvature;
      float b = length(point - back) - curvature;
      float edge = length(point.xy) - radius;
      if (edge > max(a, b)) return normalize(vec3(point.xy, 0.0));
      return normalize(point - (a > b ? front : back));
    }

    vec3 plate(vec2 uv, float clarity) {
      return mix(texture2D(softened, uv).rgb, texture2D(photograph, uv).rgb, clarity);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 scale = vec2(resolution.x / resolution.y, 1.0) * 2.0;
      vec2 screen = (uv - 0.5) * scale;
      vec3 worldRay = vec3(0.0, 0.0, -1.0);
      vec3 origin = inLens(vec3(screen - center, 3.0));
      vec3 ray = inLens(worldRay);
      vec2 bounds = lens(origin, ray);
      vec3 background = plate(uv, fieldFocus);
      float vignette = smoothstep(0.11, 0.67, length((uv - vec2(0.5, 0.53)) * vec2(1.0, 0.86)));
      background = mix(background, background * (0.68 - 0.22 * vignette), 1.0 - fieldFocus);

      if (bounds.x >= bounds.y) {
        gl_FragColor = vec4(background, 1.0);
        return;
      }

      vec3 entry = origin + ray * bounds.x;
      vec3 entryNormal = normalAt(entry);
      vec3 throughGlass = refract(ray, entryNormal, 1.0 / glassIndex);
      vec3 innerOrigin = entry + throughGlass * 0.0005;
      float exitDistance = lens(innerOrigin, throughGlass).y;
      vec3 exitPoint = innerOrigin + throughGlass * max(0.0001, exitDistance);
      vec3 outgoing = inWorld(refract(throughGlass, -normalAt(exitPoint), glassIndex));
      vec3 exitWorld = inWorld(exitPoint);
      vec2 glassUv = uv;
      float transmission = step(0.025, -outgoing.z);

      if (transmission > 0.0) {
        float distanceToPhoto = (-0.63 - exitWorld.z) / outgoing.z;
        vec2 samplePoint = exitWorld.xy + center + outgoing.xy * distanceToPhoto;
        vec2 projectedUv = samplePoint / scale + 0.5;
        glassUv = mix(uv, projectedUv, mix(0.85, 0.22, fieldFocus));
      }

      vec3 normal = inWorld(entryNormal);
      vec3 reflection = reflect(worldRay, normal);
      float grazing = 1.0 - max(0.0, -dot(normal, worldRay));
      float fresnel = 0.04 + 0.74 * pow(grazing, 4.0);
      vec3 lamp = normalize(vec3(-0.58 + 1.16 * highlight, 0.57, 0.68));
      float softbox = smoothstep(0.79, 0.98, dot(reflection, lamp));
      float rim = smoothstep(0.88, 1.0, length(entry.xy) / radius);
      float edgeLight = smoothstep(-0.64, 0.74, dot(normal, lamp));
      vec3 edgeTone = mix(vec3(0.25, 0.27, 0.27), vec3(0.96, 0.89, 0.77), edgeLight);
      vec3 coating = mix(vec3(0.70, 0.81, 0.79), vec3(1.0, 0.93, 0.81), edgeLight);

      vec3 color = plate(glassUv, mix(0.27, 1.0, focus)) * vec3(1.0, 0.985, 0.955);
      color = mix(color, edgeTone, rim * (0.18 + 0.52 * grazing));
      color = mix(color, coating, fresnel * 0.38 + softbox * 0.30);
      color += vec3(0.33, 0.29, 0.22) * softbox * rim;
      color = mix(edgeTone, color, mix(0.55, 1.0, transmission));
      gl_FragColor = vec4(mix(background, color, smoothstep(0.0, 0.016, bounds.y - bounds.x)), 1.0);
    }
  `;

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const mix = (from, to, amount) => from + (to - from) * amount;

  function phase(progress, start, end) {
    const amount = clamp((progress - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  }

  function texture(context, unit) {
    const buffer = context.createTexture();
    context.activeTexture(context.TEXTURE0 + unit);
    context.bindTexture(context.TEXTURE_2D, buffer);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
    return (image) => {
      context.activeTexture(context.TEXTURE0 + unit);
      context.bindTexture(context.TEXTURE_2D, buffer);
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, image);
    };
  }

  function createRenderer() {
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return null;

    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn('Clinical lens shader:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        gl.deleteProgram(program);
        return null;
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);

    const vertex = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniforms = Object.fromEntries(
      ['resolution', 'angles', 'center', 'focus', 'fieldFocus', 'highlight', 'photograph', 'softened']
        .map((name) => [name, gl.getUniformLocation(program, name)]),
    );
    gl.uniform1i(uniforms.photograph, 0);
    gl.uniform1i(uniforms.softened, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const uploadPhoto = texture(gl, 0);
    const uploadSoftPhoto = texture(gl, 1);
    const sharp = document.createElement('canvas');
    const soft = document.createElement('canvas');
    const sharpContext = sharp.getContext('2d');
    const softContext = soft.getContext('2d');
    if (!sharpContext || !softContext) return null;
    let drawnProgress = -1;

    function resize(width, height) {
      canvas.width = sharp.width = width;
      canvas.height = sharp.height = height;
      soft.width = Math.max(1, Math.round(width / 13));
      soft.height = Math.max(1, Math.round(height / 13));

      sharpContext.save();
      sharpContext.translate(width * 0.5, height * 0.46);
      sharpContext.scale(width * 0.707, height * 0.764);
      const backdrop = sharpContext.createRadialGradient(0, 0, 0, 0, 0, 1);
      backdrop.addColorStop(0, '#faf7f1');
      backdrop.addColorStop(0.82, '#e7e1d7');
      sharpContext.fillStyle = backdrop;
      sharpContext.fillRect(-1, -1, 2, 2);
      sharpContext.restore();

      const padding = width * 0.07;
      const fit = Math.min((width - padding * 2) / photo.naturalWidth,
                           (height - padding * 2) / photo.naturalHeight);
      const photoWidth = photo.naturalWidth * fit;
      const photoHeight = photo.naturalHeight * fit;
      sharpContext.globalCompositeOperation = 'multiply';
      sharpContext.filter = 'saturate(.76)';
      sharpContext.drawImage(photo, (width - photoWidth) / 2, (height - photoHeight) / 2, photoWidth, photoHeight);
      softContext.imageSmoothingQuality = 'high';
      softContext.filter = 'blur(1.1px)';
      softContext.drawImage(sharp, -1, -1, soft.width + 2, soft.height + 2);
      uploadPhoto(sharp);
      uploadSoftPhoto(soft);
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.resolution, width, height);
      drawnProgress = -1;
    }

    return (bounds, progress) => {
      const density = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(560000 / (bounds.width * bounds.height)));
      const width = Math.max(1, Math.round(bounds.width * density));
      const height = Math.max(1, Math.round(bounds.height * density));
      if (width !== sharp.width || height !== sharp.height) resize(width, height);
      if (progress === drawnProgress) return;
      drawnProgress = progress;

      canvas.style.opacity = 1 - phase(progress, 0.84, 1);
      if (progress === 1) return;

      // Scrub a single continuous shot, then settle on the original photograph.
      const turn = phase(progress, 0.03, 0.79);
      const yaw = mix(-1.10, 0.045, turn);
      const pitch = mix(0.21, -0.055, turn);
      gl.uniform4f(uniforms.angles, Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
      gl.uniform2f(uniforms.center, mix(-0.19, 0.13, turn), mix(0.07, -0.025, turn));
      gl.uniform1f(uniforms.focus, phase(progress, 0.30, 0.71));
      gl.uniform1f(uniforms.fieldFocus, phase(progress, 0.68, 0.96));
      gl.uniform1f(uniforms.highlight, phase(progress, 0.17, 0.76));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  let near = !('IntersectionObserver' in window);
  let drawing;
  let frame = 0;
  let progress;
  let lastTime = 0;
  let viewportWidth = window.innerWidth;
  let viewportHeight = window.innerHeight;

  function update(time) {
    frame = 0;
    if (!near || reducedMotion.matches || document.hidden) return;
    if (!photo.complete || !photo.naturalWidth) return;

    const bounds = scene.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const top = stacked.matches ? bounds.top : heading.getBoundingClientRect().top;
    const start = viewportHeight * (stacked.matches ? 0.86 : 0.69);
    const end = stacked.matches ? viewportHeight * 0.25 : -Math.min(94, viewportHeight * 0.10);
    const target = clamp((start - top) / (start - end));

    if (drawing === undefined) drawing = createRenderer();
    if (!drawing) return;

    // A short catch-up softens wheel steps in either direction.
    const elapsed = lastTime ? Math.min(48, time - lastTime) : 16;
    lastTime = time;
    progress = progress === undefined ? target : mix(progress, target, 1 - Math.exp(-elapsed / 49));
    if (Math.abs(target - progress) < 0.0015) progress = target;
    drawing(bounds, progress);
    figure.classList.add('has-optics-motion');
    if (progress !== target) schedule();
  }

  function schedule() {
    if (!frame && near && !reducedMotion.matches && !document.hidden) {
      frame = requestAnimationFrame(update);
    }
  }

  function reset() {
    progress = undefined;
    lastTime = 0;
    figure.classList.remove('has-optics-motion');
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (!near) {
        progress = undefined;
        lastTime = 0;
      }
      schedule();
    }, { rootMargin: '220px 0px' });
    observer.observe(scene);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => {
    const width = window.innerWidth;
    if (stacked.matches && width === viewportWidth) return;
    viewportWidth = width;
    viewportHeight = window.innerHeight;
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  photo.addEventListener('load', schedule);
  reducedMotion.addEventListener('change', () => {
    reset();
    schedule();
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    drawing = null;
    reset();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    drawing = undefined;
    schedule();
  });
  schedule();
})();
