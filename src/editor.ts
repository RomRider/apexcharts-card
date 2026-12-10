import { LitElement, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { HomeAssistant } from 'custom-card-helpers';
import { ChartCardExternalConfig } from './types-config';
import { configForm, configFromForm, configToForm } from './editor-schema';
import { fireEvent } from './fire-event';

// The card's visual editor: Home Assistant's own form (`ha-form`), drawn from editor-schema.ts. It is the form
// `getConfigForm` would give, except that the config goes through configToForm on its way to the form, and
// through configFromForm on its way back to the card.
@customElement('apexcharts-card-editor')
export class ApexChartsCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: ChartCardExternalConfig;

  public setConfig(config: ChartCardExternalConfig): void {
    this._config = configToForm(config);
  }

  protected render() {
    return html`<ha-form
      .hass=${this.hass}
      .data=${this._config}
      .schema=${configForm.schema}
      .computeLabel=${configForm.computeLabel}
      @value-changed=${this._valueChanged}
    ></ha-form>`;
  }

  private _valueChanged(ev: CustomEvent<{ value: ChartCardExternalConfig }>): void {
    ev.stopPropagation();
    fireEvent(this, 'config-changed', { config: configFromForm(ev.detail.value) });
  }
}
