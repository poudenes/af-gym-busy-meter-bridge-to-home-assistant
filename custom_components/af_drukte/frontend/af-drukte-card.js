/*
 * Anytime Fitness Drukte card
 * Hoort bij de integratie af_drukte; wordt door de integratie automatisch geladen.
 *
 *   type: custom:af-drukte-card
 *   entity: sensor.af_drukte
 */

const CARD_VERSION = "1.1.1";

const DEFAULTS = {
  color_busy_left: "#ffffff",
  color_busy_right: "#7b1fa2",
  color_busy_max: 25,
  color_busy_transition: 0.4,
  hours: 0, // 0 = alle resterende uren van vandaag
  show_best: true,
  show_compare: true,
};

const VERDICT_COLORS = {
  "go-now": "#43a047",
  "good-time": "#7cb342",
  normal: "#1e88e5",
  wait: "#fb8c00",
  skip: "#e53935",
  "no-live-data": "#9e9e9e",
  "no-baseline": "#9e9e9e",
};

const VERDICT_ICONS = {
  "go-now": "mdi:run-fast",
  "good-time": "mdi:thumb-up-outline",
  normal: "mdi:scale-balance",
  wait: "mdi:timer-sand",
  skip: "mdi:account-group",
  "no-live-data": "mdi:help-circle-outline",
  "no-baseline": "mdi:help-circle-outline",
};

const STRINGS = {
  nl: {
    people_now: "nu in de club",
    person: "persoon",
    people: "mensen",
    quieter: "rustiger dan normaal",
    busier: "drukker dan normaal",
    as_usual: "precies normaal",
    usual: "normaal",
    best: "Rustigste moment",
    expected: "Verwacht vandaag",
    now: "nu",
    updated: "Bijgewerkt",
    unavailable: "Nog geen drukte-informatie beschikbaar.",
    no_entity: "Entiteit niet gevonden",
    verdicts: {
      "go-now": ["Nu gaan!", "Veel rustiger dan normaal."],
      "good-time": ["Goed moment", "Rustiger dan normaal."],
      normal: ["Normaal", "Ongeveer zoals gebruikelijk voor dit uur."],
      wait: ["Even wachten", "Drukker dan normaal, misschien een uurtje later."],
      skip: ["Liever niet", "Uitzonderlijk druk."],
      "no-live-data": ["Geen live data", "Deze club geeft nu geen live drukte door."],
      "no-baseline": ["Onbekend", "Geen gebruikelijk aantal voor dit uur."],
    },
    editor: {
      entity: "Drukte-sensor",
      title: "Titel (leeg = clubnaam)",
      color_busy_left: "Kleur links (rustig)",
      color_busy_right: "Kleur rechts (druk)",
      color_busy_max: "Aantal mensen voor volledig 'druk'",
      color_busy_transition: "Zachtheid van de overgang",
      hours: "Aantal uren (0 = alle)",
      show_best: "Rustigste moment tonen",
      show_compare: "Vergelijking met normaal tonen",
    },
  },
  en: {
    people_now: "in the club now",
    person: "person",
    people: "people",
    quieter: "quieter than usual",
    busier: "busier than usual",
    as_usual: "exactly as usual",
    usual: "usual",
    best: "Quietest time",
    expected: "Expected today",
    now: "now",
    updated: "Updated",
    unavailable: "No occupancy information available yet.",
    no_entity: "Entity not found",
    verdicts: {
      "go-now": ["Go now!", "Much quieter than usual."],
      "good-time": ["Good time", "Quieter than usual."],
      normal: ["Normal", "About usual for this hour."],
      wait: ["Wait a bit", "Busier than usual, maybe go an hour later."],
      skip: ["Skip it", "Unusually packed."],
      "no-live-data": ["No live data", "This club reports no live occupancy right now."],
      "no-baseline": ["Unknown", "No typical count for this hour."],
    },
    editor: {
      entity: "Occupancy sensor",
      title: "Title (empty = club name)",
      color_busy_left: "Colour left (quiet)",
      color_busy_right: "Colour right (busy)",
      color_busy_max: "People for fully 'busy'",
      color_busy_transition: "Softness of the transition",
      hours: "Number of hours (0 = all)",
      show_best: "Show quietest time",
      show_compare: "Show comparison with usual",
    },
  },
};

