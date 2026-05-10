import { css, html, LitElement } from "lit";
import { customElement } from "lit/decorators.js";

@customElement("footer-main")
export class Footer extends LitElement {
  static styles = css`
    footer {
      border-top: 1px solid var(--color-border);
      background-color: var(--color-surface-1);
    }

    .footer-content {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: var(--spacing-2);
      padding: var(--spacing-6) var(--spacing-4);
      font-size: var(--text-sm);
      color: var(--color-text-2);
    }

    .divider {
      color: var(--color-text-3);
      user-select: none;
    }

    a {
      color: var(--color-primary);
      text-decoration: none;
    }

    a:hover {
      text-decoration: underline;
    }
  `;

  render() {
    return html`
      <footer>
        <div class="footer-content">
          <span>Data from IGDB</span>
          <span class="divider">•</span>
          <span>No DLC</span>
          <span class="divider">•</span>
          <a href="mailto:sami@reuski.dev">Contact</a>
        </div>
      </footer>
    `;
  }
}
