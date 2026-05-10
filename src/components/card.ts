import { css, html, LitElement } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { Game } from "../server/types";
import { getGameStatusInfo, getRelativeTime } from "../server/utils";

@customElement("card-main")
export class Card extends LitElement {
  @property({ type: Object })
  game: Game | null = null;

  @state()
  private isHyped = false;

  updated(changedProperties: Map<string, unknown>) {
    if (changedProperties.has("game")) {
      this.isHyped = this.game?.isHyped || false;
      if (this.isHyped) {
        this.setAttribute("data-hype", "true");
      } else {
        this.removeAttribute("data-hype");
      }
    }
  }

  static styles = css`
    @keyframes rotate {
      to {
        --gradient-angle: 360deg;
      }
    }

    @keyframes shine {
      from {
        transform: translate3d(-110%, 0, 0);
      }
      to {
        transform: translate3d(110%, 0, 0);
      }
    }

    :host {
      --card-inset: var(--spacing-3);
      --card-badge-height: 1.625rem;
      --card-ease: cubic-bezier(0.22, 1, 0.36, 1);
      --card-shadow: 0 8px 20px rgba(0, 0, 0, 0.24);
      --card-shadow-hover: 0 12px 24px rgba(0, 0, 0, 0.3);

      display: block;
      position: relative;
      overflow: hidden;
      isolation: isolate;
      box-sizing: border-box;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background-color: var(--color-surface-2);
      box-shadow: var(--card-shadow);
      transition: box-shadow 0.2s var(--card-ease);
    }

    :host::before,
    :host::after {
      content: "";
      position: absolute;
      pointer-events: none;
    }

    :host::before {
      inset: 0;
      z-index: 19;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px var(--color-primary);
      opacity: 0;
      transition: opacity 0.16s var(--card-ease);
    }

    :host::after {
      inset: -35% 0;
      z-index: 20;
      mix-blend-mode: screen;
      background: linear-gradient(
        105deg,
        transparent 34%,
        rgba(255, 255, 255, 0.04) 44%,
        rgba(255, 255, 255, 0.26) 50%,
        rgba(255, 255, 255, 0.04) 56%,
        transparent 66%
      );
      opacity: 0.68;
      transform: translate3d(-110%, 0, 0);
    }

    @media (hover: hover) {
      :host(:hover) {
        z-index: 2;
        box-shadow: var(--card-shadow-hover);
      }

      :host(:hover)::before {
        opacity: 1;
      }

      :host(:hover)::after {
        animation: shine 0.34s var(--card-ease) both;
      }
    }

    :host([data-hype="true"]) {
      border-color: transparent;
      background:
        linear-gradient(var(--color-surface-2), var(--color-surface-2)) padding-box,
        conic-gradient(
            from var(--gradient-angle),
            transparent 0%,
            var(--color-primary) 20%,
            var(--color-accent) 40%,
            var(--color-primary) 60%,
            transparent 80%
          )
          border-box;
      animation: rotate 4s linear infinite;
      box-shadow:
        var(--card-shadow),
        0 0 10px -3px var(--color-primary);
    }

    :host([data-hype="true"]:hover) {
      box-shadow:
        var(--card-shadow-hover),
        0 0 14px -3px var(--color-primary);
    }

    a,
    a:hover {
      display: block;
      height: 100%;
      color: inherit;
      text-decoration: none;
    }

    .image-container {
      position: relative;
      overflow: hidden;
      width: 100%;
      aspect-ratio: 3 / 4;
      background-color: var(--color-surface-3);
    }

    @media (max-width: 768px) {
      .image-container {
        aspect-ratio: 16 / 9;
      }
    }

    .card-image {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      transition:
        opacity 0.18s var(--card-ease),
        transform 0.26s var(--card-ease);
    }

    .card-image.cover {
      z-index: 1;
      opacity: 1;
    }

    .card-image.screenshot {
      z-index: 2;
      opacity: 0;
    }

    @media (hover: hover) {
      :host(:hover) .card-image {
        transform: scale(1.045);
      }

      :host(:hover) .card-image.cover {
        opacity: 0;
      }

      :host(:hover) .card-image.screenshot {
        opacity: 1;
      }
    }

    @media (max-width: 768px) {
      .card-image.cover {
        display: none;
      }

      .card-image.screenshot {
        opacity: 1;
      }
    }

    .summary-overlay {
      position: absolute;
      inset: 0;
      z-index: 5;
      display: flex;
      align-items: flex-end;
      pointer-events: none;
      opacity: 0;
      background: linear-gradient(
        to top,
        rgba(0, 0, 0, 0.94) 0%,
        rgba(0, 0, 0, 0.78) 48%,
        rgba(0, 0, 0, 0.18) 100%
      );
      backface-visibility: hidden;
      transform: translateZ(0);
      transition: opacity 0.18s var(--card-ease);
      will-change: opacity;
    }

    .summary-content {
      box-sizing: border-box;
      width: 100%;
      max-height: 100%;
      padding: var(--card-inset);
    }

    @media (hover: hover) {
      :host(:hover) .summary-overlay {
        opacity: 1;
      }
    }

    @media (max-width: 768px) {
      .summary-overlay {
        opacity: 1;
      }
    }

    .summary-text {
      display: -webkit-box;
      overflow: hidden;
      margin: 0;
      color: var(--color-text-1);
      font-size: var(--text-base);
      font-weight: 400;
      line-height: 1.42;
      letter-spacing: 0.005em;
      overflow-wrap: break-word;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 1);
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 7;
    }

    @media (max-width: 768px) {
      .summary-text {
        -webkit-line-clamp: 5;
      }
    }

    .card-content {
      position: relative;
      z-index: 2;
      display: grid;
      gap: var(--spacing-1);
      padding: var(--card-inset);
      border-top: 1px solid var(--color-surface-3);
      background-color: var(--color-surface-2);
    }

    .card-title {
      overflow: hidden;
      margin: 0;
      color: var(--color-text-1);
      font-family: var(--font-display);
      font-size: var(--text-lg);
      font-weight: 400;
      line-height: 1.25;
      letter-spacing: 0.02em;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .card-date {
      margin: 0;
      color: var(--color-text-3);
      font-size: var(--text-sm);
      font-weight: 400;
      line-height: 1.3;
    }

    .platform-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-1);
      max-width: 100%;
      transition: opacity 0.16s var(--card-ease);
    }

    .platform-badges.image-badges {
      position: absolute;
      right: var(--card-inset);
      bottom: var(--card-inset);
      left: var(--card-inset);
      z-index: 6;
    }

    .platform-badges.summary-badges {
      margin-bottom: var(--spacing-2);
      opacity: 0;
    }

    @media (hover: hover) {
      :host(:hover) .summary-overlay ~ .platform-badges.image-badges {
        opacity: 0;
      }

      :host(:hover) .platform-badges.summary-badges {
        opacity: 1;
      }
    }

    @media (max-width: 768px) {
      .platform-badges.image-badges {
        display: none;
      }

      .platform-badges.summary-badges {
        opacity: 1;
      }
    }

    .platform-badge,
    .status-badge,
    .popscore-badge {
      box-sizing: border-box;
      min-height: var(--card-badge-height);
      border: 1px solid var(--color-border);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
      font-size: var(--text-xs);
      font-weight: 700;
      line-height: 1;
    }

    .platform-badge,
    .status-badge {
      display: inline-flex;
      align-items: center;
      border-radius: var(--radius-sm);
      padding: 0 var(--spacing-2);
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .platform-badge {
      background-color: var(--color-surface-1);
      color: var(--color-text-2);
    }

    .status-badge {
      position: absolute;
      top: var(--card-inset);
      left: var(--card-inset);
      z-index: 10;
    }

    .status-badge.alpha {
      background-color: var(--color-accent);
      color: var(--color-surface-1);
    }

    .status-badge.beta {
      background-color: var(--color-info);
      color: var(--color-text-1);
    }

    .status-badge.early-access {
      background-color: var(--color-warning);
      color: var(--color-surface-1);
    }

    .popscore-badge {
      position: absolute;
      top: var(--card-inset);
      right: var(--card-inset);
      z-index: 10;
      display: inline-flex;
      align-items: center;
      gap: var(--spacing-1);
      border-radius: var(--radius-full);
      border-color: var(--color-neutral-light);
      padding: 0 var(--spacing-2);
      background-color: var(--color-white-bone);
      color: var(--color-surface-1);
      transition: transform 0.16s var(--card-ease);
    }

    @media (hover: hover) {
      :host(:hover) .popscore-badge {
        transform: scale(1.06);
      }
    }

    .popscore-badge svg {
      width: 1rem;
      height: 1rem;
      stroke: var(--color-primary);
    }

    .popscore-badge span {
      color: inherit;
    }

    @media (prefers-reduced-motion: reduce) {
      :host,
      :host::before,
      :host::after,
      .card-image,
      .summary-overlay,
      .summary-content,
      .platform-badges,
      .popscore-badge {
        animation: none;
        transition: none;
      }
    }
  `;

