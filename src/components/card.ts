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
      0% {
        --gradient-angle: 0deg;
      }
      100% {
        --gradient-angle: 360deg;
      }
    }

    :host {
      display: block;
      position: relative;
      border-radius: var(--radius-md);
      background-color: var(--color-surface-2);
      box-shadow:
        0 4px 6px -1px rgba(0, 0, 0, 0.3),
        0 2px 4px -1px rgba(0, 0, 0, 0.15);
      overflow: hidden;
      border: 1px solid var(--color-border);
      box-sizing: border-box;
      isolation: isolate;
      transition:
        transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275),
        box-shadow 0.4s ease,
        border-color 0.2s ease;
      transform: perspective(1000px) translateZ(0);
      will-change: transform;
    }

    @media (hover: hover) {
      :host(:hover) {
        transform: perspective(1000px) scale(1.02) translateY(-6px) rotateX(1deg);
        border-color: var(--color-primary);
        box-shadow:
          0 20px 25px -5px rgba(0, 0, 0, 0.4),
          0 10px 10px -5px rgba(0, 0, 0, 0.2),
          0 0 0 1px var(--color-primary-hover);
        z-index: 2;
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
        0 8px 16px -4px rgba(0, 0, 0, 0.3),
        0 0 8px -2px var(--color-primary);
    }

    :host([data-hype="true"]):hover {
      box-shadow:
        0 12px 20px -5px rgba(0, 0, 0, 0.3),
        0 0 12px -2px var(--color-primary);
    }

    :host::after {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(
        105deg,
        transparent 20%,
        rgba(255, 255, 255, 0.05) 40%,
        rgba(255, 255, 255, 0.3) 50%,
        rgba(255, 255, 255, 0.05) 60%,
        transparent 80%
      );
      transform: translateX(-100%);
      transition: transform 0.4s;
      pointer-events: none;
      z-index: 10;
    }

    :host(:hover)::after {
      transform: translateX(100%);
      transition: transform 0.3s ease-in-out;
    }

    .image-container {
      position: relative;
      overflow: hidden;
      width: 100%;
      border-radius: 0;
      background-color: var(--color-surface-3);
    }

    .aspect-container {
      position: relative;
      width: 100%;
      aspect-ratio: 3 / 4;
    }

    @media (max-width: 768px) {
      .aspect-container {
        aspect-ratio: 16 / 9;
      }
    }

    .card-image {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      transition:
        opacity 0.2s ease,
        transform 0.4s ease;
    }

    .card-image.screenshot {
      opacity: 0;
      z-index: 2;
    }

    .card-image.cover {
      opacity: 1;
      z-index: 1;
    }

    @media (hover: hover) {
      :host(:hover) .card-image.screenshot {
        opacity: 1;
        transform: scale(1.1);
      }

      :host(:hover) .card-image.cover {
        opacity: 0;
        transform: scale(1.1);
      }
    }

    @media (max-width: 768px) {
      .card-image.screenshot {
        opacity: 1;
      }
      .card-image.cover {
        display: none;
      }
    }

    .summary-overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgba(0, 0, 0, 0.95) 0%,
        rgba(0, 0, 0, 0.7) 40%,
        transparent 100%
      );
      opacity: 0;
      transition: opacity 0.2s ease;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      z-index: 5;
      pointer-events: none;
      backdrop-filter: blur(2px);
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

    .summary-content {
      padding: var(--spacing-4);
      transform: translateY(100%);
      transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    :host(:hover) .summary-content {
      transform: translateY(0);
    }

    @media (max-width: 768px) {
      .summary-content {
        transform: translateY(0);
      }
    }

    .summary-text {
      font-size: var(--text-sm);
      color: var(--color-text-1);
      line-height: 1.5;
      margin: 0;
      display: -webkit-box;
      -webkit-line-clamp: 5;
      -webkit-box-orient: vertical;
      overflow: hidden;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 1);
      font-weight: 400;
      letter-spacing: 0.01em;
    }

    .card-content {
      padding: var(--spacing-4);
      position: relative;
      z-index: 2;
      background-color: var(--color-surface-2);
      border-top: 1px solid var(--color-surface-3);
    }

    .card-title {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--color-text-1);
      margin: 0 0 var(--spacing-1) 0;
      font-size: var(--text-lg);
      font-family: var(--font-display);
      font-weight: 400;
      letter-spacing: 0.02em;
    }

    .card-date {
      color: var(--color-text-3);
      margin: 0;
      font-size: var(--text-sm);
      font-weight: 400;
    }

    .status-badge {
      position: absolute;
      z-index: 10;
      border-radius: var(--radius-sm);
      padding: var(--spacing-1) var(--spacing-2);
      font-size: var(--text-xs);
      font-weight: 700;
      text-transform: uppercase;
      top: var(--spacing-2);
      left: var(--spacing-2);
      letter-spacing: 0.05em;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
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
      top: var(--spacing-2);
      right: var(--spacing-2);
      z-index: 10;
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      border-radius: var(--radius-full);
      background-color: var(--color-white-bone);
      backdrop-filter: none;
      border: 1px solid var(--color-neutral-light); /* Use new subtle neutral light color */
      padding: var(--spacing-1) var(--spacing-2);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      transition: transform 0.2s ease;
    }

    :host(:hover) .popscore-badge {
      transform: scale(1.1);
      background-color: var(--color-white-bone);
    }

    .popscore-badge svg {
      width: 1rem;
      height: 1rem;
      stroke: var(--color-primary);
    }

    .popscore-badge span {
      font-size: var(--text-xs);
      font-weight: 700;
      color: var(--color-surface-1);
    }

    a,
    a:hover {
      color: inherit;
      text-decoration: none;
      display: block;
      height: 100%;
    }
  `;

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
        <div class="aspect-container">
          <img src="${coverImage}" alt="${name}" class="card-image cover" loading="lazy" />
          <img
            src="${screenshotImage}"
            alt="${name}"
            class="card-image screenshot"
            loading="lazy"
          />

          ${this.getGameStatusBadge()} ${this.getPopScoreBadge()}
          ${
            summary
              ? html`
                <div class="summary-overlay">
                  <div class="summary-content">
                    <p class="summary-text">${summary}</p>
                  </div>
                </div>
              `
              : ""
          }
        </div>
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
