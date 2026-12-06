/* Maple & Main Lawn Care - sample site.
   Small, dependency-free enhancements (about 4 KB). The page still works
   without this file: the nav stays visible, content is not hidden, and the
   form keeps its native validation. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Mobile menu (disclosure pattern) ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  function setMenu(open) {
    toggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  /* ---------- Header shadow once the page scrolls ---------- */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Sticky call bar: out of the way while the hero buttons show ----------
     The bar repeats the hero's two buttons, so it hides while those are on
     screen and comes back once they scroll off. Without JavaScript (or
     IntersectionObserver) it simply stays visible. Hidden means
     visibility: hidden too, so its links leave the Tab order. */
  var callBar = document.querySelector(".call-bar");
  var heroCtas = document.querySelector(".hero-ctas");
  if (callBar && heroCtas && "IntersectionObserver" in window) {
    var setBar = function (ctasOnScreen) { callBar.classList.toggle("is-hidden", ctasOnScreen); };
    var box = heroCtas.getBoundingClientRect();
    setBar(box.bottom > 0 && box.top < window.innerHeight); // right away, so the bar does not flash on load
    new IntersectionObserver(function (entries) {
      setBar(entries[entries.length - 1].isIntersecting);
    }).observe(heroCtas);
  }

  /* ---------- Before / after sliders ----------
     A native range input sits over the picture, so mouse, touch and
     keyboard (arrows, Home, End, Page Up/Down) all work, and screen readers
     announce it as a slider. */
  Array.prototype.forEach.call(document.querySelectorAll(".ba-frame"), function (frame) {
    var range = frame.querySelector(".ba-range");
    if (!range) return;
    var update = function () {
      var v = Number(range.value);
      frame.style.setProperty("--pos", v + "%");
      range.setAttribute("aria-valuetext", v + "% before, " + (100 - v) + "% after");
    };
    range.addEventListener("input", update);
    update();
  });

  /* ---------- Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    Array.prototype.forEach.call(revealEls, function (el) { el.classList.add("is-visible"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(revealEls, function (el) { io.observe(el); });
  }

  /* ---------- Quote form ----------
     While the form carries data-demo="true" nothing is sent anywhere: the
     submit is stopped and a friendly message is shown instead.
     For a real client, delete data-demo="true" from the <form> tag and the
     form posts to Netlify Forms as normal (see README). */
  var form = document.getElementById("quote-form");
  var status = document.getElementById("form-status");

  if (form && status && form.dataset.demo === "true") {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameField = form.querySelector("#q-name");
      var firstName = nameField && nameField.value.trim().split(/\s+/)[0];
      var title = status.querySelector("h3");
      if (title) {
        title.textContent = firstName
          ? "Thanks, " + firstName + "! This is a demo form."
          : "Thanks! This is a demo form.";
      }
      status.hidden = false;
      status.focus();
      form.reset();
    });
  }

  /* ---------- Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
