<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { SYMBOLS, type SymbolKey } from "../lib/symbols";

  export let rollOutcome: SymbolKey[] = [];
  export let isRolling: boolean = false;
  export let bets: Partial<Record<SymbolKey, number>> = {};
  export let onRollComplete: () => void = () => {};

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null = null;
  let animationFrameId: number;

  const DICE_SIZE = 70;
  const HALF_DICE = DICE_SIZE / 2;
  const RESTITUTION = 0.6; // Bounce elasticity
  const FRICTION = 0.95; // Velocity decay

  interface DiePhysics {
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    // 3D rotation states
    rotX: number;
    rotY: number;
    rotZ: number;
    // 3D angular velocities
    avX: number;
    avY: number;
    avZ: number;
    targetSymbol: SymbolKey;
    currentSymbol: SymbolKey;
    isSettled: boolean;
  }

  let dice: DiePhysics[] = [];

  const SYMBOL_KEYS: SymbolKey[] = ["crown", "flag", "heart", "spade", "diamond", "club"];

  // 3D faces model definitions for a unit cube
  const FACES = [
    { // Face 0: Front
      symbolIdx: 0,
      normal: { x: 0, y: 0, z: 1 },
      center: { x: 0, y: 0, z: 1 },
      u: { x: 2, y: 0, z: 0 },
      v: { x: 0, y: 2, z: 0 }
    },
    { // Face 1: Back
      symbolIdx: 1,
      normal: { x: 0, y: 0, z: -1 },
      center: { x: 0, y: 0, z: -1 },
      u: { x: -2, y: 0, z: 0 },
      v: { x: 0, y: 2, z: 0 }
    },
    { // Face 2: Right
      symbolIdx: 2,
      normal: { x: 1, y: 0, z: 0 },
      center: { x: 1, y: 0, z: 0 },
      u: { x: 0, y: 0, z: -2 },
      v: { x: 0, y: 2, z: 0 }
    },
    { // Face 3: Left
      symbolIdx: 3,
      normal: { x: -1, y: 0, z: 0 },
      center: { x: -1, y: 0, z: 0 },
      u: { x: 0, y: 0, z: 2 },
      v: { x: 0, y: 2, z: 0 }
    },
    { // Face 4: Top
      symbolIdx: 4,
      normal: { x: 0, y: -1, z: 0 },
      center: { x: 0, y: -1, z: 0 },
      u: { x: 2, y: 0, z: 0 },
      v: { x: 0, y: 0, z: 2 }
    },
    { // Face 5: Bottom
      symbolIdx: 5,
      normal: { x: 0, y: 1, z: 0 },
      center: { x: 0, y: 1, z: 0 },
      u: { x: 2, y: 0, z: 0 },
      v: { x: 0, y: 0, z: -2 }
    }
  ];

  // Map symbols to specific settling Euler angles
  function getTargetAngles(symbol: SymbolKey) {
    const idx = SYMBOL_KEYS.indexOf(symbol);
    switch (idx) {
      case 0: // crown -> Front Face
        return { x: 0, y: 0, z: 0 };
      case 1: // flag -> Back Face
        return { x: 0, y: Math.PI, z: 0 };
      case 2: // heart -> Right Face
        return { x: 0, y: -Math.PI / 2, z: 0 };
      case 3: // spade -> Left Face
        return { x: 0, y: Math.PI / 2, z: 0 };
      case 4: // diamond -> Top Face
        return { x: -Math.PI / 2, y: 0, z: 0 };
      case 5: // club -> Bottom Face
        return { x: Math.PI / 2, y: 0, z: 0 };
      default:
        return { x: 0, y: 0, z: 0 };
    }
  }

  // Helper for shortest path rotation wrapping
  function wrapAngle(a: number) {
    a = a % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // 3D rotation around Y, then X, then Z
  function rotate3D(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    // Rotate around Y
    let x1 = x * Math.cos(ry) + z * Math.sin(ry);
    let y1 = y;
    let z1 = -x * Math.sin(ry) + z * Math.cos(ry);

    // Rotate around X
    let x2 = x1;
    let y2 = y1 * Math.cos(rx) - z1 * Math.sin(rx);
    let z2 = y1 * Math.sin(rx) + z1 * Math.cos(rx);

    // Rotate around Z
    let x3 = x2 * Math.cos(rz) - y2 * Math.sin(rz);
    let y3 = x2 * Math.sin(rz) + y2 * Math.cos(rz);

    return { x: x3, y: y3, z: z2 };
  }

  // Initialize dice in resting positions centered in their respective compartments
  function initDice() {
    if (!canvas) return;
    const colWidth = canvas.width / 6;

    dice = Array.from({ length: 6 }, (_, i) => {
      const target = rollOutcome[i] || "crown";
      const targetAngles = getTargetAngles(target);
      return {
        id: i,
        x: (i + 0.5) * colWidth,
        y: canvas.height / 2,
        vx: 0,
        vy: 0,
        rotX: targetAngles.x,
        rotY: targetAngles.y,
        rotZ: targetAngles.z,
        avX: 0,
        avY: 0,
        avZ: 0,
        targetSymbol: target,
        currentSymbol: target,
        isSettled: true,
      };
    });
  }

  let images: Record<string, HTMLCanvasElement> = {};
  let imagesLoaded = false;

  // Since the new high-fidelity assets have a solid yellow background and no white borders,
  // we draw the image directly without keying out white to preserve glossy specular highlights.
  function makeBackgroundTransparent(img: HTMLImageElement): HTMLCanvasElement {
    const offCanvas = document.createElement("canvas");
    offCanvas.width = img.naturalWidth || img.width;
    offCanvas.height = img.naturalHeight || img.height;
    const offCtx = offCanvas.getContext("2d");
    if (!offCtx) return offCanvas;
    offCtx.drawImage(img, 0, 0);
    return offCanvas;
  }

  // Pre-compile Path2D objects for drawing SVG paths on Canvas
  let paths: Record<string, Path2D> = {};
  onMount(() => {
    Object.keys(SYMBOLS).forEach((key) => {
      paths[key] = new Path2D(SYMBOLS[key].svgPath);
    });
    
    // Pre-load all 6 dice face PNG images
    const keys = Object.keys(SYMBOLS);
    let loadedCount = 0;
    keys.forEach((key) => {
      const img = new Image();
      img.src = `/images/${key}.png`;
      img.onload = () => {
        // Filter white pixels out dynamically
        const transCanvas = makeBackgroundTransparent(img);
        images[key] = transCanvas;
        
        loadedCount++;
        if (loadedCount === keys.length) {
          imagesLoaded = true;
          draw();
        }
      };
    });

    // Resize handler to support responsive canvas sizing
    handleResize();
    ctx = canvas.getContext("2d");
    window.addEventListener("resize", handleResize);
    initDice();
    draw();
  });

  onDestroy(() => {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    window.removeEventListener("resize", handleResize);
  });

  function handleResize() {
    if (!canvas) return;
    const container = canvas.parentElement;
    if (container) {
      canvas.width = container.clientWidth;
      canvas.height = 240; // Fixed height tray
      initDice();
      draw();
    }
  }

  // Triggered when the parent initiates a roll
  $: if (isRolling && dice.length > 0) {
    triggerRollAnimation();
  }

  // Update targets if outcome changes while rolling or settled
  $: if (rollOutcome.length === 6 && dice.length === 6) {
    dice.forEach((die, idx) => {
      die.targetSymbol = rollOutcome[idx];
      if (!isRolling && die.isSettled) {
        const targetAngles = getTargetAngles(rollOutcome[idx]);
        die.rotX = targetAngles.x;
        die.rotY = targetAngles.y;
        die.rotZ = targetAngles.z;
        die.currentSymbol = rollOutcome[idx];
      }
    });
  }

  function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
    // Clear Canvas
    ctx.clearRect(0, 0, width, height);

    // Draw tray gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, "#0a141c");
    bgGrad.addColorStop(1, "#12202b");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const colWidth = width / 6;

    // Draw glowing compartments in the background
    for (let i = 0; i < 6; i++) {
      const centerX = (i + 0.5) * colWidth;
      const centerY = height / 2;
      
      const compGrad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, colWidth * 0.8);
      compGrad.addColorStop(0, "rgba(33, 55, 67, 0.3)");
      compGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = compGrad;
      ctx.fillRect(i * colWidth, 0, colWidth, height);
    }

    // Grid divider lines (fading gradient borders)
    for (let i = 1; i < 6; i++) {
      const x = i * colWidth;
      const lineGrad = ctx.createLinearGradient(x, 0, x, height);
      lineGrad.addColorStop(0, "rgba(47, 69, 80, 0)");
      lineGrad.addColorStop(0.2, "rgba(47, 69, 80, 0.4)");
      lineGrad.addColorStop(0.5, "rgba(47, 69, 80, 0.8)");
      lineGrad.addColorStop(0.8, "rgba(47, 69, 80, 0.4)");
      lineGrad.addColorStop(1, "rgba(47, 69, 80, 0)");
      
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }

  function triggerRollAnimation() {
    if (!canvas) return;
    
    // Inject massive force/velocity into the dice
    dice.forEach((die, i) => {
      die.isSettled = false;
      die.vx = (Math.random() - 0.5) * 35;
      die.vy = (Math.random() - 0.5) * 35;
      die.avX = (Math.random() - 0.5) * 0.9;
      die.avY = (Math.random() - 0.5) * 0.9;
      die.avZ = (Math.random() - 0.5) * 0.9;
      
      die.rotX = Math.random() * Math.PI * 2;
      die.rotY = Math.random() * Math.PI * 2;
      die.rotZ = Math.random() * Math.PI * 2;
    });

    const startTime = Date.now();
    const duration = 2000; // 2 seconds total rolling time

    function update() {
      if (!ctx || !canvas) return;

      const elapsed = Date.now() - startTime;
      const isEnding = elapsed > duration - 800; // Apply centering/gravity in the last 800ms
      const isFinished = elapsed >= duration;

      drawBackground(ctx, canvas.width, canvas.height);

      const colWidth = canvas.width / 6;

      // Physics loop
      for (let i = 0; i < dice.length; i++) {
        const d = dice[i];

        if (isFinished) {
          d.vx = 0;
          d.vy = 0;
          d.avX = 0;
          d.avY = 0;
          d.avZ = 0;
          
          const targetAngles = getTargetAngles(d.targetSymbol);
          d.rotX = targetAngles.x;
          d.rotY = targetAngles.y;
          d.rotZ = targetAngles.z;
          
          d.isSettled = true;
          d.currentSymbol = d.targetSymbol;
          
          // Guide to neat end-positions
          const targetX = (i + 0.5) * colWidth;
          d.x += (targetX - d.x) * 0.25;
          d.y += (canvas.height / 2 - d.y) * 0.25;
        } else {
          // Physics movement
          d.x += d.vx;
          d.y += d.vy;
          
          d.rotX += d.avX;
          d.rotY += d.avY;
          d.rotZ += d.avZ;

          // Apply Friction
          d.vx *= FRICTION;
          d.vy *= FRICTION;
          d.avX *= FRICTION;
          d.avY *= FRICTION;
          d.avZ *= FRICTION;

          // Target pulling force towards grid cells in last stage
          if (isEnding) {
            const targetX = (i + 0.5) * colWidth;
            const targetY = canvas.height / 2;
            
            d.vx += (targetX - d.x) * 0.08;
            d.vy += (targetY - d.y) * 0.08;
            
            // Torque alignment to correct face orientation
            const targetAngles = getTargetAngles(d.targetSymbol);
            d.rotX = wrapAngle(d.rotX);
            d.rotY = wrapAngle(d.rotY);
            d.rotZ = wrapAngle(d.rotZ);

            d.rotX += (targetAngles.x - d.rotX) * 0.08;
            d.rotY += (targetAngles.y - d.rotY) * 0.08;
            d.rotZ += (targetAngles.z - d.rotZ) * 0.08;
            
            // Swap to target symbol visually as it settles
            d.currentSymbol = d.targetSymbol;
          } else {
            // Rapid symbol swapping based on velocity during fast spins
            if (Math.abs(d.vx) > 2) {
              const keys = Object.keys(SYMBOLS);
              d.currentSymbol = keys[Math.floor(Math.random() * keys.length)] as SymbolKey;
            }
          }

          // Border collisions
          if (d.x - HALF_DICE < 0) {
            d.x = HALF_DICE;
            d.vx = -d.vx * RESTITUTION;
            d.avX += (Math.random() - 0.5) * 0.1;
          } else if (d.x + HALF_DICE > canvas.width) {
            d.x = canvas.width - HALF_DICE;
            d.vx = -d.vx * RESTITUTION;
            d.avX += (Math.random() - 0.5) * 0.1;
          }

          if (d.y - HALF_DICE < 0) {
            d.y = HALF_DICE;
            d.vy = -d.vy * RESTITUTION;
            d.avY += (Math.random() - 0.5) * 0.1;
          } else if (d.y + HALF_DICE > canvas.height) {
            d.y = canvas.height - HALF_DICE;
            d.vy = -d.vy * RESTITUTION;
            d.avY += (Math.random() - 0.5) * 0.1;
          }

          // Dice-to-Dice Collisions
          for (let j = i + 1; j < dice.length; j++) {
            const other = dice[j];
            const dx = other.x - d.x;
            const dy = other.y - d.y;
            const dist = Math.hypot(dx, dy);
            const minDist = DICE_SIZE;

            if (dist < minDist) {
              // Overlap separation
              const overlap = minDist - dist;
              const nx = dx / dist;
              const ny = dy / dist;

              d.x -= nx * overlap * 0.5;
              d.y -= ny * overlap * 0.5;
              other.x += nx * overlap * 0.5;
              other.y += ny * overlap * 0.5;

              // Swap velocities (elastic bounce)
              const kx = d.vx - other.vx;
              const ky = d.vy - other.vy;
              const p = 2 * (nx * kx + ny * ky) / 2;

              d.vx -= nx * p * RESTITUTION;
              d.vy -= ny * p * RESTITUTION;
              other.vx += nx * p * RESTITUTION;
              other.vy += ny * p * RESTITUTION;
            }
          }
        }

        // Draw Die
        drawDie(ctx, d);
      }

      if (isFinished) {
        // Snap all dice to final grid positions and fire callback
        drawBackground(ctx, canvas.width, canvas.height);

        dice.forEach(d => {
          const targetX = (d.id + 0.5) * colWidth;
          d.x = targetX;
          d.y = canvas.height / 2;
          
          const targetAngles = getTargetAngles(d.targetSymbol);
          d.rotX = targetAngles.x;
          d.rotY = targetAngles.y;
          d.rotZ = targetAngles.z;
          
          d.currentSymbol = d.targetSymbol;
          drawDie(ctx!, d);
        });

        onRollComplete();
        return; // Stop the animation loop
      } else {
        animationFrameId = requestAnimationFrame(update);
      }
    }

    animationFrameId = requestAnimationFrame(update);
  }

  // Draw an individual projected 3D cube with lighting, face bevels, and warped SVGs
  function drawDie(ctx: CanvasRenderingContext2D, d: DiePhysics) {
    // 1. Draw floor shadow under the die center
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.beginPath();
    ctx.ellipse(d.x, d.y + 25, DICE_SIZE * 0.55, DICE_SIZE * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 1b. Draw soft radial back-glow behind the cube
    ctx.save();
    const isBettedOnDie = !isRolling && (d.targetSymbol in bets);
    const currentSymbolInfo = SYMBOLS[d.currentSymbol];
    const glowColor = isBettedOnDie && currentSymbolInfo ? currentSymbolInfo.color : "rgba(0, 178, 255, 0.35)";
    
    const backGlow = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, DICE_SIZE * 0.85);
    backGlow.addColorStop(0, glowColor);
    backGlow.addColorStop(0.35, glowColor.replace(/[\d\.]+\)$/, "0.15)"));
    backGlow.addColorStop(0.7, glowColor.replace(/[\d\.]+\)$/, "0.05)"));
    backGlow.addColorStop(1, "transparent");
    
    ctx.fillStyle = backGlow;
    ctx.beginPath();
    ctx.arc(d.x, d.y, DICE_SIZE * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Compute coordinates for all 6 faces under 3D rotation
    const facesData = FACES.map((face, index) => {
      const rotCenter = rotate3D(face.center.x * HALF_DICE, face.center.y * HALF_DICE, face.center.z * HALF_DICE, d.rotX, d.rotY, d.rotZ);
      const rotNormal = rotate3D(face.normal.x, face.normal.y, face.normal.z, d.rotX, d.rotY, d.rotZ);
      const rotU = rotate3D(face.u.x * HALF_DICE, face.u.y * HALF_DICE, face.u.z * HALF_DICE, d.rotX, d.rotY, d.rotZ);
      const rotV = rotate3D(face.v.x * HALF_DICE, face.v.y * HALF_DICE, face.v.z * HALF_DICE, d.rotX, d.rotY, d.rotZ);

      return {
        index,
        symbolKey: SYMBOL_KEYS[face.symbolIdx],
        rotCenter,
        rotNormal,
        rotU,
        rotV
      };
    });

    // 3. Painter's algorithm: sort faces by Z (from back to front)
    facesData.sort((a, b) => a.rotCenter.z - b.rotCenter.z);

    // 4. Render visible faces
    facesData.forEach((face) => {
      // Back-face culling (only draw faces tilted towards camera)
      if (face.rotNormal.z <= 0) return;

      const symbol = SYMBOLS[face.symbolKey];
      if (!symbol) return;

      const isBetted = !isRolling && (face.symbolKey in bets);

      // Rotate quad corner vertices
      const pTL = {
        x: face.rotCenter.x - 0.5 * face.rotU.x - 0.5 * face.rotV.x,
        y: face.rotCenter.y - 0.5 * face.rotU.y - 0.5 * face.rotV.y
      };
      const pTR = {
        x: face.rotCenter.x + 0.5 * face.rotU.x - 0.5 * face.rotV.x,
        y: face.rotCenter.y + 0.5 * face.rotU.y - 0.5 * face.rotV.y
      };
      const pBR = {
        x: face.rotCenter.x + 0.5 * face.rotU.x + 0.5 * face.rotV.x,
        y: face.rotCenter.y + 0.5 * face.rotU.y + 0.5 * face.rotV.y
      };
      const pBL = {
        x: face.rotCenter.x - 0.5 * face.rotU.x + 0.5 * face.rotV.x,
        y: face.rotCenter.y - 0.5 * face.rotU.y + 0.5 * face.rotV.y
      };

      // Shading calculation (diffuse dot-product against a top-left-front light source)
      const dot = face.rotNormal.x * 0.3 - face.rotNormal.y * 0.5 + face.rotNormal.z * 0.8;
      const intensity = Math.max(0, Math.min(1, (dot + 1) / 2));
      const opacity = 0.55 * (1 - intensity); // Darker on angled faces

      // --- Draw Face ---
      ctx.save();
      // Clip to rounded quad face shape to trim any white corners from generated PNG
      drawRoundedQuad(
        ctx,
        { x: d.x + pTL.x, y: d.y + pTL.y },
        { x: d.x + pTR.x, y: d.y + pTR.y },
        { x: d.x + pBR.x, y: d.y + pBR.y },
        { x: d.x + pBL.x, y: d.y + pBL.y },
        12 // Corner radius
      );
      ctx.clip();

      const cx = d.x + face.rotCenter.x;
      const cy = d.y + face.rotCenter.y;
      
      // Draw loaded PNG face texture
      ctx.save();
      ctx.transform(face.rotU.x, face.rotU.y, face.rotV.x, face.rotV.y, cx, cy);
      const img = images[face.symbolKey];
      if (img && imagesLoaded) {
        ctx.drawImage(img, -0.54, -0.54, 1.08, 1.08); // Scale up by 8% to crop white borders
      } else {
        // Fallback yellow base if image not loaded yet
        ctx.fillStyle = "#FFD900";
        ctx.fillRect(-0.5, -0.5, 1, 1);
      }
      ctx.restore();

      // Render diffuse shadow overlay in local space
      ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;
      ctx.save();
      ctx.transform(face.rotU.x, face.rotU.y, face.rotV.x, face.rotV.y, cx, cy);
      ctx.fillRect(-0.5, -0.5, 1, 1);
      ctx.restore();

      ctx.restore(); // Restore clipping state

      // Draw active neon border glow or high-contrast black border stroke
      ctx.save();
      drawRoundedQuad(
        ctx,
        { x: d.x + pTL.x, y: d.y + pTL.y },
        { x: d.x + pTR.x, y: d.y + pTR.y },
        { x: d.x + pBR.x, y: d.y + pBR.y },
        { x: d.x + pBL.x, y: d.y + pBL.y },
        12
      );
      if (isBetted) {
        ctx.strokeStyle = symbol.color;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle = "#111111"; // thick black outline
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      ctx.restore();

      // Radial inner glow behind symbol for matches
      if (isBetted) {
        ctx.save();
        const radGlow = ctx.createRadialGradient(
          d.x + face.rotCenter.x, d.y + face.rotCenter.y, 2,
          d.x + face.rotCenter.x, d.y + face.rotCenter.y, HALF_DICE * 0.85
        );
        radGlow.addColorStop(0, symbol.color + "35");
        radGlow.addColorStop(1, "transparent");
        ctx.fillStyle = radGlow;
        ctx.beginPath();
        ctx.arc(d.x + face.rotCenter.x, d.y + face.rotCenter.y, HALF_DICE * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
  }

  // Draw quad with rounded corners using vector projection math
  function drawRoundedQuad(
    ctx: CanvasRenderingContext2D,
    p0: { x: number; y: number },
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    p3: { x: number; y: number },
    radius: number
  ) {
    const points = [p0, p1, p2, p3];
    ctx.beginPath();

    for (let i = 0; i < 4; i++) {
      const pCurrent = points[i];
      const pNext = points[(i + 1) % 4];
      const pPrev = points[(i + 3) % 4];

      const dx1 = pPrev.x - pCurrent.x;
      const dy1 = pPrev.y - pCurrent.y;
      const len1 = Math.hypot(dx1, dy1);

      const dx2 = pNext.x - pCurrent.x;
      const dy2 = pNext.y - pCurrent.y;
      const len2 = Math.hypot(dx2, dy2);

      // Keep corner curves proportional when rotation compresses edges
      const r = Math.min(radius, len1 * 0.4, len2 * 0.4);

      const x1 = pCurrent.x + (dx1 / len1) * r;
      const y1 = pCurrent.y + (dy1 / len1) * r;

      const x2 = pCurrent.x + (dx2 / len2) * r;
      const y2 = pCurrent.y + (dy2 / len2) * r;

      if (i === 0) {
        ctx.moveTo(x1, y1);
      } else {
        ctx.lineTo(x1, y1);
      }
      ctx.quadraticCurveTo(pCurrent.x, pCurrent.y, x2, y2);
    }
    ctx.closePath();
  }

  // Fallback static draw
  function draw() {
    if (!ctx || !canvas) return;
    drawBackground(ctx, canvas.width, canvas.height);

    if (dice.length > 0) {
      dice.forEach(d => drawDie(ctx!, d));
    }
  }
</script>

<div class="dice-canvas-wrapper">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .dice-canvas-wrapper {
    position: relative;
    width: 100%;
    border-radius: var(--border-radius-xl);
    overflow: hidden;
    background: linear-gradient(180deg, #0a141c, #12202b);
    border: 1px solid rgba(255, 255, 255, 0.05);
    box-shadow: 
      inset 0 10px 30px rgba(0, 0, 0, 0.6),
      0 10px 30px rgba(0, 0, 0, 0.3);
    height: 240px;
    display: flex;
    align-items: center;
    transition: border-color var(--transition-normal);
  }

  .dice-canvas-wrapper:hover {
    border-color: rgba(255, 255, 255, 0.1);
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
