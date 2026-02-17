import { css, html, LitElement } from "lit";
import { customElement } from "lit/decorators.js";
import "./footer";

@customElement("layout-main")
export class Layout extends LitElement {
  static styles = css`
    .layout-container {
      min-height: 100vh;
      background-color: var(--color-surface-2);
    }

    main {
      margin-bottom: var(--spacing-16);
      padding-left: var(--spacing-4);
      padding-right: var(--spacing-4);
    }

    @media (min-width: 1280px) {
      main {
        padding-left: var(--spacing-8);
        padding-right: var(--spacing-8);
      }
    }
  `;

  render() {
    return html`
      <div class="layout-container">
        <main>
          <slot></slot>
        </main>
        <footer-main></footer-main>
      </div>
    `;
  }
}
