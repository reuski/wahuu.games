import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { Game, GamesResponse } from "../server/types";
import "./card";

@customElement("grid-main")
export class Grid extends LitElement {
  @property({ attribute: false }) calendar!: GamesResponse;

  static styles = css`
    ul {
      display: flex;
      flex-wrap: wrap;
      container-type: inline-size;
      justify-content: center;
      gap: var(--spacing-8) var(--gap);
      list-style: none;
      padding: 0;
      margin: 0;
    }

    li {
      --card-width: 10rem;
      --min-columns: 2;
      flex: 1 0 min(var(--card-width), (100% + var(--gap)) / var(--min-columns) - var(--gap));
      min-width: 0;
      max-width: 22rem;
    }

    .more li {
      --card-width: 7rem;
      --min-columns: 3;
      max-width: 13rem;
    }

    @supports (width: calc(100% / sibling-count())) and (opacity: calc(1px / 1px)) {
      li {
        --capacity: round(down, (100cqw + var(--gap)) / (var(--card-width) + var(--gap)), 1);
        --rows: round(up, sibling-count() / max(var(--capacity), var(--min-columns)), 1);
        --columns: round(down, sibling-count() / var(--rows), 1);
        --long-row-items: calc(mod(sibling-count(), var(--rows)) * (var(--columns) + 1));
        --extra-column: clamp(0, var(--long-row-items) - sibling-index() + 1, 1);
        flex-basis: calc((100% + var(--gap)) / (var(--columns) + var(--extra-column)) - var(--gap));
      }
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
