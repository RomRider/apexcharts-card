import { noChange } from 'lit';
import { AttributePart, directive, Directive, DirectiveParameters } from 'lit/directive.js';
import { fireEvent } from './fire-event';
import { deepEqual } from '../utils/deep-equal';
import { ActionHandlerOptions } from '../types/types';

const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

interface ActionHandler extends HTMLElement {
  holdTime: number;
  bind(element: Element, options?: ActionHandlerOptions): void;
  startAnimation(x: number, y: number): void;
  stopAnimation(): void;
}
interface ActionHandlerElement extends HTMLElement {
  actionHandler?: {
    options: ActionHandlerOptions;
    start?: (ev: Event) => void;
    end?: (ev: Event) => void;
    handleEnter?: (ev: KeyboardEvent) => void;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'apexcharts-card-action-handler': ActionHandler;
  }
}

class ActionHandler extends HTMLElement implements ActionHandler {
  public holdTime = 500;

  protected timer?: number;

  protected held = false;

  private cancelled = false;

  private dblClickTimeout?: number;

  public connectedCallback() {
    // Same hold indicator as Home Assistant's own action handler: a circle that grows under the pointer
    Object.assign(this.style, {
      position: 'fixed',
      width: isTouch ? '100px' : '50px',
      height: isTouch ? '100px' : '50px',
      transform: 'translate(-50%, -50%) scale(0)',
      pointerEvents: 'none',
      zIndex: '999',
      background: 'var(--primary-color)',
      opacity: '0.2',
      borderRadius: '50%',
      transition: 'transform 180ms ease-in-out',
    });

    ['touchcancel', 'mouseout', 'mouseup', 'touchmove', 'mousewheel', 'wheel', 'scroll'].forEach((ev) => {
      document.addEventListener(
        ev,
        () => {
          this.cancelled = true;
          if (this.timer) {
            this.stopAnimation();
            clearTimeout(this.timer);
            this.timer = undefined;
          }
        },
        { passive: true },
      );
    });
  }

  public bind(element: ActionHandlerElement, options: ActionHandlerOptions = {}) {
    if (element.actionHandler && deepEqual(options, element.actionHandler.options)) {
      return;
    }

    if (element.actionHandler) {
      const { start, end, handleEnter } = element.actionHandler;
      if (start) {
        element.removeEventListener('touchstart', start);
        element.removeEventListener('mousedown', start);
      }
      if (end) {
        element.removeEventListener('touchend', end);
        element.removeEventListener('touchcancel', end);
        element.removeEventListener('click', end);
      }
      if (handleEnter) element.removeEventListener('keyup', handleEnter);
    } else {
      // A long press opens no context menu
      element.addEventListener('contextmenu', (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      // Space acts on a focused element, as on a button: it doesn't scroll the page too
      element.addEventListener('keydown', (ev: Event) => {
        if ((ev as KeyboardEvent).key === ' ') ev.preventDefault();
      });
    }

    element.actionHandler = { options };

    if (options.disabled) {
      return;
    }

    element.actionHandler.start = (ev: Event) => {
      this.cancelled = false;
      const { clientX: x, clientY: y } = (ev as TouchEvent).touches?.[0] ?? (ev as MouseEvent);

      if (options.hasHold) {
        this.held = false;
        this.timer = window.setTimeout(() => {
          this.startAnimation(x, y);
          this.held = true;
        }, this.holdTime);
      }
    };

    element.actionHandler.end = (ev: Event) => {
      // Don't respond when moved or scrolled while touch
      if (['touchend', 'touchcancel'].includes(ev.type) && this.cancelled) {
        return;
      }
      const target = ev.target as HTMLElement;
      // Prevent mouse event if touch event
      if (ev.cancelable) {
        ev.preventDefault();
      }
      if (options.hasHold) {
        clearTimeout(this.timer);
        this.stopAnimation();
        this.timer = undefined;
      }
      if (options.hasHold && this.held) {
        fireEvent(target, 'action', { action: 'hold' });
      } else if (options.hasDoubleClick) {
        if ((ev.type === 'click' && (ev as MouseEvent).detail < 2) || !this.dblClickTimeout) {
          this.dblClickTimeout = window.setTimeout(() => {
            this.dblClickTimeout = undefined;
            fireEvent(target, 'action', { action: 'tap' });
          }, 250);
        } else {
          clearTimeout(this.dblClickTimeout);
          this.dblClickTimeout = undefined;
          fireEvent(target, 'action', { action: 'double_tap' });
        }
      } else {
        fireEvent(target, 'action', { action: 'tap' });
      }
    };

    element.actionHandler.handleEnter = (ev: KeyboardEvent) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') {
        return;
      }
      // Not the hold of the mouse before
      this.held = false;
      (ev.currentTarget as ActionHandlerElement).actionHandler?.end?.(ev);
    };

    element.addEventListener('touchstart', element.actionHandler.start, {
      passive: true,
    });
    element.addEventListener('touchend', element.actionHandler.end);
    element.addEventListener('touchcancel', element.actionHandler.end);

    element.addEventListener('mousedown', element.actionHandler.start, {
      passive: true,
    });
    element.addEventListener('click', element.actionHandler.end);

    element.addEventListener('keyup', element.actionHandler.handleEnter);
  }

  public startAnimation(x: number, y: number) {
    Object.assign(this.style, {
      left: `${x}px`,
      top: `${y}px`,
      transform: 'translate(-50%, -50%) scale(1)',
    });
  }

  public stopAnimation() {
    Object.assign(this.style, {
      left: null,
      top: null,
      transform: 'translate(-50%, -50%) scale(0)',
    });
  }
}

customElements.define('apexcharts-card-action-handler', ActionHandler);

// The one hold indicator of the page, shared by every card
const getActionHandler = (): ActionHandler =>
  document.body.querySelector('apexcharts-card-action-handler') ??
  document.body.appendChild(document.createElement('apexcharts-card-action-handler'));

// The same circle for a hold that isn't an action (the chart's hold to zoom)
export const showHoldIndicator = (x: number, y: number) => getActionHandler().startAnimation(x, y);
export const hideHoldIndicator = () => getActionHandler().stopAnimation();

export const actionHandler = directive(
  class extends Directive {
    update(part: AttributePart, [options]: DirectiveParameters<this>) {
      getActionHandler().bind(part.element as ActionHandlerElement, options);
      return noChange;
    }

    // Never called: its parameters give the directive's (DirectiveParameters)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    render(_options?: ActionHandlerOptions) {}
  },
);
