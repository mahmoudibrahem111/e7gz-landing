document.documentElement.classList.add("js-ready");

// Mobile nav
const hamburger = document.getElementById("hamburger");
const navLinks = document.getElementById("navLinks");

if (hamburger && navLinks) {
  hamburger.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    hamburger.classList.toggle("open", open);
    hamburger.setAttribute("aria-expanded", String(open));
  });

  navLinks.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      hamburger.classList.remove("open");
      hamburger.setAttribute("aria-expanded", "false");
    })
  );
}

// Navbar state once the page moves
const navbarEl = document.getElementById("navbar");
const syncNavbar = () => {
  if (navbarEl) navbarEl.classList.toggle("scrolled", window.scrollY > 12);
};
window.addEventListener("scroll", syncNavbar, { passive: true });
syncNavbar();

// Active nav link on scroll
const sections = document.querySelectorAll("section[id]");
const links = document.querySelectorAll(".nav-link");

const setActive = () => {
  const scrollPos = window.scrollY + 120;
  let current = "home";
  sections.forEach((section) => {
    if (section.offsetTop <= scrollPos) current = section.id;
  });
  links.forEach((link) =>
    link.classList.toggle("active", link.getAttribute("href") === `#${current}`)
  );
};

window.addEventListener("scroll", setActive, { passive: true });
setActive();

// Segmented tabs (Players / Owners)
function activateTab(group, targetId) {
  const tabs = document.querySelector(`.seg-tabs[data-group="${group}"]`);
  if (!tabs) return;
  tabs.querySelectorAll(".seg-tab").forEach((b) =>
    b.classList.toggle("active", b.dataset.target === targetId)
  );
  document.querySelectorAll(`.tab-panel[data-group="${group}"]`).forEach((panel) => {
    const show = panel.id === targetId;
    panel.classList.toggle("active", show);
    if (show) panel.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
  });
}

document.querySelectorAll(".seg-tabs").forEach((tabs) => {
  const group = tabs.dataset.group;
  tabs.querySelectorAll(".seg-tab").forEach((btn) => {
    btn.addEventListener("click", () => activateTab(group, btn.dataset.target));
  });
});

// Deep link: #owners opens the owner tab in all groups
if (window.location.hash === "#owners") {
  activateTab("features", "feat-owners");
  activateTab("shots", "shots-owners");
  activateTab("how", "how-owners");
  document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
}

// Reveal on scroll (progressive + safe fallback so nothing ever stays invisible)
const revealEls = Array.from(document.querySelectorAll(".reveal"));
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: "0px 0px -24px 0px" }
  );

  revealEls.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 1.05) {
      el.classList.add("visible");
    } else {
      observer.observe(el);
    }
  });

  // Safety net: ensure any element above the fold on hash-jump/fast-scroll reveals
  window.addEventListener(
    "scroll",
    () => {
      revealEls.forEach((el) => {
        if (!el.classList.contains("visible") && el.getBoundingClientRect().top < window.innerHeight) {
          el.classList.add("visible");
          observer.unobserve(el);
        }
      });
    },
    { passive: true }
  );
} else {
  revealEls.forEach((el) => el.classList.add("visible"));
}

