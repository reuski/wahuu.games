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
      padding: var(--spacing-8) var(--spacing-4);
      text-align: center;
      font-size: var(--text-sm);
      color: var(--color-text-2);
    }

    p {
      margin: 0;
    }
  `;

  render() {
    return html`
      <footer>
        <div class="footer-content">
          <p>Data from IGDB • Updates daily • Only PC games • No DLC</p>
        </div>
      </footer>
    `;
  }
}
