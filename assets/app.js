/* Borno & Stitch — shared site script (no build step, no dependencies) */

const WHATSAPP = "918296582762";
const TYPES = { tshirt: "T-Shirt", hoodie: "Hoodie" };
const SIZES = ["S", "M", "L", "XL", "XXL"];
// Garment measurements in inches: [chest, length, shoulder, sleeve]
const SIZE_CHARTS = {
  tshirt: {
    S: [38, 26.5, 17.5, 8],
    M: [40, 27.5, 18.5, 8.5],
    L: [42, 28.5, 19.5, 9],
    XL: [44, 29.5, 20.5, 9.5],
    XXL: [46, 30.5, 21.5, 10],
  },
  hoodie: {
    S: [40, 26.5, 18.5, 24],
    M: [42, 27.5, 19.5, 24.5],
    L: [44, 28.5, 20.5, 25],
    XL: [46, 29.5, 21.5, 25.5],
    XXL: [48, 30.5, 22.5, 26],
  },
};
const COLORS = {
  black: { name: "Black", hex: "#1E1E20", dot: "⚫" },
  white: { name: "White", hex: "#F7F5F0", dot: "⚪" },
  navy: { name: "Navy Blue", hex: "#1E2D4A", dot: "🔵" },
  purple: { name: "Dark Purple", hex: "#3E2250", dot: "🟣" },
  maroon: { name: "Maroon", hex: "#641C28", dot: "🔴" },
};
const COLOR_KEYS = Object.keys(COLORS);
const cardColor = (d, i = 0) => {
  const n = parseInt(String(d.id).replace(/\D/g, ""), 10);
  return COLORS[d.color]
    ? d.color
    : COLOR_KEYS[(n > 0 ? n - 1 : i) % COLOR_KEYS.length];
};
const SECTIONS = {
  proverbs: "Proverbs",
  heritage: "Heritage",
  cultural: "Cultural",
};

const priceOf = (d) => Number(d.price) || 0;
const SALE_OFF = 0.2; // Christmas sale: 20% off everything
const saleOf = (d) => Math.round(priceOf(d) * (1 - SALE_OFF));
const titleOf = (d) =>
  d.name || `${SECTIONS[d.section] || ""} ${TYPES[d.type] || d.id}`.trim();
const inr = (n) => "₹" + n.toLocaleString("en-IN");
const priceTag = (d) =>
  `<s aria-label="was">${inr(priceOf(d))}</s> <b>${inr(saleOf(d))}</b> <span class="off">20% off</span>`;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const collectionOf = (d) =>
  d.section === "proverbs" ? "Proverbs" : "My Tripura · " + SECTIONS[d.section];

/* ---------- garment mockup (custom studio blanks in assets/garments, print layered on top) ---------- */
// box = print area as % of the 1000x1200 image [left, top, width, height]; zoom/origin drive the 3 views.
const GARMENTS = {
  tshirt: { box: [30, 26, 40, 34], print: 2, fabric: [3.2, "49% 16%"] },
  hoodie: { box: [32, 33, 36, 30], print: 2.1, fabric: [2.8, "50% 68%"] },
};
const VIEWS = {
  front: "Front",
  print: "Print close-up",
  fabric: "Fabric detail",
};

function garment(type, color, id, view = "front", eager = false) {
  const g = GARMENTS[type],
    [l, t, w, h] = g.box;
  const printOrigin = `${l + w / 2}% ${t + h / 2}%`;
  const [scale, origin] =
    view === "fabric"
      ? g.fabric
      : [view === "print" ? g.print : 1, printOrigin];
  // white garments use the dark-ink file Dxxx-W.webp, falling back to Dxxx.webp / .png if missing
  const base = id && `designs/${esc(id)}`;
  const src = base && `${base}${color === "white" ? "-W" : ""}.webp`;
  const fallbacks = base
    ? color === "white"
      ? [`${base}.webp`, `${base}-W.png`, `${base}.png`]
      : [`${base}.png`]
    : [];
  const load = eager ? "eager" : "lazy";
  const prio = eager ? ' fetchpriority="high"' : "";
  const onErr = `const f=(this.dataset.fb||'').split(',').filter(Boolean);if(f.length){this.src=f.shift();this.dataset.fb=f.join(',');}else{this.onerror=null;}`;
  // apply mask-image on load so offscreen lazy prints don't trigger eager downloads via CSS mask-image
  const onLoad = `const s=this.nextElementSibling;if(s)s.style.webkitMaskImage=s.style.maskImage='url('+(this.currentSrc||this.src)+')'`;
  const print =
    src && view !== "fabric"
      ? `
      <div class="print" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%">
        <img src="${src}" alt="" loading="${load}" decoding="async"${prio} data-fb="${fallbacks.join(",")}" onerror="${onErr}" onload="${onLoad}">
        <i class="ink" style="background-image:url(assets/garments/${type}-shade.webp);background-size:${1e4 / w}% ${1e4 / h}%;background-position:${(l / (100 - w)) * 100}% ${(t / (100 - h)) * 100}%"></i>
      </div>`
      : "";
  return `<div class="mock" role="img" aria-label="${COLORS[color].name} ${TYPES[type]}${id ? " " + esc(id) : ""}, ${VIEWS[view].toLowerCase()}">
    <div class="zoom" style="--s:${scale};--ps:${g.print};transform-origin:${origin}">
      <img class="base" src="assets/garments/${type}-${color}.webp" alt="" loading="${load}" decoding="async"${prio}>${print}
    </div></div>`;
}