// Click-to-play YouTube owner walkthrough cards (zero iframe weight until clicked)
document.querySelectorAll(".demo-card[data-yt]").forEach((card) => {
  const ytId = card.getAttribute("data-yt");
  const thumbBtn = card.querySelector(".demo-thumb");
  if (!ytId || !thumbBtn) return;

  thumbBtn.addEventListener("click", () => {
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`;
    iframe.title = card.querySelector("h4")?.textContent || "E7GZ Owner Walkthrough";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.className = "demo-iframe";

    const wrap = document.createElement("div");
    wrap.className = "demo-player";
    wrap.appendChild(iframe);
    thumbBtn.replaceWith(wrap);
  });
});

// Smart OS-aware sticky mobile CTA bar
(function () {
  const bar = document.getElementById("mobileStickyCta");
  const link = document.getElementById("mobileStickyLink");
  const label = document.getElementById("mobileStickyText");
  const closeBtn = document.getElementById("mobileStickyClose");
  if (!bar || !link || !label) return;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (isIOS) {
    link.href = "https://www.e7gz.app";
    label.setAttribute("data-i18n", "sticky.ios");
    label.textContent =
      document.documentElement.lang === "ar"
        ? "افتح تطبيق الويب (آيفون)"
        : "Open Web App (iPhone)";
  }

  let dismissed = false;
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      dismissed = true;
      bar.classList.remove("show");
      bar.setAttribute("aria-hidden", "true");
    });
  }

  const syncBar = () => {
    if (dismissed) return;
    const show = window.innerWidth <= 640 && window.scrollY > 460;
    bar.classList.toggle("show", show);
    bar.setAttribute("aria-hidden", String(!show));
  };
  window.addEventListener("scroll", syncBar, { passive: true });
  window.addEventListener("resize", syncBar, { passive: true });
  syncBar();
})();

// Live partner stadiums ticker (hydrates from api.e7gz.app/stadiums with graceful fallback)
(function () {
  const track = document.getElementById("liveTickerTrack");
  if (!track) return;

  const duplicateForLoop = () => {
    const items = Array.from(track.children);
    items.forEach((node) => {
      const clone = node.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    });
  };

  fetch("https://api.e7gz.app/stadiums")
    .then((r) => (r.ok ? r.json() : []))
    .then((data) => {
      const list = Array.isArray(data) ? data : (data && (data.content || data.data)) || [];
      if (!list.length) {
        duplicateForLoop();
        return;
      }
      const isAr = document.documentElement.lang === "ar";
      const pills = list.slice(0, 12).map((v) => {
        const name = String(v.name || "E7GZ Venue").replace(/</g, "&lt;");
        const city = String(v.city || v.location || (isAr ? "مصر" : "Egypt")).replace(/</g, "&lt;");
        const price = v.pricePerHour || v.minPrice || v.morningPrice;
        const priceTxt = price ? `${price} ${isAr ? "ج.م/س" : "EGP/hr"}` : (isAr ? "متاح الآن" : "Live slots");
        const cta = isAr ? "احجز الآن ←" : "Book live →";
        const url = `https://www.e7gz.app/venue/${encodeURIComponent(v.id)}`;
        return `<a href="${url}" target="_blank" rel="noopener" class="ticker-pill"><span class="tp-dot"></span><strong>${name}</strong><span>${city} · ${priceTxt}</span><em>${cta}</em></a>`;
      });
      pills.push(
        `<a href="#owner-fasttrack" class="ticker-pill ticker-pill-owner"><span class="tp-dot"></span><strong>${isAr ? "عندك ملعب؟" : "Own a Stadium?"}</strong><span>${isAr ? "0% عمولة أول شهر" : "0% commission Month 1"}</span><em>${isAr ? "سجّله مجاناً ←" : "List free →"}</em></a>`
      );
      track.innerHTML = pills.join("");
      duplicateForLoop();
    })
    .catch(() => duplicateForLoop());
})();

// Interactive Owner Extra-Revenue Calculator
(function () {
  const hrsEl = document.getElementById("calcHrs");
  const priceEl = document.getElementById("calcPrice");
  const hrsVal = document.getElementById("calcHrsVal");
  const priceVal = document.getElementById("calcPriceVal");
  const outEl = document.getElementById("revCalcOut");
  if (!hrsEl || !priceEl || !outEl) return;

  const render = () => {
    const h = Number(hrsEl.value) || 8;
    const p = Number(priceEl.value) || 300;
    const monthly = h * p * 4;
    if (hrsVal) hrsVal.textContent = String(h);
    if (priceVal) priceVal.textContent = String(p);
    const isAr = document.documentElement.lang === "ar";
    outEl.textContent = isAr
      ? `+${monthly.toLocaleString("en-US")} ج.م / شهر`
      : `+${monthly.toLocaleString("en-US")} EGP / mo`;
  };

  hrsEl.addEventListener("input", render);
  priceEl.addEventListener("input", render);
  const langBtn = document.getElementById("langToggle");
  if (langBtn) langBtn.addEventListener("click", () => setTimeout(render, 20));
  render();
})();

// Floating desktop Owner Fast-Track dock
(function () {
  const dock = document.getElementById("ownerFloatDock");
  const closeBtn = document.getElementById("ownerFloatClose");
  const fasttrack = document.getElementById("owner-fasttrack");
  if (!dock) return;

  let dismissed = false;
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      dismissed = true;
      dock.classList.remove("show");
      dock.setAttribute("aria-hidden", "true");
    });
  }

  const syncDock = () => {
    if (dismissed || window.innerWidth <= 720) {
      dock.classList.remove("show");
      return;
    }
    const ftRect = fasttrack ? fasttrack.getBoundingClientRect() : null;
    const inFasttrack = ftRect && ftRect.top < window.innerHeight * 0.8 && ftRect.bottom > 120;
    const show = window.scrollY > 520 && !inFasttrack;
    dock.classList.toggle("show", show);
    dock.setAttribute("aria-hidden", String(!show));
  };

  window.addEventListener("scroll", syncDock, { passive: true });
  window.addEventListener("resize", syncDock, { passive: true });
  syncDock();
})();
