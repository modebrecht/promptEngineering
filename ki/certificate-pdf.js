// Build the certificate entirely in the browser. No network or printer needed.
const WIDTH = 595.28;
const HEIGHT = 841.89;

function jpegToPdf(jpeg, pixelWidth, pixelHeight) {
  const chunks = [];
  const offsets = [0];
  const encoder = new TextEncoder();
  let length = 0;
  function append(value) {
    const chunk = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(chunk);
    length += chunk.byteLength;
  }
  function object(id, ...parts) {
    offsets[id] = length;
    append(id + " 0 obj\n");
    parts.forEach(append);
    append("\nendobj\n");
  }
  const draw = `q\n${WIDTH} 0 0 ${HEIGHT} 0 0 cm\n/Certificate Do\nQ\n`;
  append("%PDF-1.4\n");
  append(new Uint8Array([37, 226, 227, 207, 211, 10]));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /XObject << /Certificate 4 0 R >> >> /Contents 5 0 R >>`);
  object(4, `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length ${jpeg.byteLength} >>\nstream\n`, jpeg, "\nendstream");
  object(5, `<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
  const xref = length;
  append("xref\n0 6\n0000000000 65535 f \n");
  offsets.slice(1).forEach(offset => append(String(offset).padStart(10, "0") + " 00000 n \n"));
  append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}

async function iconImage(element, color) {
  const svg = element.cloneNode(true);
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", "128");
  svg.setAttribute("height", "128");
  svg.setAttribute("color", color);
  const src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = src;
    });
    return img;
  } finally {
    URL.revokeObjectURL(src);
  }
}

export async function buildCertificatePDF(certificate) {
  const getText = selector => certificate.querySelector(selector).textContent.trim();
  const cards = [...certificate.querySelectorAll(".cert-badges .mini")];
  const name = getText(".who");
  const title = getText("h2");
  const summary = getText(".what");
  const date = getText(".date");
  const gold = "#fbbf24";
  const trophy = iconImage(certificate.querySelector(".trophy svg"), gold);
  const badges = cards.map(card => {
    const style = getComputedStyle(card);
    const color = style.getPropertyValue("--mc").trim();
    const glow = style.getPropertyValue("--mg").trim();
    return {
      color, glow, icon: iconImage(card.querySelector("svg"), color),
      stars: card.querySelectorAll(".star.on").length,
      bonus: card.classList.contains("s2")
    };
  });
  const [trophyImg, ...icons] = await Promise.all([trophy, ...badges.map(badge => badge.icon)]);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(WIDTH * 3);
  canvas.height = Math.round(HEIGHT * 3);
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT);
  const center = WIDTH / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function gradient(x1, y1, x2, y2, stops) {
    const result = ctx.createLinearGradient(x1, y1, x2, y2);
    stops.forEach(([offset, color]) => result.addColorStop(offset, color));
    return result;
  }
  function round(x, y, w, h, radius, fill, stroke, size = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = size; ctx.stroke(); }
  }
  function text(value, y, size, weight, color, width = 460) {
    ctx.font = `${weight} ${size}px system-ui,sans-serif`;
    while (ctx.measureText(value).width > width && size > 13) {
      ctx.font = `${weight} ${--size}px system-ui,sans-serif`;
    }
    ctx.fillStyle = color;
    ctx.fillText(value, center, y, width);
  }
  function star(x, y, filled) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? 2.2 : 4.7;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? gold : "#334155";
    ctx.fill();
  }

  ctx.fillStyle = gradient(0, HEIGHT, WIDTH, 0, [[0,"#082d40"],[.47,"#0f172a"],[1,"#211944"]]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  round(26, 28, WIDTH - 52, HEIGHT - 56, 22,
    gradient(0, 28, WIDTH, HEIGHT, [[0,"#1e293b"],[1,"#101829"]]), "#896b25", 2);
  const rows = Math.ceil(badges.length / 4);
  const start = (HEIGHT - (302 + rows * 105)) / 2;
  ctx.save();
  ctx.shadowColor = "#d9952d";
  ctx.shadowBlur = 36;
  ctx.drawImage(trophyImg, center - 33, start, 66, 66);
  ctx.restore();
  text("U R K U N D E", start + 87, 15, 800, gold);
  text(title, start + 134, 39, 800, "#f1f5f9");
  if (name) text(name, start + 184, 29, 750, "#ffffff");
  text(summary, start + 219, 17, 500, "#cbd5e1");
  for (let i = 0; i < badges.length; i++) {
    const b = badges[i];
    const row = Math.floor(i / 4);
    const col = i % 4;
    const inRow = Math.min(4, badges.length - row * 4);
    const x = center - (inRow * 90 - 14) / 2 + col * 90;
    const y = start + 250 + row * 105;
    ctx.save();
    ctx.shadowColor = b.glow;
    ctx.shadowBlur = 24;
    round(x, y, 76, 97, 13,
      gradient(x,y,x+76,y+97,[[0,b.bonus ? "#221944" : "#1d293e"],[1,"#10172a"]]),
      gradient(x,y,x+76,y+97,[[0,b.color],[.48,b.bonus ? "#ddd6fe" : "#fde68a"],[1,b.color]]), 2.4);
    ctx.restore();
    ctx.drawImage(icons[i], x + 22, y + 18, 32, 32);
    for (let j = 0; j < 3; j++) star(x + 25 + j * 13, y + 69, j < b.stars);
  }
  text(date, start + 269 + rows * 105, 13, 500, "#94a3b8");
  const jpeg = await new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error("PDF-Bild konnte nicht erstellt werden.")), "image/jpeg", .94
  ));
  return jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height);
}
