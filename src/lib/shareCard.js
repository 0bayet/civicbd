const WIDTH = 1080;
const HEIGHT = 1080;

function wrap(ctx, text, maxWidth, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, "")}…`;
    return kept;
  }
  return lines;
}

export function shareHeadline(card) {
  if (card.status === "resolved") {
    return card.days !== null && card.days !== undefined ? `Fixed in ${card.days} ${card.days === 1 ? "day" : "days"}` : "Fixed";
  }
  return card.statusLabel ?? "Reported";
}

export function drawShareCard(canvas, card) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  const resolved = card.status === "resolved";

  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, resolved ? "#04573b" : "#1c2f66");
  gradient.addColorStop(1, resolved ? "#023826" : "#0d1838");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath();
  ctx.arc(WIDTH - 120, 140, 260, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#9be8c2";
  ctx.font = "700 44px 'Noto Sans Bengali', system-ui, sans-serif";
  ctx.fillText("CivicBD", 80, 120);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "500 28px 'Noto Sans Bengali', system-ui, sans-serif";
  ctx.fillText("See it. Report it. Solve it.", 80, 164);

  ctx.fillStyle = "#f2b632";
  ctx.font = "800 88px 'Noto Sans Bengali', system-ui, sans-serif";
  const headLines = wrap(ctx, shareHeadline(card), WIDTH - 160, 2);
  headLines.forEach((text, index) => ctx.fillText(text, 80, 330 + index * 100));

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 54px 'Noto Sans Bengali', system-ui, sans-serif";
  const titleTop = 330 + headLines.length * 100 + 40;
  const titleLines = wrap(ctx, card.title, WIDTH - 160, 4);
  titleLines.forEach((text, index) => ctx.fillText(text, 80, titleTop + index * 70));

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "500 34px 'Noto Sans Bengali', system-ui, sans-serif";
  const metaTop = titleTop + titleLines.length * 70 + 30;
  [card.categoryLabel, card.location].filter(Boolean).forEach((text, index) => {
    const lines = wrap(ctx, text, WIDTH - 160, 1);
    ctx.fillText(lines[0], 80, metaTop + index * 50);
  });

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(0, HEIGHT - 190, WIDTH, 190);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 40px 'Noto Sans Bengali', system-ui, sans-serif";
  ctx.fillText(card.ref ?? "", 80, HEIGHT - 105);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = "500 30px 'Noto Sans Bengali', system-ui, sans-serif";
  const support = `${card.supporters ?? 0} ${card.supporters === 1 ? "supporter" : "supporters"}`;
  ctx.fillText(support, 80, HEIGHT - 55);
  if (card.url) {
    ctx.textAlign = "right";
    ctx.fillText(card.url.replace(/^https?:\/\//, "").slice(0, 38), WIDTH - 80, HEIGHT - 55);
    ctx.textAlign = "left";
  }
  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the picture"))), "image/png");
  });
}