/* ---------- data ---------- */
// shortcut: a static site cannot list a folder, so designs.json is the stock list; add one line per new Dxxx.png.
const getJSON = (f) =>
  fetch("designs/" + f, { mode: "cors", credentials: "same-origin" }).then(
    (r) => {
      if (!r.ok) throw new Error(f);
      return r.json();
    },
  );

/* ---------- cart (localStorage) ---------- */
const CART_KEY = "bs-cart";
const readCart = () => {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
};
let cart = typeof localStorage === "undefined" ? [] : readCart();
const saveCart = () => {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderBag();
};
const cartTotal = (items) => items.reduce((s, i) => s + i.price * i.qty, 0);

function addToCart(d, color, size) {
  const key = `${d.id}|${d.type}|${color}|${size}`;
  const hit = cart.find((i) => i.key === key);
  if (hit) hit.qty++;
  else
    cart.push({
      key,
      id: d.id,
      name: d.name || "",
      type: d.type,
      color,
      size,
      price: saleOf(d),
      qty: 1,
    });
  saveCart();
  const n = document.querySelector(".bag-count");
  n.classList.remove("bump");
  void n.offsetWidth;
  n.classList.add("bump");
  toast(`${d.id} added to bag`, "View bag", openBag);
}

/* ---------- WhatsApp order message ---------- */
const orderRef = (d = new Date()) =>
  "BS-" +
  d.toISOString().slice(2, 10).replace(/-/g, "") +
  "-" +
  Math.random().toString(36).slice(2, 6).padEnd(4, "0").toUpperCase();

