import { edenTreaty } from "@elysiajs/eden";
import { css, html, LitElement } from "lit";
import { customElement, state } from "lit/decorators.js";
import type { App as ServerApp } from "../server";
import type { Game } from "../server/types";
import "./error";
import "./grid";
import "./layout";
import "./spinner";

interface GamesState {
  games: Game[];
  lastUpdated: string | null;
}

@customElement("app-main")
export class App extends LitElement {
  private client = edenTreaty<ServerApp>(import.meta.env.DEV ? "http://localhost:3000" : "");

  @state()
  private gamesState: GamesState = { games: [], lastUpdated: null };

  @state()
  private error: string | null = null;

  @state()
  private isLoading: boolean = true;

  static styles = css`
    .header {
      text-align: center;
      padding-top: var(--spacing-8);
      padding-bottom: var(--spacing-8);
    }

    @media (min-width: 1024px) {
      .header {
        padding-top: var(--spacing-16);
        padding-bottom: var(--spacing-16);
      }
    }

    h1 {
      margin: 0 0 var(--spacing-4) 0;
      font-size: var(--text-5xl);
      letter-spacing: 0.01em;
      line-height: 1.2;
      color: var(--color-text-2);
      font-family: var(--font-display);
      font-weight: 400;
      text-rendering: optimizeLegibility;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .subtitle {
      margin: 0 0 var(--spacing-2) 0;
      color: var(--color-text-3);
      font-size: var(--text-lg);
      line-height: 1.4;
    }

    .last-updated {
      font-size: var(--text-sm);
      color: var(--color-text-4);
      margin-top: var(--spacing-2);
    }

    .divider {
      margin: var(--spacing-6) auto 0 auto;
      height: 1px;
      width: 8rem;
      background-color: var(--color-surface-4);
      opacity: 0.6;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.fetchGames();
  }

  async fetchGames() {
    try {
      this.isLoading = true;
      this.error = null;

      const { data, error } = await this.client.api.games.get({});

      if (data) {
        this.gamesState = data;
      } else if (error) {
        this.error = error.value?.message || error.value?.summary || `Error ${error.status}`;
      }
    } catch (_err) {
      this.error = "Failed to fetch games. Please try again later.";
    } finally {
      this.isLoading = false;
    }
  }

  render() {
    return html`
      <layout-main>
        <div class="header">
          <h1>Video Games</h1>
          <p class="subtitle">
            ${
              this.gamesState.games.length > 0
                ? `${this.gamesState.games.length} fresh games. Wahuu!`
                : "Loading video games ..."
            }
          </p>
          ${this.gamesState.lastUpdated ? html` <div class="last-updated">${this.renderLastUpdated()}</div> ` : ""}
          <div class="divider"></div>
        </div>
        ${this.renderContent()}
      </layout-main>
    `;
  }

  private renderContent() {
    if (this.error) {
      return html` <error-main .error=${this.error}></error-main> `;
    }

    if (this.isLoading) {
      return html` <spinner-main></spinner-main> `;
    }

    return html` <grid-main .games=${this.gamesState.games}></grid-main> `;
  }

  private renderLastUpdated() {
    if (!this.gamesState.lastUpdated) return "";

    const lastUpdatedDate = new Date(this.gamesState.lastUpdated);
    const formattedDate = lastUpdatedDate.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    return html` Last updated ${formattedDate} `;
  }
}
