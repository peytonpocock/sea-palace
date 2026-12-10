/* Interactive wave lines background. Supplied by Peyton, used as given apart
   from colours, which come from each section's CSS (see .interactive-wave-lines). */
function initInteractiveWaveLines() {
  const instances = document.querySelectorAll('[data-wave-lines-init]');
  if (!instances.length) return;

  const lineDensity = 18;
  const waveSpeed = 1;
  const waveAmplitude = 1;
  const cursorStrength = 1;
  const movementStrength = 3;
  const rippleStrength = 0;
  const rotation = -25;
  const heightScale = 1;

  // SVG Stroke
  const strokeWidth = 2;
  const strokeOpacity = 0.6;
  const nonScalingStroke = false;

  const cleanups = [];

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  instances.forEach((instance) => {
    if (instance.waveLinesCleanup) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('data-wave-lines-svg', '');
    svg.setAttribute('stroke-width', strokeWidth);
    svg.setAttribute('stroke-opacity', strokeOpacity);
    Object.assign(svg.style, { display: 'block', width: '100%', height: '100%', fill: 'none', stroke: 'currentColor' });
    instance.appendChild(svg);

    const angle = rotation * Math.PI / 180, cosine = Math.cos(angle), sine = Math.sin(angle);
    const field = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.appendChild(field);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, strength: 0, active: false };
    const lines = Array.from({ length: lineDensity }, () => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('vector-effect', nonScalingStroke ? 'non-scaling-stroke' : 'none');
      field.appendChild(path);
      return { path, offsets: [] };
    });
    let width = 0, height = 0, viewWidth = 0;
    let viewHeight = 0, totalLines = lineDensity, previous = 0;
    let time = 0, frame = 0, visible = true;
    let wakes = [], wakeTimer = 0;

    function draw(timestamp) {
      frame = 0;
      if (!width || !height) return;
      const step = previous ? Math.min((timestamp - previous) / 16.667, 2) : 1;
      previous = timestamp;
      if (!reducedMotion.matches) time += step / 60 * waveSpeed;
      const count = Math.max(8, Math.ceil(width / 30)), radius = Math.min(width * 0.36, 240), follow = 1 - Math.exp(-0.16 * step);
      const lastX = pointer.x, lastY = pointer.y;
      pointer.x += (pointer.targetX - pointer.x) * follow;
      pointer.y += (pointer.targetY - pointer.y) * follow;
      pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * follow;
      const velocityX = (pointer.x - lastX) / Math.max(step, 0.001), velocityY = (pointer.y - lastY) / Math.max(step, 0.001);
      const limit = Math.min(1, radius * 0.1 / (Math.hypot(velocityX, velocityY) || 1));
      const movementX = velocityX * limit * movementStrength, movementY = velocityY * limit * movementStrength;
      const speed = Math.hypot(velocityX, velocityY);
      wakeTimer += step / 60;
      wakes.forEach((wake) => { wake.age += step / 60; });
      wakes = wakes.filter((wake) => wake.age < 1.8);
      if (rippleStrength > 0 && pointer.active && speed > 0.8 && wakeTimer > 0.12 && !reducedMotion.matches) {
        wakes.push({ x: pointer.x, y: pointer.y, age: 0, strength: Math.min(speed / 12, 1) });
        if (wakes.length > 8) wakes.shift();
        wakeTimer = 0;
      }

      lines.forEach((line, index) => {
        const points = [], spread = index / (totalLines - 1) * 2 - 1, breath = 1 + Math.sin(time * 0.17 + spread * 0.6) * 0.22;
        const drift = Math.sin(time * 0.11 + spread * 0.9) * 0.55;
        for (let i = 0; i <= count; i++) {
          const x = i / count * (width + 40) - 20, phase = x / 1440 * Math.PI * 2;
          const amplitude = 900 * breath * heightScale * waveAmplitude;
          const y = height * (0.5 + spread * 0.5 * heightScale)
            + Math.sin(phase + time * 0.3 + drift + index * 0.13) * amplitude * 0.055
            + Math.sin(phase * 1.63 - time * 0.21 + index * 0.19) * amplitude * 0.024
            + Math.sin(phase * 0.71 + time * 0.09 + index * 0.23) * amplitude * 0.018;
          const dx = x - pointer.x, dy = y - pointer.y, falloff = Math.exp(-(dx * dx + dy * dy) / (radius * radius * 0.48));
          const point = line.offsets[i] || (line.offsets[i] = { x: 0, y: 0, velocityX: 0, velocity: 0 });
          point.targetX = movementX * falloff * pointer.strength;
          point.target = (dy * cursorStrength + movementY) * falloff * pointer.strength;
          let ripple = 0;
          wakes.forEach((wake) => {
            const front = Math.abs(x - wake.x) - wake.age * 180;
            const envelope = Math.exp(-Math.pow(front / 65, 2)
              - Math.pow((y - wake.y) / (radius * 0.65), 2) - wake.age * 2);
            ripple += Math.sin(front / 24) * envelope * wake.strength * rippleStrength * 24;
          });
          points.push({ x, y: y + ripple });
        }

        const substeps = Math.ceil(step), dt = step / substeps;
        for (let s = 0; s < substeps; s++) {
          line.offsets.forEach((point, i) => {
            const left = line.offsets[i - 1]?.y ?? point.y, right = line.offsets[i + 1]?.y ?? point.y;
            const tension = (left + right - 2 * point.y) * 0.22, leftX = line.offsets[i - 1]?.x ?? point.x;
            const rightX = line.offsets[i + 1]?.x ?? point.x, tensionX = (leftX + rightX - 2 * point.x) * 0.22;
            point.velocityX += ((point.targetX - point.x) * 0.028 + tensionX) * dt;
            point.velocityX *= Math.pow(0.88, dt);
            point.velocity += ((point.target - point.y) * 0.028 + tension) * dt;
            point.velocity *= Math.pow(0.88, dt);
          });
          line.offsets.forEach((point) => {
            point.x += point.velocityX * dt;
            point.y += point.velocity * dt;
          });
        }

        points.forEach((point, i) => {
          point.x += line.offsets[i].x;
          point.y += line.offsets[i].y;
        });
        let d = `M${round(points[0].x)},${round(points[0].y)}`;
        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[i - 1] || points[i], p1 = points[i], p2 = points[i + 1];
          const p3 = points[i + 2] || p2;
          d += ` C${round(p1.x + (p2.x - p0.x) / 6)},${round(p1.y + (p2.y - p0.y) / 6)}`
            + ` ${round(p2.x - (p3.x - p1.x) / 6)},${round(p2.y - (p3.y - p1.y) / 6)}`
            + ` ${round(p2.x)},${round(p2.y)}`;
        }
        line.path.setAttribute('d', d);
      });

      if (visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(draw);
    }

    function restart() {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      if (visible && !document.hidden) draw(performance.now());
    }

    function resize() {
      const scale = Math.min(svg.clientWidth, svg.clientHeight) / 900;
      if (!scale) {
        width = 0;
        height = 0;
        restart();
        return;
      }
      // A uniform coordinate scale keeps curves and interaction circular at every aspect ratio.
      viewWidth = svg.clientWidth / scale;
      viewHeight = svg.clientHeight / scale;
      width = Math.abs(cosine) * viewWidth + Math.abs(sine) * viewHeight;
      height = Math.abs(sine) * viewWidth + Math.abs(cosine) * viewHeight;
      totalLines = Math.max(2, Math.min(60, Math.round(lineDensity * height / 900)));
      while (lines.length > totalLines) lines.pop().path.remove();
      while (lines.length < totalLines) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('vector-effect', nonScalingStroke ? 'non-scaling-stroke' : 'none');
        field.appendChild(path);
        lines.push({ path, offsets: [] });
      }
      svg.setAttribute('viewBox', `0 0 ${round(viewWidth)} ${round(viewHeight)}`);
      field.setAttribute('transform', `translate(${round(viewWidth / 2)} ${round(viewHeight / 2)}) rotate(${rotation}) translate(${round(-width / 2)} ${round(-height / 2)})`);
      lines.forEach((line) => { line.offsets = []; });
      wakes = [];
      pointer.active = false;
      pointer.strength = 0;
      restart();
    }

    function movePointer(event) {
      const bounds = svg.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
        pointer.active = false;
        return;
      }
      const x = (event.clientX - bounds.left) * viewWidth / bounds.width - viewWidth / 2;
      const y = (event.clientY - bounds.top) * viewHeight / bounds.height - viewHeight / 2;
      pointer.targetX = x * cosine + y * sine + width / 2;
      pointer.targetY = -x * sine + y * cosine + height / 2;
      if (!pointer.active && pointer.strength < 0.01) {
        pointer.x = pointer.targetX;
        pointer.y = pointer.targetY;
      }
      pointer.active = true;
    }

    function releasePointer(event) {
      if (event.type !== 'pointerup' || event.pointerType !== 'mouse') pointer.active = false;
    }

    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pointer.active = false;
      restart();
    });

    document.addEventListener('pointermove', movePointer);
    document.addEventListener('pointerdown', movePointer);
    document.addEventListener('pointerleave', releasePointer);
    document.addEventListener('pointerup', releasePointer);
    document.addEventListener('pointercancel', releasePointer);
    document.addEventListener('visibilitychange', restart);
    reducedMotion.addEventListener('change', restart);
    resizeObserver.observe(svg);
    intersectionObserver.observe(instance);

    function cleanup() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('pointermove', movePointer);
      document.removeEventListener('pointerdown', movePointer);
      document.removeEventListener('pointerleave', releasePointer);
      document.removeEventListener('pointerup', releasePointer);
      document.removeEventListener('pointercancel', releasePointer);
      document.removeEventListener('visibilitychange', restart);
      reducedMotion.removeEventListener('change', restart);
      svg.remove();
      delete instance.waveLinesCleanup;
    }

    instance.waveLinesCleanup = cleanup;
    cleanups.push(cleanup);
  });

  return () => cleanups.forEach((cleanup) => cleanup());
}

// Initialize Interactive Wave Lines (Background)
document.addEventListener('DOMContentLoaded', function() {
  initInteractiveWaveLines();
});
