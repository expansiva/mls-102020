/// <mls fileReference="_102020_/l2/aura/widgets/auraServiceIntro.ts" enhancement="_102027_/l2/enhancementLit.ts"/>

import { html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';

@customElement('aura--widgets--aura-service-intro-102020')
export class AuraServiceIntro extends StateLitElement {
    @property({ type: String }) heading = '';
    @property({ type: String }) help = '';

    createRenderRoot() { return this; }

    render() {
        return html`
            <header class="aura-service-intro">
                <span>${this.heading}</span>
                <p>${this.help}</p>
            </header>
        `;
    }
}