const strings = (hass) =>
  (hass?.locale?.language || hass?.language || "nl").startsWith("nl") ? STRINGS.nl : STRINGS.en;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Kleur uit config: "#rrggbb", "rgb(...)", een CSS-naam of [r, g, b] (kleurkiezer). */
const cssColor = (value, fallback) => {
  if (Array.isArray(value) && value.length === 3) return `rgb(${value.map((v) => Number(v) || 0).join(", ")})`;
  if (typeof value === "string" && value.trim()) return value.trim();
  return fallback;
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Verloop van links naar rechts binnen één balk. Hoe meer mensen (t.o.v.
 * color_busy_max), hoe eerder de rechterkleur begint. Stops mogen buiten
 * 0-100% vallen; CSS rekent dan zelf de tussenkleur aan de rand uit.
 */
const barGradient = (count, cfg) => {
  const left = cssColor(cfg.color_busy_left, DEFAULTS.color_busy_left);
  const right = cssColor(cfg.color_busy_right, DEFAULTS.color_busy_right);
  const max = Math.max(Number(cfg.color_busy_max) || DEFAULTS.color_busy_max, 1);
  const soft = clamp(Number(cfg.color_busy_transition ?? DEFAULTS.color_busy_transition), 0, 1);
  const fill = clamp(count / max, 0, 1);
  const center = 1 - fill;
  const from = ((center - soft / 2) * 100).toFixed(1);
  const to = ((center + soft / 2) * 100).toFixed(1);
  return `linear-gradient(to right, ${left} ${from}%, ${right} ${to}%)`;
};

class AfDrukteCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._stateObj = undefined;
  }

  static getStubConfig(hass) {
    const entity =
      Object.keys(hass?.states || {}).find(
        (id) => id.startsWith("sensor.") && Array.isArray(hass.states[id].attributes?.rest_of_day)
      ) || "sensor.af_drukte";
    return { entity };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: { filter: { domain: "sensor", integration: "af_drukte" } } } },
        { name: "title", selector: { text: {} } },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "color_busy_left", selector: { color_rgb: {} } },
            { name: "color_busy_right", selector: { color_rgb: {} } },
          ],
        },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "color_busy_max", selector: { number: { min: 1, max: 250, mode: "box" } } },
            { name: "hours", selector: { number: { min: 0, max: 24, mode: "box" } } },
          ],
        },
        { name: "color_busy_transition", selector: { number: { min: 0, max: 1, step: 0.05, mode: "slider" } } },
        {
          type: "grid",
          name: "",
          schema: [
            { name: "show_best", selector: { boolean: {} } },
            { name: "show_compare", selector: { boolean: {} } },
          ],
        },
      ],
      computeLabel: (schema) => STRINGS.nl.editor[schema.name] ?? schema.name,
    };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("Stel 'entity' in, bv. sensor.af_drukte");
    this._config = { ...DEFAULTS, ...config };
    this._stateObj = undefined;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const stateObj = hass.states[this._config.entity];
    if (stateObj !== this._stateObj || !this.shadowRoot.firstChild) {
      this._stateObj = stateObj;
      this._render();
    }
  }

  getCardSize() {
    const hours = this._stateObj?.attributes?.rest_of_day?.length || 6;
    return 3 + Math.ceil((this._config.hours || hours) / 2);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _render() {
    if (!this._hass) return;
    const t = strings(this._hass);
    const cfg = this._config;
    const s = this._stateObj;

    if (!s) {
      this._shell(`<div class="empty"><ha-icon icon="mdi:alert-circle-outline"></ha-icon>${t.no_entity}: ${escapeHtml(cfg.entity)}</div>`);
      return;
    }
    if (["unknown", "unavailable"].includes(s.state)) {
      this._shell(`<div class="empty"><ha-icon icon="mdi:cloud-off-outline"></ha-icon>${t.unavailable}</div>`);
      return;
    }

    const a = s.attributes;
    const now = Number(s.state) || 0;
    const typical = a.typical_count;
    const verdict = a.verdict || "no-baseline";
    const vColor = VERDICT_COLORS[verdict] || VERDICT_COLORS.normal;
    const [vLabel, vMessage] = t.verdicts[verdict] || [verdict, a.verdict_message || ""];
    const title = cfg.title || `Anytime Fitness ${a.club || ""}`.trim();
    const updated = (a.updated || "").slice(11, 16);

    let hours = Array.isArray(a.rest_of_day) ? a.rest_of_day : [];
    if (Number(cfg.hours) > 0) hours = hours.slice(0, Number(cfg.hours));
    const top = Math.max(1, now, ...hours.map((h) => Number(h.typicalCount) || 0));
    const later = hours.slice(1);
    const best = later.length
      ? later.reduce((min, h) => (h.typicalCount < min.typicalCount ? h : min), later[0])
      : null;

    // Vergelijking met normaal
    let compare = "";
    if (cfg.show_compare && typeof a.ratio === "number" && typical) {
      const pct = Math.round((a.ratio - 1) * 100);
      const text = pct === 0 ? t.as_usual : `${Math.abs(pct)}% ${pct < 0 ? t.quieter : t.busier}`;
      const scale = Math.max(now, typical) * 1.15 || 1;
      compare = `
        <div class="compare">
          <div class="compare-track">
            <div class="compare-fill" style="width:${(now / scale) * 100}%;background:${vColor}"></div>
            <div class="compare-usual" style="left:${(typical / scale) * 100}%">
              <span>${t.usual} ${typical}</span>
            </div>
          </div>
          <div class="compare-text">${text}</div>
        </div>`;
    }

    const rows = hours
      .map((h, i) => {
        const count = Number(h.typicalCount) || 0;
        const isNow = i === 0;
        const isBest = cfg.show_best && best && h.hour === best.hour;
        const width = count > 0 ? Math.max((count / top) * 100, 3) : 0;
        const marker = isNow
          ? `<div class="marker" style="left:clamp(0px, calc(${Math.min((now / top) * 100, 100)}% - 6px), calc(100% - 12px));--v:${vColor}" title="${t.now}: ${now}"></div>`
          : "";
        return `
          <div class="row${isNow ? " current" : ""}${isBest ? " best" : ""}">
            <span class="hour">${isNow ? t.now : escapeHtml(h.hour)}</span>
            <div class="track">
              <div class="bar" style="width:${width}%;background:${barGradient(count, cfg)}"></div>
              ${marker}
            </div>
            <span class="count">${count}${isBest ? '<ha-icon icon="mdi:star"></ha-icon>' : ""}</span>
          </div>`;
      })
      .join("");

    this._shell(`
      <div class="header">
        <div class="title"><ha-icon icon="mdi:weight-lifter"></ha-icon><span>${escapeHtml(title)}</span></div>
        ${updated ? `<div class="updated" title="${t.updated}">${updated}</div>` : ""}
      </div>

      <div class="top">
        <div class="hero" style="--v:${vColor}">
          <span class="big">${now}</span>
          <span class="chip"><ha-icon icon="${VERDICT_ICONS[verdict] || "mdi:information-outline"}"></ha-icon>${vLabel}</span>
          <span class="small sub">${now === 1 ? t.person : t.people} ${t.people_now}</span>
          <span class="small message">${escapeHtml(vMessage)}</span>
        </div>
        ${
          cfg.show_best && best
            ? `<div class="best-box">
                <span class="small label"><ha-icon icon="mdi:star"></ha-icon>${t.best}</span>
                <span class="best-hour">${escapeHtml(best.hour)}</span>
                <span class="small">±${best.typicalCount} ${best.typicalCount === 1 ? t.person : t.people}</span>
              </div>`
            : ""
        }
      </div>

      ${compare}

      ${hours.length ? `<div class="section">${t.expected}</div><div class="hours">${rows}</div>` : ""}
    `);
  }

  _shell(content) {
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>${content}</ha-card>`;
  }
}

const STYLE = `
  :host { display: block; }
  ha-card {
    padding: 16px;
    overflow: hidden;
    --af-muted: var(--secondary-text-color, #727272);
    --af-track: color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent);
  }
  ha-icon { --mdc-icon-size: 18px; display: inline-flex; }

  .header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 14px; }
  .title { display: flex; align-items: center; gap: 8px; font-size: 1.05rem; font-weight: 600; color: var(--primary-text-color); min-width: 0; }
  .title span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .title ha-icon { color: var(--primary-color); --mdc-icon-size: 22px; }
  .updated { font-size: 0.8rem; color: var(--af-muted); font-variant-numeric: tabular-nums; flex-shrink: 0; }

  /* Bovenste rij: advies-vlak (kleurt mee met advies) + rustigste moment (altijd groen) */
  .top { display: flex; flex-wrap: wrap; gap: 10px; }
  .hero, .best-box { border-radius: 12px; padding: 10px 14px; }
  .hero {
    flex: 1 1 220px; min-width: 0;
    display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 14px; row-gap: 4px;
    background: color-mix(in srgb, var(--v) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--v) 25%, transparent);
  }
  .big, .chip, .best-hour { font-size: 1.35rem; line-height: 1.2; font-weight: 700; font-variant-numeric: tabular-nums; }
  .small { font-size: 0.82rem; line-height: 1.3; }
  .big { color: var(--v); justify-self: center; }
  .chip {
    justify-self: start; display: inline-flex; align-items: center; gap: 6px;
    padding: 2px 12px 2px 8px; border-radius: 999px; background: var(--v); color: #fff; white-space: nowrap;
  }
  .chip ha-icon { --mdc-icon-size: 20px; }
  .sub { color: var(--af-muted); text-align: center; max-width: 7.5em; justify-self: center; }
  .message { color: var(--primary-text-color); }

  .best-box {
    --g: #43a047;
    flex: 0 0 auto; display: flex; flex-direction: column; justify-content: center; gap: 2px;
    background: color-mix(in srgb, var(--g) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--g) 25%, transparent);
    color: var(--primary-text-color);
  }
  .best-box .label { white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; color: var(--af-muted); }
  .best-box ha-icon { --mdc-icon-size: 16px; color: #f9a825; }
  .best-hour { color: var(--g); }

  /* Vergelijking: label "normaal X" boven het streepje, met ruimte tot de vlakken erboven */
  .compare { margin: 30px 0 2px; }
  .compare-track { position: relative; height: 8px; border-radius: 4px; background: var(--af-track); }
  .compare-fill { height: 100%; border-radius: 4px; transition: width 0.6s ease; }
  .compare-usual { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--primary-text-color); opacity: 0.55; border-radius: 1px; }
  .compare-usual span {
    position: absolute; bottom: calc(100% + 3px); left: 50%; transform: translateX(-50%);
    font-size: 0.72rem; line-height: 1; white-space: nowrap; color: var(--primary-text-color);
  }
  .compare-text { margin-top: 8px; font-size: 0.82rem; color: var(--af-muted); }

  .section { margin: 16px 0 8px; font-size: 0.75rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--af-muted); }
  .hours { display: flex; flex-direction: column; gap: 5px; }
  .row { display: grid; grid-template-columns: 44px 1fr 40px; align-items: center; gap: 10px; font-variant-numeric: tabular-nums; }
  .hour { font-size: 0.8rem; color: var(--af-muted); }
  .row.current .hour { color: var(--primary-text-color); font-weight: 700; }
  .track { position: relative; height: 12px; border-radius: 6px; background: var(--af-track); }
  .bar { height: 100%; border-radius: 6px; transition: width 0.6s ease; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-text-color, #000) 8%, transparent); }
  /* Stip voor "nu": even hoog als de balk en altijd binnen de balk */
  .marker {
    position: absolute; top: 0; width: 12px; height: 12px; box-sizing: border-box;
    border-radius: 50%; background: var(--v); border: 2px solid var(--card-background-color, #fff);
  }
  .count { display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; font-size: 0.82rem; color: var(--primary-text-color); }
  .count ha-icon { --mdc-icon-size: 14px; color: #f9a825; }
  .row.best .hour { color: var(--primary-text-color); }

  .empty { display: flex; align-items: center; gap: 8px; color: var(--af-muted); }
`;

if (!customElements.get("af-drukte-card")) {
  customElements.define("af-drukte-card", AfDrukteCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "af-drukte-card",
    name: "Anytime Fitness Drukte",
    description: "Live drukte, advies en verwachting per uur van je Anytime Fitness-club.",
    preview: true,
    documentationURL: "https://github.com/poudenes/af-gym-busy-meter-bridge-to-home-assistant",
  });
  console.info(`%c AF-DRUKTE-CARD %c ${CARD_VERSION} `, "color:#fff;background:#7b1fa2;font-weight:700", "color:#7b1fa2");
}
