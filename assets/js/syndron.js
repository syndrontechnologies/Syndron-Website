/**
 * SYNDRON Technologies - Landing Page Interactions & Form Handling
 */
(function () {
  "use strict";

  /**
   * Form Endpoint Configuration for syndron.in
   * Set `contactEndpoint` and `newsletterEndpoint` to your live form backend
   * (e.g. Formspree, Web3Forms, or your syndron.in API endpoint) before deploying.
   * When left empty, forms will NOT fake a successful submission; they will
   * inform the visitor/administrator that the endpoint needs configuration.
   */
  const API_BASE =
    window.location.port === "5500"
      ? `${window.location.protocol}//${window.location.hostname}:3000`
      : "";

  const SYNDRON_CONFIG = {
    contactEndpoint: `${API_BASE}/api/contact`,
    newsletterEndpoint: `${API_BASE}/api/notify`
  };

  // 0. Initialize AOS scroll animations
  if (typeof window.AOS !== "undefined") {
    window.AOS.init({
      duration: 550,
      easing: "ease-out-quart",
      once: true,
      offset: 40
    });
  }

  // 1. Sticky header scroll shadow & active nav link highlight
  const header = document.querySelector(".syndron-header");
  const navLinks = document.querySelectorAll(".syndron-nav .nav-link[href^='#']");
  const sections = Array.from(navLinks)
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function onScroll() {
    if (header) {
      if (window.scrollY > 16) {
        header.classList.add("is-scrolled");
      } else {
        header.classList.remove("is-scrolled");
      }
    }

    const scrollPos = window.scrollY + 120;
    let currentId = "coming-soon";
    for (const sec of sections) {
      if (sec.offsetTop <= scrollPos) {
        currentId = sec.id;
      }
    }
    navLinks.forEach((link) => {
      const targetId = link.getAttribute("href").slice(1);
      link.classList.toggle("active", targetId === currentId);
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Close mobile navbar when clicking an anchor link
  const navbarCollapse = document.getElementById("navbarCollapse");
  if (navbarCollapse) {
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        if (navbarCollapse.classList.contains("show") && window.bootstrap) {
          const bsCollapse = window.bootstrap.Collapse.getOrCreateInstance(navbarCollapse);
          bsCollapse.hide();
        }
      });
    });
  }

  // 2. "Explore Service" pre-selects service in Contact Form
  const serviceSelect = document.getElementById("contactService");
  document.querySelectorAll("[data-select-service]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const serviceName = btn.getAttribute("data-select-service");
      if (serviceSelect && serviceName) {
        serviceSelect.value = serviceName;
      }
    });
  });

  // Validation helpers
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const phoneRegex = /^[+]?[\d\s\-().]{10,20}$/;

  function isValidName(val) {
    const trimmed = val.trim();
    return trimmed.length >= 2 && /[a-zA-Z]/.test(trimmed);
  }

  function isValidPhone(val) {
    const trimmed = val.trim();
    const digits = trimmed.replace(/\D/g, "");
    return phoneRegex.test(trimmed) && digits.length >= 10 && digits.length <= 15;
  }

  function showFormAlert(container, type, message) {
    if (!container) return;
    container.className = `alert alert-${type} mt-3 mb-0`;
    container.setAttribute("role", "alert");
    container.textContent = message;
    container.classList.remove("d-none");
  }

  // 3. Contact Form Validation & Submission
  const contactForm = document.getElementById("syndronContactForm");
  if (contactForm) {
    const formLoadedAt = Date.now();
    const statusBox = document.getElementById("contactFormStatus");
    const submitBtn = document.getElementById("contactSubmitBtn");

    const fullName = document.getElementById("contactName");
    const email = document.getElementById("contactEmail");
    const phone = document.getElementById("contactPhone");
    const company = document.getElementById("contactCompany");
    const service = document.getElementById("contactService");
    const message = document.getElementById("contactMessage");

    const validators = [
      { el: fullName, fn: (v) => isValidName(v) },
      { el: email, fn: (v) => emailRegex.test(v.trim()) },
      { el: phone, fn: (v) => isValidPhone(v) },
      { el: service, fn: (v) => v.trim() !== "" },
      { el: message, fn: (v) => v.trim().length >= 10 }
    ];

    function validateField(el, fn) {
      if (!el) return true;
      const ok = fn(el.value);
      el.classList.toggle("is-invalid", !ok);
      el.classList.toggle("is-valid", ok);
      return ok;
    }

    // Real-time validation on blur & input/change
    validators.forEach(({ el, fn }) => {
      if (!el) return;
      const evt = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener("blur", () => validateField(el, fn));
      el.addEventListener(evt, () => {
        if (el.classList.contains("is-invalid") || el.classList.contains("is-valid")) {
          validateField(el, fn);
        }
      });
    });

    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (statusBox) statusBox.classList.add("d-none");

      // Spam protection: honeypot & minimum human fill time (2 seconds)
      const honeypot = contactForm.querySelector('input[name="website_url"]');
      if (honeypot && honeypot.value.trim() !== "") {
        showFormAlert(statusBox, "danger", "Submission blocked by spam protection.");
        return;
      }
      if (Date.now() - formLoadedAt < 2000) {
        showFormAlert(statusBox, "warning", "Please take a moment to review your inquiry before submitting.");
        return;
      }

      let isValid = true;
      let firstInvalid = null;
      validators.forEach(({ el, fn }) => {
        const ok = validateField(el, fn);
        if (!ok) {
          isValid = false;
          if (!firstInvalid) firstInvalid = el;
        }
      });

      if (!isValid) {
        showFormAlert(statusBox, "danger", "Please fix the highlighted fields before submitting.");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      if (!SYNDRON_CONFIG.contactEndpoint) {
        showFormAlert(
          statusBox,
          "warning",
          "Form submission endpoint is not configured yet. Please configure SYNDRON_CONFIG.contactEndpoint in assets/js/syndron.js to receive inquiries."
        );
        return;
      }

      const payload = {
        fullName: fullName.value.trim(),
        email: email.value.trim(),
        phone: phone.value.trim(),
        company: company ? company.value.trim() : "",
        service: service.value.trim(),
        message: message.value.trim(),
        source: "https://syndron.in/"
      };

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Sending...';
      }

      try {
        const res = await fetch(SYNDRON_CONFIG.contactEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Request failed with status ${res.status}`);
        }

        contactForm.reset();
        validators.forEach(({ el }) => el && el.classList.remove("is-valid", "is-invalid"));
        window.location.href = "thank-you.html?type=inquiry";
      } catch (err) {
        showFormAlert(statusBox, "danger", err.message || "Unable to send your inquiry right now. Please try again shortly.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = submitBtn.dataset.originalText || "Send Your Inquiry";
        }
      }
    });
  }

  // 4. Coming Soon Email Notification Form
  const notifyForm = document.getElementById("syndronNotifyForm");
  if (notifyForm) {
    const notifyStatus = document.getElementById("notifyFormStatus");
    const notifyEmail = document.getElementById("notifyEmail");
    const notifyBtn = document.getElementById("notifySubmitBtn");

    if (notifyEmail) {
      notifyEmail.addEventListener("input", () => {
        if (notifyEmail.classList.contains("is-invalid")) {
          notifyEmail.classList.toggle("is-invalid", !emailRegex.test(notifyEmail.value.trim()));
        }
      });
    }

    notifyForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (notifyStatus) notifyStatus.classList.add("d-none");

      const hp = notifyForm.querySelector('input[name="company_website"]');
      if (hp && hp.value.trim() !== "") {
        showFormAlert(notifyStatus, "danger", "Submission blocked by spam protection.");
        return;
      }

      const emailVal = notifyEmail ? notifyEmail.value.trim() : "";
      if (!emailRegex.test(emailVal)) {
        if (notifyEmail) {
          notifyEmail.classList.add("is-invalid");
          notifyEmail.focus();
        }
        showFormAlert(notifyStatus, "danger", "Please enter a valid business or personal email address.");
        return;
      }
      if (notifyEmail) notifyEmail.classList.remove("is-invalid");

      if (!SYNDRON_CONFIG.newsletterEndpoint) {
        showFormAlert(
          notifyStatus,
          "warning",
          "Notification signup endpoint is not configured yet. Please set SYNDRON_CONFIG.newsletterEndpoint in assets/js/syndron.js."
        );
        return;
      }

      if (notifyBtn) notifyBtn.disabled = true;

      try {
        const res = await fetch(SYNDRON_CONFIG.newsletterEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({ email: emailVal, source: "https://syndron.in/#coming-soon" })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Request failed with status ${res.status}`);
        }

        notifyForm.reset();
        window.location.href = "thank-you.html?type=subscribe";
      } catch (err) {
        showFormAlert(notifyStatus, "danger", err.message || "Could not register your email right now. Please try again later.");
      } finally {
        if (notifyBtn) notifyBtn.disabled = false;
      }
    });
  }
})();
