import { css, html, LitElement } from "lit";
import { customElement } from "lit/decorators.js";

@customElement("spinner-main")
export class Spinner extends LitElement {
  static styles = css`
    .spinner-container {
      display: flex;
      align-items: center;
      justify-content: center;
      padding-top: 3rem;
      padding-bottom: 3rem;
    }

    .spinner {
      width: 3rem;
      height: 3rem;
      border-radius: 9999px;
      border-bottom-width: 2px;
      border-bottom-color: var(--color-primary);
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }
  `;

  render() {
    return html`
      <div class="spinner-container">
        <div class="spinner"></div>
      </div>
    `;
  }
}
