import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators.js";

@customElement("error-main")
export class AppError extends LitElement {
  @property({ type: String })
  error: string | null = null;

  static styles = css`
    .error-container {
      border-radius: var(--radius-md);
      border: 1px solid var(--color-danger);
      background-color: color-mix(in srgb, var(--color-danger) 20%, transparent);
      padding: var(--spacing-4) var(--spacing-6);
      color: var(--color-text-1);
    }

    h2 {
      margin: 0 0 var(--spacing-1) 0;
      font-size: var(--text-lg);
      font-family: var(--font-display);
      font-weight: 400;
    }

    p {
      margin: 0;
    }
  `;

  render() {
    if (!this.error) {
      return html``;
    }

    return html`
      <div class="error-container">
        <h2>Error</h2>
        <p>${this.error}</p>
      </div>
    `;
  }
}
