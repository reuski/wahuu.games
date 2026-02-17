import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { Game } from "../server/types";
import "./card";

@customElement("grid-main")
export class Grid extends LitElement {
  @property({ type: Array })
  games: Game[] = [];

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

    return html`
      <div class="grid-container">
        ${this.games.map((game) => html` <card-main .game=${game}></card-main> `)}
      </div>
    `;
  }
}
