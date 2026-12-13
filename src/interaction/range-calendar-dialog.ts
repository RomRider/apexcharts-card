import { LitElement, css, html, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { CardKey, localize } from '../i18n/localize';
import { isRangeBar } from '../series/range-bar';
import { ChartCardExternalConfig, StatisticsPeriod } from '../types/types-config';
import { log } from '../utils/utils';
import { calendarChoice, CalendarDraft, calendarFields, CalendarFields, CalendarPick, presetWindow } from './range-calendar';
import { presetConfig, RangePreset } from './range-selector';

// The pop-up of the range_selector's calendar: a period, or a range of its list, with the sampling. Apply sends what it
// holds in a `calendar-pick` event (see CalendarPick)
@customElement('apexcharts-card-calendar')
export class ApexChartsCardCalendar extends LitElement {
  // The `calendar` preset
  @property({ attribute: false }) public calendar!: RangePreset;

  // The card's config, without any preset applied
  @property({ attribute: false }) public config!: ChartCardExternalConfig;

  // range_selector.adapt_period
  @property({ attribute: false }) public adapt = false;

  @property({ attribute: false }) public timezone?: string;

  @property({ attribute: false }) public lang = 'en';

  // Only while the pop-up is open
  @state() private _draft?: CalendarDraft;

  static styles = css`
    :host {
      display: contents;
    }
    /* The calendar's pop-up: a modal <dialog>, above everything. Margins, not flex gap (older browsers) */
    #calendar {
      width: calc(100% - 32px);
      max-width: 560px;
      box-sizing: border-box;
      padding: 20px;
      border: none;
      border-radius: var(--ha-card-border-radius, 12px);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
    }
    #calendar::backdrop {
      background: rgba(0, 0, 0, 0.45);
    }
    .calendar-title {
      font-size: 18px;
      font-weight: 500;
      margin-bottom: 14px;
    }
    .calendar-body {
      display: flex;
    }
    .calendar-ranges {
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      padding-right: 12px;
      margin-right: 16px;
      border-right: 1px solid var(--divider-color);
    }
    .calendar-range {
      height: 32px;
      padding: 0px 10px;
      margin-bottom: 2px;
      border: 0px;
      border-radius: 8px;
      background: transparent;
      color: var(--primary-text-color);
      font-family: inherit;
      font-size: 14px;
      text-align: left;
      white-space: nowrap;
      cursor: pointer;
    }
    .calendar-range[aria-pressed='true'] {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .calendar-range:hover:not([aria-pressed='true']) {
      background: rgba(127, 127, 127, 0.15);
    }
    .calendar-fields {
      flex: 1 1 auto;
      min-width: 0px;
    }
    .calendar-fields > * + * {
      margin-top: 12px;
    }
    .calendar-label {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
      color: var(--secondary-text-color);
    }
    .calendar-inputs {
      display: flex;
    }
    .calendar-inputs > input:first-child {
      flex: 1 1 auto;
      min-width: 0px;
      margin-right: 8px;
    }
    .calendar-inputs > input:last-child {
      flex: 0 0 110px;
    }
    #calendar input,
    #calendar select {
      height: 38px;
      box-sizing: border-box;
      padding: 0px 8px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      font-family: inherit;
      font-size: 14px;
    }
    #calendar select {
      width: 100%;
    }
    .calendar-hint,
    .calendar-error {
      margin: 0px;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .calendar-error {
      font-size: 13px;
      color: var(--error-color, #db4437);
    }
    .calendar-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
    }
    .calendar-actions button {
      height: 36px;
      padding: 0px 16px;
      margin-left: 8px;
      border: 0px;
      border-radius: 18px;
      background: transparent;
      color: var(--primary-color);
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }
    .calendar-actions button.apply {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .calendar-actions button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    /* On a phone, the ranges become chips above the fields */
    @media (max-width: 600px) {
      .calendar-body {
        flex-direction: column;
      }
      .calendar-ranges {
        flex-direction: row;
        flex-wrap: wrap;
        padding: 0px;
        margin: 0px 0px 12px;
        border: 0px;
      }
      .calendar-range {
        height: 30px;
        margin: 0px 6px 6px 0px;
        border: 1px solid var(--divider-color);
        border-radius: 16px;
        font-size: 13px;
      }
    }
    .calendar-range:focus-visible,
    .calendar-actions button:focus-visible,
    #calendar input:focus-visible,
    #calendar select:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 1px;
    }
  `;

  public async open(draft: CalendarDraft): Promise<void> {
    this._draft = draft;
    await this.updateComplete;
    this._dialog?.showModal();
  }

  private get _dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog');
  }

  private _close() {
    this._dialog?.close();
  }

  // Editing a field leaves the range picked in the list: Apply then shows those dates
  private _edit(key: keyof CalendarFields) {
    return (ev: Event) => {
      if (!this._draft) return;
      const fields = { ...this._draft.fields, [key]: (ev.target as HTMLInputElement).value };
      this._draft = { ...this._draft, range: undefined, fields };
    };
  }

  private _pickRange(range: RangePreset) {
    if (!this._draft) return;
    try {
      const window = presetWindow(presetConfig(this.config, range, this.adapt), Date.now(), this.timezone);
      this._draft = { ...this._draft, range: range.name, fields: calendarFields(window, this.timezone) };
    } catch (e) {
      log(e);
    }
  }

  private _apply(detail: CalendarPick) {
    this._close();
    this.dispatchEvent(new CustomEvent<CalendarPick>('calendar-pick', { detail }));
  }

  protected render(): TemplateResult {
    return html`<dialog id="calendar" aria-labelledby="calendar-title" @close=${() => (this._draft = undefined)}>
      ${this._draft ? this._renderForm(this._draft) : ''}
    </dialog>`;
  }

  private _renderForm(draft: CalendarDraft): TemplateResult {
    const t = (key: CardKey, vars?: Record<string, string>) => localize(this.lang, key, vars);
    const { calendar } = this.calendar;
    const ranges = calendar?.ranges ?? [];
    const { range, period, sampling, auto, options } = calendarChoice(
      draft,
      this.calendar,
      this.config,
      this.adapt,
      Date.now(),
      this.timezone,
    );
    const picked = !!range || !!period;
    const f = draft.fields;
    return html`
      <div id="calendar-title" class="calendar-title">${t('calendar.title')}</div>
      <div class="calendar-body">
        ${ranges.length
          ? html`<div class="calendar-ranges" role="group" aria-label=${t('calendar.ranges')}>
              ${ranges.map(
                (r) =>
                  html`<button
                    type="button"
                    class="calendar-range"
                    aria-pressed=${r.name === draft.range ? 'true' : 'false'}
                    @click=${() => this._pickRange(r)}
                  >
                    ${r.label}
                  </button>`,
              )}
            </div>`
          : ''}
        <div class="calendar-fields">
          <div>
            <span class="calendar-label">${t('calendar.from')}</span>
            <div class="calendar-inputs">
              <input type="date" aria-label=${t('calendar.from_date')} .value=${f.from} @change=${this._edit('from')} />
              <input type="time" aria-label=${t('calendar.from_time')} .value=${f.fromTime ?? ''} @change=${this._edit('fromTime')} />
            </div>
          </div>
          <div>
            <span class="calendar-label">${t('calendar.to')}</span>
            <div class="calendar-inputs">
              <input type="date" aria-label=${t('calendar.to_date')} .value=${f.to} @change=${this._edit('to')} />
              <input type="time" aria-label=${t('calendar.to_time')} .value=${f.toTime ?? ''} @change=${this._edit('toTime')} />
            </div>
          </div>
          <p class="calendar-hint">${t('calendar.hint')}</p>
          ${calendar?.sampling && (auto || isRangeBar(this.config))
            ? html`<label>
                <span class="calendar-label">${t('calendar.sampling')}</span>
                <select
                  @change=${(ev: Event) =>
                    (this._draft = {
                      ...draft,
                      sampling: ((ev.target as HTMLSelectElement).value || undefined) as StatisticsPeriod | undefined,
                    })}
                >
                  <option value="" ?selected=${!sampling}>${auto
                      ? t('calendar.auto_with', { sampling: auto })
                      : t('calendar.auto')}</option>
                  ${options.map(
                    (o) =>
                      html`<option value=${o.id} ?disabled=${o.tooMany} ?selected=${o.id === sampling}>
                        ${t(`sampling.${o.id}` as CardKey)}
                      </option>`,
                  )}
                </select>
              </label>`
            : ''}
          ${!picked && f.from && f.to ? html`<p class="calendar-error" role="alert">${t('calendar.error')}</p>` : ''}
        </div>
      </div>
      <div class="calendar-actions">
        <button type="button" @click=${this._close}>${t('calendar.cancel')}</button>
        <button type="button" class="apply" ?disabled=${!picked} @click=${() => this._apply({ range, period, sampling })}>${t('calendar.apply')}</button>
      </div>
    `;
  }
}