function orderMessage(items, c, ref) {
  const rule = "━━━━━━━━━━━━━━━━━━";
  const pcs = items.reduce((s, i) => s + i.qty, 0);
  const lines = items.flatMap((i, n) => [
    `*${n + 1}. ${i.id}${i.name ? " · " + i.name : ""}*`,
    `${i.type === "hoodie" ? "🧥" : "👕"} ${TYPES[i.type]}  │  ${COLORS[i.color].dot} ${COLORS[i.color].name}  │  Size *${i.size}*`,
    `${i.qty} × ${inr(i.price)} = *${inr(i.price * i.qty)}*`,
    "",
  ]);
  return [
    "🧵 *BORNO & STITCH*",
    `_New order · ${ref}_`,
    rule,
    "",
    `🛍️ *ITEMS (${pcs} pc${pcs === 1 ? "" : "s"})*`,
    "",
    ...lines,
    rule,
    `💰 *TOTAL  ${inr(cartTotal(items))}*`,
    rule,
    "",
    "📦 *DELIVER TO*",
    `👤 ${c.name}`,
    `📞 ${c.phone}`,
    c.email ? `✉️ ${c.email}` : null,
    `🏠 ${c.address}`,
    c.landmark ? `📍 Near ${c.landmark}` : null,
    `🏙️ ${c.city}, ${c.state} – ${c.pin}`,
    "",
    "_Please confirm my order and delivery charges._",
  ]
    .filter((l) => l !== null)
    .join("\n");
}
const waLink = (text) =>
  `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

/* ========================================================= DOM ========================================================= */
if (typeof document !== "undefined") {
  const page = document.body.dataset.page;
  const nav = [
    ["index.html", "Home", "home"],
    ["catalogue.html", "Borno Catalogue", "catalogue"],
    ["blog.html", "Blog", "blog"],
  ];

  const santaHat = `<svg class="santa-hat" viewBox="0 0 36 28" aria-hidden="true"><path d="M7 18C9 7 18 3 27 8c3 2 5 6 5 9l-3 1c-2-5-5-6-9-4l-13 4Z" fill="#B91C2E"/><path d="M12 13c3-5 8-7 13-5" fill="none" stroke="#EA6B78" stroke-width="1.6" stroke-linecap="round"/><rect x="4" y="16" width="21" height="5.5" rx="2.75" transform="rotate(-6 14.5 18.75)" fill="#FAF8F4" stroke="#E2D9CA" stroke-width="1"/><circle cx="31.5" cy="18" r="3.4" fill="#FAF8F4" stroke="#E2D9CA" stroke-width="1"/></svg>`;
  const lights = `<div class="xmas-lights" aria-hidden="true">${"<i></i>".repeat(12)}</div>`;

  document.body.insertAdjacentHTML(
    "afterbegin",
    `
    <a class="sr-only" href="#main">Skip to content</a>
    <header class="site-header">${lights}<div class="wrap">
      <a class="brand" href="index.html"><span class="brand-mark"><img src="assets/logo-sm.webp" alt="" width="40" height="40">${santaHat}</span><span><b>Borno &amp; Stitch</b><small>Wear Your Roots</small></span></a>
      <nav class="nav" id="nav" aria-label="Primary">${nav.map(([h, l, p]) => `<a href="${h}"${p === page ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
      <div class="head-actions">
        <button class="bag-btn" id="bagBtn" aria-label="Open bag">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 7h12l1 14H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
          <span class="lbl">Bag</span><span class="bag-count">0</span></button>
        <button class="menu-btn" id="menuBtn" aria-label="Menu" aria-expanded="false" aria-controls="nav">☰</button>
      </div></div></header>`,
  );

  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <footer class="site-footer"><div class="wrap">
      <div class="top">
        <div><a class="brand" href="index.html"><span class="brand-mark"><img src="assets/logo-sm.webp" alt="" width="40" height="40" loading="lazy">${santaHat}</span><span><b>Borno &amp; Stitch</b><small>Wear Your Roots</small></span></a>
          <p>Independent streetwear rooted in Bengali proverbs, expressive script and the heritage of Tripura.</p></div>
        <div><h4>Explore</h4><ul>${nav.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
        <div><h4>Connect</h4><ul>
          <li><a href="mailto:bornostitch@gmail.com" aria-label="Email bornostitch@gmail.com"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>bornostitch@gmail.com</a></li>
          <li><a href="https://wa.me/${WHATSAPP}" target="_blank" rel="noopener" aria-label="WhatsApp +91 82965 82762"><svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592z"/><path d="M11.536 9.687c-.194-.097-1.147-.566-1.325-.631-.178-.065-.307-.097-.437.097-.13.194-.502.631-.615.761-.113.13-.227.146-.421.049-.194-.097-.82-.302-1.561-.963-.577-.515-.966-1.15-1.08-1.345-.113-.194-.012-.299.085-.396.087-.087.194-.227.291-.34.097-.113.13-.194.194-.324.065-.13.032-.243-.016-.34-.049-.097-.437-1.053-.599-1.441-.158-.378-.318-.327-.437-.333l-.372-.006c-.13 0-.34.049-.518.243-.178.194-.68.664-.68 1.619 0 .955.696 1.878.793 2.008.097.13 1.37 2.092 3.318 2.933.464.2.826.32 1.108.41.465.148.889.127 1.224.077.373-.056 1.147-.469 1.309-.922.162-.453.162-.842.113-.923-.049-.081-.178-.13-.372-.227z"/></svg>+91 82965 82762</a></li>
          <li><a href="https://instagram.com/bornostitch" target="_blank" rel="noopener" aria-label="Instagram @bornostitch"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".75"/></svg>@bornostitch</a></li></ul></div>
      </div>
      <div class="footer-word" aria-hidden="true">Borno&amp;Stitch</div>
      <div class="bottom"><span>© ${new Date().getFullYear()} Borno &amp; Stitch · ❄ Merry Christmas</span><span class="bn">শিকড়ের গল্প, আধুনিক পোশাকে।</span></div>
    </div></footer>

    <dialog class="pd" id="pd" aria-label="Product"></dialog>

    <dialog class="sc" id="sizeChart" aria-label="Size chart"></dialog>

    <dialog class="drawer" id="bag" aria-label="Your bag"><div class="drawer-inner">
      <div class="drawer-head"><h2 id="bagTitle">Your Bag</h2><button class="x-btn" data-close aria-label="Close">✕</button></div>
      <div class="drawer-body" id="bagBody"></div>
      <div class="drawer-foot" id="bagFoot"></div>
    </div></dialog>

    <div class="toast" id="toast" role="status" aria-live="polite"><span></span><button></button></div>`,
  );

  /* header */
  const menuBtn = document.getElementById("menuBtn"),
    navEl = document.getElementById("nav");
  menuBtn.onclick = () =>
    menuBtn.setAttribute("aria-expanded", navEl.classList.toggle("open"));
  document.getElementById("bagBtn").onclick = () => openBag();

  /* close dialogs on ✕ or backdrop click */
  document.querySelectorAll("dialog").forEach((dlg) =>
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
    }),
  );

  /* toast */
  let toastTimer;
  window.toast = (text, action, fn) => {
    const t = document.getElementById("toast"),
      b = t.querySelector("button");
    t.querySelector("span").textContent = text;
    b.textContent = action || "";
    b.hidden = !action;
    b.onclick = () => {
      t.classList.remove("show");
      fn && fn();
    };
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  };

  /* reveal on scroll */
  const io = new IntersectionObserver(
    (es) =>
      es.forEach(
        (e) =>
          e.isIntersecting &&
          (e.target.classList.add("in"), io.unobserve(e.target)),
      ),
    { threshold: 0.05, rootMargin: "120px 0px" },
  );
  window.observeReveal = () =>
    document
      .querySelectorAll(".reveal:not(.in)")
      .forEach((el) => io.observe(el));
  observeReveal();

  /* ---------- size chart dialog ---------- */
  window.openSizeChart = (initialType = "tshirt", activeSize = "M", onPick) => {
    const dlg = document.getElementById("sizeChart");
    let chartType = SIZE_CHARTS[initialType] ? initialType : "tshirt",
      unit = "in";
    const fmt = (inches) =>
      unit === "in" ? `${inches}"` : `${(inches * 2.54).toFixed(1)}`;
    const renderChart = () => {
      const rows = SIZE_CHARTS[chartType];
      dlg.innerHTML = `
        <div class="sc-head">
          <div><span class="eyebrow">Fit &amp; Sizing</span><h3>Size Chart</h3></div>
          <button class="x-btn" data-close aria-label="Close">✕</button>
        </div>
        <div class="sc-bar">
          <div class="seg" role="group" aria-label="Garment">
            <button type="button" data-sc-type="tshirt" aria-pressed="${chartType === "tshirt"}">T-Shirt</button>
            <button type="button" data-sc-type="hoodie" aria-pressed="${chartType === "hoodie"}">Hoodie</button>
          </div>
          <div class="seg" role="group" aria-label="Unit">
            <button type="button" data-sc-unit="in" aria-pressed="${unit === "in"}">Inches</button>
            <button type="button" data-sc-unit="cm" aria-pressed="${unit === "cm"}">CM</button>
          </div>
        </div>
        <div class="sc-table-wrap">
          <table class="sc-table">
            <thead><tr><th>Size</th><th>Chest (${unit})</th><th>Length (${unit})</th><th>Shoulder (${unit})</th><th>Sleeve (${unit})</th></tr></thead>
            <tbody>${SIZES.map((s) => {
              const [c, l, sh, sl] = rows[s];
              return `<tr data-sc-size="${s}" aria-selected="${s === activeSize}"><td><b>${s}</b></td><td>${fmt(c)}</td><td>${fmt(l)}</td><td>${fmt(sh)}</td><td>${fmt(sl)}</td></tr>`;
            }).join("")}</tbody>
          </table>
        </div>
        <p class="sc-hint">Tap any row to select that size. Measurements are garment-flat tolerances of ±0.5" (1.3 cm).</p>
        <div class="sc-guide">
          <svg viewBox="0 0 180 170" fill="none" aria-hidden="true">
            <path d="M58 24 38 34 16 62l20 14 14-16v84h80V60l14 16 20-14-22-28-20-10c-8 10-20 14-32 14s-24-4-32-14Z" stroke="#111" stroke-width="2" fill="#EFECE5"/>
            <line x1="50" y1="74" x2="130" y2="74" stroke="#3B1F4B" stroke-width="1.8" stroke-dasharray="4 3"/>
            <line x1="66" y1="26" x2="66" y2="144" stroke="#5C493E" stroke-width="1.8" stroke-dasharray="4 3"/>
            <line x1="38" y1="34" x2="142" y2="34" stroke="#3B1F4B" stroke-width="1.6"/>
            <line x1="142" y1="34" x2="164" y2="62" stroke="#5C493E" stroke-width="1.8"/>
            <circle cx="90" cy="74" r="9" fill="#3B1F4B"/><text x="90" y="77.5" text-anchor="middle" fill="#F7F4EE" font-size="10" font-weight="700">A</text>
            <circle cx="66" cy="108" r="9" fill="#5C493E"/><text x="66" y="111.5" text-anchor="middle" fill="#F7F4EE" font-size="10" font-weight="700">B</text>
            <circle cx="90" cy="34" r="9" fill="#3B1F4B"/><text x="90" y="37.5" text-anchor="middle" fill="#F7F4EE" font-size="10" font-weight="700">C</text>
            <circle cx="154" cy="48" r="9" fill="#5C493E"/><text x="154" y="51.5" text-anchor="middle" fill="#F7F4EE" font-size="10" font-weight="700">D</text>
          </svg>
          <dl class="sc-legend">
            <div><dt>A · Chest</dt><dd>Around the fullest part, 1" below armhole.</dd></div>
            <div><dt>B · Length</dt><dd>Highest shoulder point straight down to hem.</dd></div>
            <div><dt>C · Shoulder</dt><dd>Across the upper back, seam to seam.</dd></div>
            <div><dt>D · Sleeve</dt><dd>From outer shoulder seam to sleeve cuff.</dd></div>
          </dl>
        </div>
        <p class="pd-note">Unisex relaxed fit · Pre-shrunk cotton. Size up for an oversized streetwear drape.</p>`;
      dlg.querySelectorAll("[data-sc-type]").forEach(
        (b) => (b.onclick = () => { chartType = b.dataset.scType; renderChart(); }),
      );
      dlg.querySelectorAll("[data-sc-unit]").forEach(
        (b) => (b.onclick = () => { unit = b.dataset.scUnit; renderChart(); }),
      );
      dlg.querySelectorAll("[data-sc-size]").forEach(
        (r) => (r.onclick = () => {
          activeSize = r.dataset.scSize;
          if (onPick) onPick(activeSize);
          dlg.close();
        }),
      );
    };
    renderChart();
    dlg.showModal();
  };

  /* ---------- product dialog ---------- */
  window.openProduct = (d, initialColor) => {
    const dlg = document.getElementById("pd");
    let color = COLORS[initialColor] ? initialColor : cardColor(d),
      size = "M",
      view = "front";
    dlg.innerHTML = `
      <button class="x-btn" data-close aria-label="Close">✕</button>
      <div class="pd-grid">
        <div class="pd-art"><span class="serial">${esc(d.id)}</span><div id="pdArt" class="pd-main"></div>
          <div class="views" role="radiogroup" aria-label="View">${Object.entries(
            VIEWS,
          )
            .map(
              ([v, label]) =>
                `<button class="view" role="radio" data-view="${v}" title="${label}"></button>`,
            )
            .join("")}</div></div>
        <div class="pd-body">
          <div><span class="eyebrow">${esc(collectionOf(d))}</span>
            <h2>${esc(titleOf(d))}</h2>${d.bn ? `<div class="bn">${esc(d.bn)}</div>` : ""}</div>
          <div class="pd-price">${priceTag(d)}<small>${TYPES[d.type]} · ${SECTIONS[d.section]}</small></div>
          <div><div class="opt-label">Colour <span id="pdColor"></span></div>
            <div class="swatches" role="radiogroup" aria-label="Colour">${Object.entries(
              COLORS,
            )
              .map(
                ([k, c]) =>
                  `<button class="swatch" role="radio" data-color="${k}" aria-label="${c.name}" style="background:${c.hex}"></button>`,
              )
              .join("")}</div></div>
          <div><div class="opt-label">Size <span class="opt-side"><span>Unisex · relaxed fit</span><button type="button" class="chart-btn" id="openSizeChart"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 6H3v12h18V6Z"/><path d="M7 6v4M11 6v3M15 6v4M19 6v3"/></svg>Size chart</button></span></div>
            <div class="sizes" role="radiogroup" aria-label="Size">${SIZES.map((s) => `<button class="size" role="radio" data-size="${s}">${s}</button>`).join("")}</div></div>
          <button class="btn block" id="pdAdd">Add to bag <span class="arr">→</span></button>
          <p class="pd-note">Printed to order. You confirm the order and delivery on WhatsApp.</p>
        </div>
      </div>`;
    const sync = () => {
      dlg.querySelector("#pdArt").innerHTML = garment(
        d.type,
        color,
        d.id,
        view,
        true,
      );
      dlg.querySelectorAll(".view").forEach((b) => {
        b.innerHTML =
          garment(d.type, color, d.id, b.dataset.view, true) +
          `<span>${VIEWS[b.dataset.view]}</span>`;
        b.setAttribute("aria-checked", b.dataset.view === view);
      });
      dlg.querySelector("#pdColor").textContent = COLORS[color].name;
      dlg
        .querySelectorAll(".swatch")
        .forEach((b) =>
          b.setAttribute("aria-checked", b.dataset.color === color),
        );
      dlg
        .querySelectorAll(".size")
        .forEach((b) =>
          b.setAttribute("aria-checked", b.dataset.size === size),
        );
    };
    dlg.querySelectorAll(".swatch").forEach(
      (b) =>
        (b.onclick = () => {
          color = b.dataset.color;
          sync();
        }),
    );
    dlg.querySelectorAll(".size").forEach(
      (b) =>
        (b.onclick = () => {
          size = b.dataset.size;
          sync();
        }),
    );
    dlg.querySelectorAll(".view").forEach(
      (b) =>
        (b.onclick = () => {
          view = b.dataset.view;
          sync();
        }),
    );
    dlg.querySelector("#openSizeChart").onclick = () =>
      openSizeChart(d.type, size, (picked) => {
        size = picked;
        sync();
      });
    dlg.querySelector("#pdAdd").onclick = () => {
      addToCart(d, color, size);
      dlg.close();
    };
    sync();
    dlg.showModal();
    // Preload sibling garment colours + white print variant so swatch taps feel instant
    COLOR_KEYS.forEach((k) => {
      if (k !== color) new Image().src = `assets/garments/${d.type}-${k}.webp`;
    });
    if (d.id && color !== "white") new Image().src = `designs/${d.id}-W.webp`;
  };

  /* ---------- bag + checkout ---------- */
  let step = "bag";
  window.openBag = () => {
    step = "bag";
    renderBag();
    document.getElementById("bag").showModal();
  };

  window.renderBag = () => {
    document.querySelector(".bag-count").textContent = cart.reduce(
      (s, i) => s + i.qty,
      0,
    );
    const body = document.getElementById("bagBody"),
      foot = document.getElementById("bagFoot");
    if (!body) return;
    document.getElementById("bagTitle").textContent =
      step === "checkout" ? "Checkout" : "Your Bag";

    if (step === "done") {
      body.innerHTML = `<div class="done"><span class="bn-serif" style="font-size:2.6rem;color:var(--xmas-red)">ধন্যবাদ</span>
        <b>Merry Christmas — Order sent to WhatsApp</b><p class="pd-note">Hit send in WhatsApp and we will confirm your order and delivery there.</p></div>`;
      foot.innerHTML = `<button class="btn block" data-close>Keep browsing</button>`;
      return;
    }
    if (!cart.length) {
      body.innerHTML = `<div class="bag-empty"><span class="bn-serif">খালি</span>Season's greetings — your bag is empty.</div>`;
      foot.innerHTML = `<a class="btn block" href="catalogue.html">Browse the catalogue <span class="arr">→</span></a>`;
      return;
    }
    const total = `<div class="total-row"><span>Total · ${cart.reduce((s, i) => s + i.qty, 0)} items</span><b>${inr(cartTotal(cart))}</b></div>`;

    if (step === "bag") {
      body.innerHTML = cart
        .map(
          (i, n) => `
        <div class="line-item">
          <div class="thumb">${garment(i.type, i.color, i.id)}</div>
          <div><h4>${esc(i.name || i.id)}</h4>
            <div class="meta">${esc(i.id)} · ${TYPES[i.type]} · ${COLORS[i.color].name} · ${i.size}</div>
            <div class="qty"><button data-q="${n}" data-d="-1" aria-label="Decrease">−</button><output>${i.qty}</output><button data-q="${n}" data-d="1" aria-label="Increase">+</button></div></div>
          <div class="right"><b>${inr(i.price * i.qty)}</b><button class="remove" data-rm="${n}">Remove</button></div>
        </div>`,
        )
        .join("");
      foot.innerHTML =
        total +
        `<button class="btn block" id="toCheckout">Checkout <span class="arr">→</span></button>`;
      body.querySelectorAll("[data-q]").forEach(
        (b) =>
          (b.onclick = () => {
            const i = cart[b.dataset.q];
            i.qty += +b.dataset.d;
            if (i.qty < 1) cart.splice(b.dataset.q, 1);
            saveCart();
          }),
      );
      body.querySelectorAll("[data-rm]").forEach(
        (b) =>
          (b.onclick = () => {
            cart.splice(b.dataset.rm, 1);
            saveCart();
          }),
      );
      foot.querySelector("#toCheckout").onclick = () => {
        step = "checkout";
        renderBag();
      };
      return;
    }

    // checkout
    const saved = JSON.parse(localStorage.getItem("bs-customer") || "{}");
    const f = (id, label, opts = "", full = false, opt = false) => `
      <div class="field${full ? " full" : ""}"><label for="c-${id}">${label}${opt ? " <i>(optional)</i>" : ""}</label>
      ${
        id === "address"
          ? `<textarea id="c-${id}" name="${id}" ${opts}>${esc(saved[id] || "")}</textarea>`
          : `<input id="c-${id}" name="${id}" value="${esc(saved[id] || "")}" ${opts}>`
      }</div>`;
    body.innerHTML = `
      <button class="back-link" id="backBag">← Back to bag</button>
      <form class="form" id="coForm" novalidate>
        ${f("name", "Full name", 'required autocomplete="name"', true)}
        ${f("phone", "Phone", 'required type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit mobile" autocomplete="tel-national"')}
        ${f("email", "Email", 'type="email" autocomplete="email"', false, true)}
        ${f("address", "Full address", 'required autocomplete="street-address" placeholder="House, street, area"', true)}
        ${f("landmark", "Landmark", "", true, true)}
        ${f("pin", "PIN code", 'required inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" autocomplete="postal-code"')}
        ${f("city", "City", 'required autocomplete="address-level2"')}
        ${f("state", "State", 'required autocomplete="address-level1"', true)}
      </form>`;
    foot.innerHTML =
      total +
      `<button class="btn block" type="submit" form="coForm">Place order on WhatsApp <span class="arr">→</span></button>
      <div class="wa-note">Opens WhatsApp with your order filled in. Nothing is charged here.</div>`;
    body.querySelector("#backBag").onclick = () => {
      step = "bag";
      renderBag();
    };
    const form = body.querySelector("#coForm");
    form.onsubmit = (e) => {
      e.preventDefault();
      form.classList.add("tried");
      if (!form.checkValidity()) {
        form.querySelector(":invalid").focus();
        toast("Please fill the required fields");
        return;
      }
      const c = Object.fromEntries(
        [...new FormData(form)].map(([k, v]) => [k, v.trim()]),
      );
      localStorage.setItem("bs-customer", JSON.stringify(c));
      window.open(
        waLink(orderMessage(cart, c, orderRef())),
        "_blank",
        "noopener",
      );
      cart = [];
      step = "done";
      saveCart();
    };
  };
  renderBag();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  /* festive ambient magic sparkles & snow crystals on hero, page headers, and closer */
  const starSvg = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4Z"/></svg>`;
  const flakeSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></svg>`;
  document.querySelectorAll(".hero, .page-head, .closer").forEach((sec) => {
    const layer = document.createElement("div");
    layer.className = "magic-shines";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      Array.from({ length: 6 }, (_, i) => `<span class="magic-star s${i + 1}">${starSvg}</span>`).join("") +
      Array.from({ length: 3 }, (_, i) => `<span class="magic-flake f${i + 1}">${flakeSvg}</span>`).join("");
    sec.appendChild(layer);
  });
}

if (typeof module !== "undefined")
  module.exports = {
    orderMessage,
    orderRef,
    waLink,
    priceOf,
    saleOf,
    titleOf,
    cartTotal,
  };