  private getPlatformBadges(placement: "image-badges" | "summary-badges" = "image-badges") {
    const platforms = this.game?.platforms || [];
    if (!platforms.length) return null;

    const title = platforms.map((platform) => platform.name).join(", ");

    return html`
      <div class="platform-badges ${placement}" title=${title}>
        ${platforms.map((platform) => html` <span class="platform-badge" title="${platform.name}">${platform.abbreviation || platform.name}</span> `)}
      </div>
    `;
  }

  private getGameStatusBadge() {
    const statusInfo = getGameStatusInfo(this.game?.gameStatus);
    if (!statusInfo) return null;

    return html` <div class="status-badge ${statusInfo.className}">${statusInfo.text}</div> `;
  }

  private getPopScoreBadge() {
    if (this.game?.popScore === undefined) {
      return null;
    }

    const popScore = Math.round(this.game.popScore * 100);

    return html`
      <div class="popscore-badge" title="PopScore ${popScore}">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"
          />
        </svg>
        <span>${popScore}</span>
      </div>
    `;
  }

  render() {
    if (!this.game) {
      return html``;
    }

    const { name, coverUrl, releaseDate, link, summary, screenshotUrl } = this.game;

    const { relativeTime, fullDate } = getRelativeTime(releaseDate * 1000);
    const displayDate = relativeTime;

    const coverImage = coverUrl || screenshotUrl;
    const screenshotImage = screenshotUrl || coverUrl;

    const content = html`
      <div class="image-container">
        <img src="${coverImage}" alt="${name}" class="card-image cover" loading="lazy" />
        <img src="${screenshotImage}" alt="${name}" class="card-image screenshot" loading="lazy" />
        ${this.getGameStatusBadge()} ${this.getPopScoreBadge()}
        ${
          summary
            ? html`
              <div class="summary-overlay">
                <div class="summary-content">
                  ${this.getPlatformBadges("summary-badges")}
                  <p class="summary-text">${summary}</p>
                </div>
              </div>
            `
            : ""
        }
        ${this.getPlatformBadges()}
      </div>
      <div class="card-content">
        <h2 class="card-title" title="${name}">${name}</h2>
        <p class="card-date" title="${fullDate}">${displayDate}</p>
      </div>
    `;

    if (link) {
      return html` <a href="${link}" target="_blank" rel="noopener noreferrer"> ${content} </a> `;
    }

    return content;
  }
}
