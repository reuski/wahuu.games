import { css, html, LitElement, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { Game } from "../server/types";

const OTHER_HYPE_THRESHOLD = 0.2;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dateFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

@customElement("card-main")
export class Card extends LitElement {
  @property({ attribute: false }) game!: Game;
  @property({ attribute: false }) days!: number;

  static styles = css`
    :host, a {
      display: block;
      height: 100%;
    }

    a {
      color: var(--color-muted);
      text-decoration: none;
      font-size: var(--text-sm);
      line-height: 1.35;
      border-radius: var(--radius-md);
    }

    .pick {
      display: grid;
      grid-template-rows: auto 1fr auto;
    }

    .art {
      position: relative;
      aspect-ratio: 3 / 4;
      overflow: hidden;
      container-type: inline-size;
      background: var(--color-border);
      border-radius: var(--radius-md);
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .preview {
      position: absolute;
      inset: 0;
      display: grid;
      grid-template-rows: minmax(0, 1fr) auto;
      background: color-mix(in srgb, var(--color-background) 65%, var(--color-border));
      color: var(--color-text);
      opacity: 0;
    }

    .preview img:not(:only-child) {
      mask-image: linear-gradient(var(--color-background) 55%, transparent);
    }

    .preview p {
      position: relative;
      margin: calc(-1 * var(--spacing-4)) var(--spacing-4) var(--spacing-4);
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 5;
      overflow: hidden;
      overflow-wrap: anywhere;
      text-wrap: pretty;
    }

    @container (width < 12rem) {
      .preview p {
        -webkit-line-clamp: 3;
      }
    }

    @container (width >= 16rem) {
      .preview p {
        -webkit-line-clamp: 7;
        font-size: var(--text-base);
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      .preview {
        transition: opacity 120ms ease-out;
      }
    }

    @media (hover: none) {
      a:not(:focus-visible) .preview {
        display: none;
      }
    }

    a:is(:hover, :focus-visible) .preview {
      opacity: 1;
    }

    h2 {
      margin: var(--spacing-2) 0 var(--spacing-1);
      font-size: inherit;
      font-weight: 500;
      overflow-wrap: anywhere;
    }

    .pick h2 {
      color: var(--color-text);
      font-size: var(--text-base);
      font-weight: 600;
      letter-spacing: -0.015em;
    }

    .meta, b {
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
    }

    .meta {
      justify-content: space-between;
      flex-wrap: wrap;
    }

    time::first-letter {
      text-transform: uppercase;
    }

    .released {
      color: var(--color-released);
    }

    b {
      color: var(--color-primary);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    svg {
      height: 1em;
      fill: currentColor;
    }

    a[href]:hover h2, a:focus-visible h2 {
      color: var(--color-primary);
    }

    a:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: var(--spacing-1);
    }
  `;

  render() {
    const { name, link, isHyped, coverUrl, screenshotUrl, releaseDate, platforms, summary } = this.game;
    const preview = isHyped && (screenshotUrl || summary) ? this.preview() : null;
    const date = new Date(releaseDate * 1000);
    const details = `${dateFormat.format(date)} on ${platforms.map((p) => p.name).join(", ")}`;
    return html`
      <a class=${isHyped ? "pick" : ""} href=${link ?? nothing} target="_blank" rel="noopener noreferrer"
        aria-describedby=${isHyped && summary ? "summary" : nothing} tabindex=${preview && !link ? 0 : nothing}>
        <div class="art">
          <img src=${coverUrl ?? screenshotUrl} alt="" title=${isHyped ? nothing : summary || nothing} loading="lazy" />
          ${preview}
        </div>
        <h2>${name}</h2>
        <div class="meta">
          <time class=${this.days < 0 ? "released" : ""} datetime=${date.toISOString().slice(0, 10)} title=${details}>
            ${relative.format(this.days, "day")}
          </time>
          ${this.hype()}
        </div>
      </a>`;
  }

  private preview() {
    const { coverUrl, screenshotUrl, summary } = this.game;
    return html`
      <div class="preview">
        <img src=${screenshotUrl ?? coverUrl} alt="" loading="lazy" fetchpriority="low" />
        ${summary ? html`<p aria-hidden="true" id="summary">${summary}</p>` : null}
      </div>`;
  }

  private hype() {
    const { popScore, isHyped } = this.game;
    if (popScore == null || (!isHyped && popScore < OTHER_HYPE_THRESHOLD)) return null;
    return html`
      <b>
        <svg viewBox="0 0 16 16" aria-label="Hype" role="img">
          <path d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0Z" />
        </svg>
        ${Math.round(popScore * 100) || "<1"}
      </b>`;
  }
}
