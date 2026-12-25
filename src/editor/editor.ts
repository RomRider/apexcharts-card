import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { HomeAssistant } from 'custom-card-helpers';
import { ChartCardExternalConfig } from '../types/types-config';
import { configForm, configFromForm, configToForm, FormField, localizedGroups, withCode, withLayoutDefaults } from './editor-schema';
import { fireEvent } from '../card/fire-event';
import { atLeastVersion } from '../utils/utils';

// The card's visual editor: Home Assistant's own form (`ha-form`), drawn from editor-schema.ts, one form per group
// of options under its heading. The config goes through configToForm on its way to the forms, and through
// configFromForm on its way back to the card. A field with `[[[ ]]]` code shows it as text (see withCode).
@customElement('apexcharts-card-editor')
export class ApexChartsCardEditor extends LitElement {
  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private _config?: ChartCardExternalConfig;

  private _groups?: { language: string; colorPicker: boolean; groups: { title: string; fields: FormField[] }[] };

  static styles = css`
    h3 {
      margin: 24px 0 12px;
      padding-top: 16px;
      border-top: 1px solid var(--divider-color);
      font-size: var(--ha-font-size-xl, 20px);
      font-weight: var(--ha-font-weight-normal, 400);
      color: var(--primary-text-color);
    }
    h3:first-child {
      margin-top: 0;
      padding-top: 0;
      border-top: none;
    }
  `;

  public setConfig(config: ChartCardExternalConfig): void {
    this._config = configToForm(config);
  }

  protected render() {
    return this._localizedGroups().map(
      (group) =>
        html`<h3>${group.title}</h3>
          <ha-form
            .hass=${this.hass}
            .data=${this._config}
            .schema=${withCode(withLayoutDefaults(group.fields, this._config?.layout), this._config)}
            .computeLabel=${configForm.computeLabel}
            .computeHelper=${configForm.computeHelper}
            @value-changed=${this._valueChanged}
          ></ha-form>`,
    );
  }

  // The groups in the user's language, built again only when it changes.
  // Home Assistant's color picker takes any color, not only its own, since 2026.1: text before that.
  private _localizedGroups() {
    const language = this.hass?.locale?.language ?? this.hass?.language ?? 'en';
    const colorPicker = atLeastVersion(this.hass?.config?.version ?? '', 2026, 1);
    if (this._groups?.language !== language || this._groups.colorPicker !== colorPicker) {
      this._groups = { language, colorPicker, groups: localizedGroups(language, undefined, colorPicker) };
    }
    return this._groups.groups;
  }

  private _valueChanged(ev: CustomEvent<{ value: ChartCardExternalConfig }>): void {
    ev.stopPropagation();
    // Each form gives back the whole config: the other forms see the change before Home Assistant sends it back
    this._config = ev.detail.value;
    fireEvent(this, 'config-changed', { config: configFromForm(ev.detail.value) });
  }
}
