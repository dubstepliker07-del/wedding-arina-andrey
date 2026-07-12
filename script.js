(() => {
  "use strict";

  const config = window.WEDDING_CONFIG || {};
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  // Config-driven values.
  $$("[data-rsvp-deadline]").forEach((node) => {
    node.textContent = config.rsvpDeadline || "15 июля 2026 года";
  });

  const map = $("#yandex-map");
  if (map && config.yandexMapEmbed) map.src = config.yandexMapEmbed;

  // Mobile navigation.
  const menuToggle = $(".menu-toggle");
  const nav = $("#main-nav");
  if (menuToggle && nav) {
    menuToggle.addEventListener("click", () => {
      const opened = nav.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(opened));
    });
    $$("a", nav).forEach((link) => link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    }));
  }

  // Reveal animation.
  const revealNodes = $$("[data-reveal]");
  revealNodes.forEach((node) => {
    const delay = node.dataset.revealDelay;
    if (delay) node.style.setProperty("--reveal-delay", `${delay}ms`);
  });

  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -45px" });
    revealNodes.forEach((node) => observer.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add("is-visible"));
  }

  // Countdown.
  const countdown = $("#countdown");
  const targetDate = new Date(config.dateISO || "2026-08-06T15:00:00+03:00");

  const updateCountdown = () => {
    if (!countdown || Number.isNaN(targetDate.getTime())) return;
    const delta = targetDate.getTime() - Date.now();

    if (delta <= 0) {
      countdown.innerHTML = '<div class="countdown-finished"><strong>Сегодня празднуем любовь!</strong></div>';
      countdown.style.gridTemplateColumns = "1fr";
      return;
    }

    const days = Math.floor(delta / 86400000);
    const hours = Math.floor((delta % 86400000) / 3600000);
    const minutes = Math.floor((delta % 3600000) / 60000);
    const seconds = Math.floor((delta % 60000) / 1000);
    const values = { days, hours, minutes, seconds };

    Object.entries(values).forEach(([key, value]) => {
      const node = $(`[data-count="${key}"]`);
      if (node) node.textContent = String(value).padStart(2, "0");
    });
  };

  updateCountdown();
  setInterval(updateCountdown, 1000);

  // Music control.
  const audio = $("#wedding-audio");
  const musicButton = $(".music-toggle");
  if (audio && config.musicFile) audio.src = config.musicFile;

  if (audio && musicButton) {
    const label = $(".music-toggle__label", musicButton);
    musicButton.addEventListener("click", async () => {
      try {
        if (audio.paused) {
          await audio.play();
          musicButton.setAttribute("aria-pressed", "true");
          label.textContent = "Поставить на паузу";
        } else {
          audio.pause();
          musicButton.setAttribute("aria-pressed", "false");
          label.textContent = "Включить музыку";
        }
      } catch (error) {
        label.textContent = "Не удалось включить";
        console.error("Audio playback error:", error);
      }
    });
  }

  // RSVP form.
  const form = $("#rsvp-form");
  const formStatus = $("#form-status");
  const demoNote = $("#form-demo-note");
  const formStartedAt = $("#form-started-at");
  const storageKey = "arina-andrey-rsvp-submitted-v1";

  if (formStartedAt) formStartedAt.value = String(Date.now());

  const isEndpointConfigured = () => {
    const endpoint = String(config.rsvpEndpoint || "");
    return endpoint.startsWith("https://") && !endpoint.includes("PASTE_");
  };

  if (demoNote && !isEndpointConfigured()) demoNote.hidden = false;

  const setFieldError = (field, message) => {
    if (!field) return;
    field.classList.toggle("input-error", Boolean(message));
    const error = $(`#${field.id}-error`);
    if (error) error.textContent = message || "";
  };

  const validateForm = () => {
    let valid = true;
    const fullName = $("#full-name");
    const contact = $("#contact");
    const attendance = $('input[name="attendance"]:checked', form);
    const consent = $('input[name="consent"]', form);

    setFieldError(fullName, "");
    setFieldError(contact, "");
    $("#attendance-error").textContent = "";
    $("#consent-error").textContent = "";

    if (!fullName.value.trim() || fullName.value.trim().length < 2) {
      setFieldError(fullName, "Пожалуйста, укажите имя и фамилию.");
      valid = false;
    }

    if (!attendance) {
      $("#attendance-error").textContent = "Выберите один вариант.";
      valid = false;
    }

    if (!contact.value.trim() || contact.value.trim().length < 4) {
      setFieldError(contact, "Оставьте телефон или Telegram для связи.");
      valid = false;
    }

    if (!consent.checked) {
      $("#consent-error").textContent = "Нужно подтвердить согласие на передачу ответа.";
      valid = false;
    }

    return valid;
  };

  const serializeForm = () => {
    const formData = new FormData(form);
    const drinks = formData.getAll("drinks");
    return {
      submittedAt: new Date().toISOString(),
      wedding: config.couple || "Арина и Андрей",
      fullName: String(formData.get("fullName") || "").trim(),
      attendance: String(formData.get("attendance") || ""),
      ceremony: String(formData.get("ceremony") || ""),
      allergies: String(formData.get("allergies") || "").trim(),
      drinks: drinks.join(", "),
      song: String(formData.get("song") || "").trim(),
      wish: String(formData.get("wish") || "").trim(),
      contact: String(formData.get("contact") || "").trim(),
      consent: formData.get("consent") === "on",
      userAgent: navigator.userAgent
    };
  };

  const setSubmitting = (submitting) => {
    if (!form) return;
    form.classList.toggle("is-submitting", submitting);
    const submit = $('button[type="submit"]', form);
    if (submit) submit.disabled = submitting;
  };

  const showStatus = (message, type) => {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.className = `form-status ${type ? `is-${type}` : ""}`.trim();
  };

  const saveDemoResponse = (payload) => {
    localStorage.setItem("arina-andrey-rsvp-demo-payload", JSON.stringify(payload));
  };

  if (form) {
    form.addEventListener("input", (event) => {
      const target = event.target;
      if (target?.id) setFieldError(target, "");
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      showStatus("", "");

      if ($('input[name="website"]', form).value) return; // Honeypot.
      const elapsed = Date.now() - Number(formStartedAt.value || Date.now());
      if (elapsed < 2500) {
        showStatus("Пожалуйста, проверьте форму и попробуйте ещё раз.", "error");
        return;
      }

      if (!validateForm()) {
        showStatus("Проверьте отмеченные поля.", "error");
        form.querySelector(".input-error, input:invalid")?.focus();
        return;
      }

      const alreadySubmitted = localStorage.getItem(storageKey);
      if (alreadySubmitted) {
        showStatus("Ответ с этого устройства уже был отправлен. Для изменения свяжитесь с организаторами.", "error");
        return;
      }

      const payload = serializeForm();
      const isDeclined = payload.attendance.includes("не смогу");
      setSubmitting(true);

      try {
        if (isEndpointConfigured()) {
          // text/plain avoids a CORS preflight with Google Apps Script.
          await fetch(config.rsvpEndpoint, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload),
            keepalive: true
          });
        } else {
          saveDemoResponse(payload);
        }

        localStorage.setItem(storageKey, payload.submittedAt);
        form.reset();

        showStatus(
          isDeclined
            ? "Спасибо, что сообщили. Нам будет вас не хватать, но мы обязательно поднимем бокал и за вас."
            : "Спасибо! Ваш ответ получен. До встречи в Жан-Жак!",
          "success"
        );
      } catch (error) {
        console.error(error);
        showStatus("Не удалось отправить ответ. Проверьте интернет или напишите организаторам.", "error");
      } finally {
        setSubmitting(false);
      }
    });
  }

  // ICS generator.
  const pad = (n) => String(n).padStart(2, "0");
  const toICSLocal = (date) =>
    `${date.getFullYear()}${pad(date.getMonth()+1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;

  const escapeICS = (value) =>
    String(value).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

  const downloadCalendar = () => {
    const start = new Date(config.dateISO || "2026-08-06T15:00:00+03:00");
    start.setHours(14, 0, 0, 0);
    const end = new Date(start);
    end.setHours(21, 0, 0, 0);

    const content = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//ArinaAndAndrey//Wedding Invitation//RU",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:arina-andrey-wedding-${start.getTime()}@invitation`,
      `DTSTAMP:${toICSLocal(new Date())}`,
      `DTSTART;TZID=Europe/Moscow:${toICSLocal(start)}`,
      `DTEND;TZID=Europe/Moscow:${toICSLocal(end)}`,
      `SUMMARY:${escapeICS(`Свадьба ${config.couple || "Арины и Андрея"}`)}`,
      `LOCATION:${escapeICS(config.venueAddress || "Москва, Никитский бульвар, 12")}`,
      `DESCRIPTION:${escapeICS("Сбор гостей в 14:00. Начало свадьбы в 15:00. Церемония по желанию: 11:15, Таганский ЗАГС — храм Святой Матроны.")}`,
      "BEGIN:VALARM",
      "TRIGGER:-P7D",
      "ACTION:DISPLAY",
      "DESCRIPTION:До свадьбы Арины и Андрея осталась неделя",
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Свадьба Арины и Андрея уже завтра",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "svadba-ariny-i-andreya.ics";
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyText = async (text, successMessage) => {
    try {
      await navigator.clipboard.writeText(text);
      alert(successMessage);
    } catch {
      window.prompt("Скопируйте текст:", text);
    }
  };

  const shareText = `Свадьба Арины и Андрея — 6 августа. Приглашение: ${location.href}`;

  $$("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;

      if (action === "calendar") downloadCalendar();

      if (action === "address") {
        copyText(
          `${config.venueName || "Ресторан «Жан-Жак»"}, ${config.venueAddress || "Москва, Никитский бульвар, 12"}`,
          "Адрес скопирован."
        );
      }

      if (action === "organizer") {
        const url = String(config.organizerTelegram || "");
        if (!url || url.includes("REPLACE_ME")) {
          alert("Добавьте Telegram организатора в файле config.js.");
        } else {
          window.open(url, "_blank", "noopener");
        }
      }

      if (action === "telegram") {
        window.open(`https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent("Свадьба Арины и Андрея — 6 августа")}`, "_blank", "noopener");
      }

      if (action === "whatsapp") {
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
      }
    });
  });
})();
