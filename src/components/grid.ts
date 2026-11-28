import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { Game } from "../server/types";
import "./card";

@customElement("grid-main")
export class Grid extends LitElement {
  @property({ type: Array })
  games: Game[] = [];

  @property({ type: String })
  lastUpdated: string | null = null;

  static styles = css`
    .no-games-container {
      padding-top: var(--spacing-12);
      padding-bottom: var(--spacing-12);
      text-align: center;
    }

    .no-games-text {
      font-size: var(--text-lg);
      color: var(--color-text-3);
    }

    section + section {
      margin-top: var(--spacing-8);
    }

    .section-note {
      color: var(--color-text-3);
      margin: var(--spacing-2) 0 var(--spacing-4);
    }

    .grid-container {
      display: grid;
      grid-template-columns: repeat(1, minmax(0, 1fr));
      gap: var(--spacing-4);
    }

    @media (min-width: 769px) {
      .grid-container {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--spacing-6);
      }
    }

    @media (min-width: 1024px) {
      .grid-container {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    @media (min-width: 1280px) {
      .grid-container {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
    }
  `;

  render() {
    if (this.games.length === 0) {
      return html`
        <div class="no-games-container">
          <div class="no-games-text">No games found</div>
        </div>
      `;
    }

    // Keep labels aligned with the scoring cohort while a cached response straddles midnight.
    const snapshot = new Date(this.lastUpdated ?? Date.now());
    const today = snapshot.setUTCHours(0, 0, 0, 0) / 1000;
    return html`
      ${this.section(
        "Most anticipated",
        "Through month-end or the next 14 days, whichever is longer. Selected by interest, listed by release date.",
        this.games.filter((g) => g.isHyped && g.releaseDate >= today),
      )}
      ${this.section(
        "Popular recent releases",
        "The past seven days, with emphasis on player activity and review counts.",
        this.games.filter((g) => g.isHyped && g.releaseDate < today),
      )}
      ${this.section(
        "Also coming this week",
        "More full PC releases in date order.",
        this.games.filter((g) => !g.isHyped && g.releaseDate >= today),
      )}
    `;
  }

  private section(title: string, note: string, games: Game[]) {
    if (!games.length) return null;
    return html`
      <section>
        <h2>${title}</h2>
        <p class="section-note">${note}</p>
        <div class="grid-container">
          ${games.map((game) => html`<card-main .game=${game}></card-main>`)}
        </div>
      </section>
    `;
  }
}
