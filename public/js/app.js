import { initThemeAndNav } from "./theme.js";
import { initHeroCanvas } from "./canvas.js";

function initProjectFilters() {
  const buttons = document.querySelectorAll(".filter-btn");
  const cards = document.querySelectorAll(".project-card");
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.filter;
      buttons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");

      cards.forEach((card) => {
        const category = card.dataset.category;
        const match = filter === "all" || category === filter;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });
}

function initScrollActiveNav() {
  const sections = document.querySelectorAll("main section[id]");
  const navLinks = document.querySelectorAll(".nav-links a[href^='#']");
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const targetId = `#${entry.target.id}`;
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === targetId);
        });
      }
    },
    { rootMargin: "-35% 0px -55% 0px" }
  );

  sections.forEach((sec) => observer.observe(sec));
}

function initContactForm() {
  const form = document.getElementById("contact-form");
  const statusEl = document.getElementById("form-status");
  if (!form || !statusEl) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const subject = String(data.get("subject") || "").trim();
    const message = String(data.get("message") || "").trim();

    if (!name || !email || !message) {
      statusEl.textContent = "Please fill in your name, email, and project details.";
      return;
    }

    const recipient = form.dataset.recipient || "aniwingsofficialdeveloper@gmail.com";
    const mailSubject = encodeURIComponent(subject || `Inquiry from ${name}`);
    const mailBody = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);

    statusEl.textContent = `Prepared your inquiry for ${recipient}. Opening your mail client...`;
    window.location.href = `mailto:${recipient}?subject=${mailSubject}&body=${mailBody}`;
    form.reset();
  });
}

initThemeAndNav();
initHeroCanvas(document.getElementById("hero-canvas"));
initProjectFilters();
initScrollActiveNav();
initContactForm();
