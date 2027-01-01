import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { Game, GamesResponse } from "../server/types";
import "./card";

@customElement("grid-main")
export class Grid extends LitElement {
  @property({ attribute: false }) calendar!: GamesResponse;

  static styles = css`
    ul {
      --card-width: 10rem;
      --min-columns: 2;
      --column-width: min(var(--card-width), (100% + var(--gap)) / var(--min-columns) - var(--gap));
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--column-width), 1fr));
      gap: var(--spacing-8) var(--gap);
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .more {
      --card-width: 7rem;
      --min-columns: 3;
    }

    ul + ul {
      margin-top: var(--spacing-8);
      padding-top: var(--spacing-8);
      border-top: 1px solid var(--color-border);
    }
  `;

  render() {
    const { games, lastUpdated } = this.calendar;
    if (!games.length) return html`<p>No releases found.</p>`;
    const today = Math.floor(Date.parse(lastUpdated) / 86_400_000);
    const { picks, more } = Object.groupBy(games, (game) => (game.isHyped ? "picks" : "more"));
    const card = (game: Game) => html`
      <li><card-main .game=${game} .days=${Math.floor(game.releaseDate / 86_400) - today}></card-main></li>`;
    return html`
      ${picks ? html`<ul aria-label="Most hyped upcoming and recent games">${picks.map(card)}</ul>` : null}
      ${more ? html`<ul class="more" aria-label="Other releases in the next seven days">${more.map(card)}</ul>` : null}
    `;
  }
}
