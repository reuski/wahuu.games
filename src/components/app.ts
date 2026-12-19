import { edenTreaty } from "@elysiajs/eden";
import { css, html, LitElement } from "lit";
import { customElement, state } from "lit/decorators.js";
import type { App as ServerApp } from "../server";
import type { GamesResponse } from "../server/types";
import "./grid";

const elapsed = new Intl.RelativeTimeFormat("en", { style: "narrow" });

@customElement("app-main")
export class App extends LitElement {
  @state() private calendar?: GamesResponse | null;
  private clock?: number;

  static styles = css`
    :host {
      display: block;
      padding-inline: var(--gutter);
    }

    header {
      padding-block: var(--spacing-8);
      text-align: center;
    }

    h1 {
      margin: 0;
      font: 400 var(--text-display) / 1.15 var(--font-display), var(--font-sans);
    }

    header p {
      margin: var(--spacing-2) 0 0;
    }

    time, footer {
      color: var(--color-muted);
      font-size: var(--text-sm);
    }

    time {
      display: block;
      margin-top: var(--spacing-1);
    }

    [role="alert"] {
      color: var(--color-danger);
    }

    footer {
      display: flex;
      justify-content: space-between;
      margin-top: var(--spacing-8);
      padding-block: var(--spacing-6);
      border-top: 1px solid var(--color-border);
    }

    a {
      color: var(--color-primary);
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.clock = window.setInterval(() => this.requestUpdate(), 60_000);
  }

  disconnectedCallback() {
    window.clearInterval(this.clock);
    super.disconnectedCallback();
  }

  async firstUpdated() {
    const client = edenTreaty<ServerApp>(window.location.origin);
    try {
      const { data, error } = await client.api.games.get({});
      this.calendar = error ? null : data;
    } catch {
      this.calendar = null;
    }
  }

  render() {
    return html`
      <header>
        <h1>Video Games</h1>
        ${this.calendar ? this.summary(this.calendar) : null}
      </header>
      <main>${this.renderContent()}</main>
      <footer>PC releases via IGDB <a href="mailto:sami@reuski.dev">Contact</a></footer>`;
  }

  private summary({ games, lastUpdated }: GamesResponse) {
    return html`<p>
      ${games.length} ${games.length === 1 ? "game" : "games"}
      ${lastUpdated ? this.updatedAt(new Date(lastUpdated)) : null}
    </p>`;
  }

  private updatedAt(date: Date) {
    const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
    const age =
      minutes < 1
        ? "just now"
        : minutes < 60
          ? elapsed.format(-minutes, "minute")
          : elapsed.format(-Math.floor(minutes / 60), "hour");
    return html`<time datetime=${date.toISOString()} title=${date.toLocaleString()}>Last updated ${age}</time>`;
  }

  private renderContent() {
    if (this.calendar === undefined) return html`<p role="status">Loading releases...</p>`;
    if (this.calendar === null) return html`<p role="alert">Could not load releases. Please try again later.</p>`;
    return html`<grid-main .calendar=${this.calendar}></grid-main>`;
  }
}
