import { describe, expect, it, vi } from 'vitest';
import { joinSync, syncSend, SyncMember } from './sync';

const member = () => ({
  hover: vi.fn<SyncMember['hover']>(),
  range: vi.fn<SyncMember['range']>(),
  zoom: vi.fn<SyncMember['zoom']>(),
});

describe('sync', () => {
  it('tells the other cards of the group, not the one that sent it nor other groups', () => {
    const [a, b, c, other] = [member(), member(), member(), member()];
    const leave = [joinSync('g1', a), joinSync('g1', b), joinSync('g1', c), joinSync('g2', other)];
    syncSend('g1', a, 'hover', 1000);
    expect(a.hover).not.toHaveBeenCalled();
    expect(b.hover).toHaveBeenCalledWith(1000);
    expect(c.hover).toHaveBeenCalledWith(1000);
    expect(other.hover).not.toHaveBeenCalled();
    leave.forEach((l) => l());
  });

  it('does not send again what the group got last, so cards applying it do not bounce it back', () => {
    const [a, b] = [member(), member()];
    const leave = [joinSync('g', a), joinSync('g', b)];
    syncSend('g', a, 'zoom', { min: 1, max: 2 });
    // b zoomed by a: its own zoom event sends the same window
    syncSend('g', b, 'zoom', { min: 1, max: 2 });
    expect(a.zoom).not.toHaveBeenCalled();
    expect(b.zoom).toHaveBeenCalledTimes(1);
    syncSend('g', b, 'zoom', undefined);
    expect(a.zoom).toHaveBeenCalledWith(undefined);
    // each kind on its own
    syncSend('g', a, 'range', { preset: 'day', shift: 0 });
    syncSend('g', a, 'hover', 5);
    expect(b.range).toHaveBeenCalledWith({ preset: 'day', shift: 0 });
    expect(b.hover).toHaveBeenCalledWith(5);
    leave.forEach((l) => l());
  });

  it('sends nothing from a card while it applies what another sent', () => {
    const [a, b] = [member(), member()];
    // b picks the preset, which first sends shift 0, then moves: neither goes back to a
    b.range.mockImplementation(() => {
      syncSend('g', b, 'range', { preset: 'day', shift: 0 });
      syncSend('g', b, 'range', { preset: 'day', shift: -2 });
    });
    const leave = [joinSync('g', a), joinSync('g', b)];
    syncSend('g', a, 'range', { preset: 'day', shift: -2 });
    expect(a.range).not.toHaveBeenCalled();
    // once applied, b sends again
    syncSend('g', b, 'hover', 3);
    expect(a.hover).toHaveBeenCalledWith(3);
    leave.forEach((l) => l());
  });

  it('forgets a card that left, and the group once empty', () => {
    const [a, b] = [member(), member()];
    const leaveA = joinSync('g', a);
    const leaveB = joinSync('g', b);
    leaveB();
    syncSend('g', a, 'hover', 1);
    expect(b.hover).not.toHaveBeenCalled();
    leaveA();
    // a new group of the same name starts afresh: the last value is gone
    const [c, d] = [member(), member()];
    const leave = [joinSync('g', c), joinSync('g', d)];
    syncSend('g', c, 'hover', 1);
    expect(d.hover).toHaveBeenCalledWith(1);
    leave.forEach((l) => l());
  });

  it('keeps telling the others when one of them throws', () => {
    const [a, b, c] = [member(), member(), member()];
    b.hover.mockImplementation(() => {
      throw new Error('boom');
    });
    const leave = [joinSync('g', a), joinSync('g', b), joinSync('g', c)];
    syncSend('g', a, 'hover', 1);
    expect(c.hover).toHaveBeenCalledWith(1);
    leave.forEach((l) => l());
  });
});
