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
    const leave = [joinSync('t2', a), joinSync('t2', b)];
    syncSend('t2', a, 'zoom', { min: 1, max: 2 });
    // b zoomed by a: its own zoom event sends the same window
    syncSend('t2', b, 'zoom', { min: 1, max: 2 });
    expect(a.zoom).not.toHaveBeenCalled();
    expect(b.zoom).toHaveBeenCalledTimes(1);
    syncSend('t2', b, 'zoom', undefined);
    expect(a.zoom).toHaveBeenCalledWith(undefined);
    // each kind on its own
    syncSend('t2', a, 'range', { preset: 'day', shift: 0 });
    syncSend('t2', a, 'hover', 5);
    expect(b.range).toHaveBeenCalledWith({ preset: 'day', shift: 0 });
    expect(b.hover).toHaveBeenCalledWith(5);
    leave.forEach((l) => l());
  });

  it('sends nothing from a card while it applies what another sent', () => {
    const [a, b] = [member(), member()];
    // b picks the preset, which first sends shift 0, then moves: neither goes back to a
    b.range.mockImplementation(() => {
      syncSend('t3', b, 'range', { preset: 'day', shift: 0 });
      syncSend('t3', b, 'range', { preset: 'day', shift: -2 });
    });
    const leave = [joinSync('t3', a), joinSync('t3', b)];
    syncSend('t3', a, 'range', { preset: 'day', shift: -2 });
    expect(a.range).not.toHaveBeenCalled();
    // once applied, b sends again
    syncSend('t3', b, 'hover', 3);
    expect(a.hover).toHaveBeenCalledWith(3);
    leave.forEach((l) => l());
  });

  it('forgets a card that left', () => {
    const [a, b] = [member(), member()];
    const leaveA = joinSync('t4', a);
    const leaveB = joinSync('t4', b);
    leaveB();
    syncSend('t4', a, 'hover', 1);
    expect(b.hover).not.toHaveBeenCalled();
    leaveA();
  });

  it('gives a card joining the group its last range and zoom, not the hover, and sends nothing back', () => {
    const [a, b] = [member(), member()];
    const leaveA = joinSync('late', a);
    syncSend('late', a, 'range', { preset: 'today', shift: -1 });
    syncSend('late', a, 'zoom', { min: 1, max: 2 });
    syncSend('late', a, 'hover', 5);
    // a card that joins sends its own range while it applies the group's
    b.range.mockImplementation(() => syncSend('late', b, 'range', { preset: 'week', shift: 0 }));
    const leaveB = joinSync('late', b);
    expect(b.range).toHaveBeenCalledWith({ preset: 'today', shift: -1 });
    expect(b.zoom).toHaveBeenCalledWith({ min: 1, max: 2 });
    expect(b.hover).not.toHaveBeenCalled();
    expect(a.range).not.toHaveBeenCalled();
    leaveB();
    // also once every card left, eg. back from another view
    leaveA();
    const c = member();
    const leaveC = joinSync('late', c);
    expect(c.range).toHaveBeenCalledWith({ preset: 'today', shift: -1 });
    leaveC();
  });

  it('does not give a reset zoom to a card joining', () => {
    const [a, b] = [member(), member()];
    const leave = [joinSync('reset', a)];
    syncSend('reset', a, 'zoom', { min: 1, max: 2 });
    syncSend('reset', a, 'zoom', undefined);
    leave.push(joinSync('reset', b));
    expect(b.zoom).not.toHaveBeenCalled();
    leave.forEach((l) => l());
  });

  it('does not reset the zoom of a group that has none', () => {
    const [a, b] = [member(), member()];
    const leave = [joinSync('unzoomed', a), joinSync('unzoomed', b)];
    syncSend('unzoomed', a, 'zoom', undefined);
    expect(b.zoom).not.toHaveBeenCalled();
    leave.forEach((l) => l());
  });

  it('a follower takes the range and zoom of the others, and sends only its hover', () => {
    const [main, follower, other] = [member(), member(), member()];
    const leave = [joinSync('f', main), joinSync('f', follower, true), joinSync('f', other, true)];
    syncSend('f', follower, 'range', { preset: 'week', shift: 0 });
    syncSend('f', follower, 'zoom', { min: 1, max: 2 });
    expect(main.range).not.toHaveBeenCalled();
    expect(other.range).not.toHaveBeenCalled();
    expect(main.zoom).not.toHaveBeenCalled();
    syncSend('f', follower, 'hover', 7);
    expect(main.hover).toHaveBeenCalledWith(7);
    expect(other.hover).toHaveBeenCalledWith(7);
    syncSend('f', main, 'range', { preset: 'week', shift: 0 });
    expect(follower.range).toHaveBeenCalledWith({ preset: 'week', shift: 0 });
    leave.forEach((l) => l());
  });

  it('with a range bar, the charts share their zoom, followers too, but a follower still keeps its range', () => {
    const [bar, follower, other, chart] = [member(), member(), member(), member()];
    const leave = [joinSync('bar', follower, true), joinSync('bar', other, true), joinSync('bar', chart)];
    const leaveBar = joinSync('bar', bar, false, undefined, true);
    syncSend('bar', follower, 'zoom', { min: 1, max: 2 });
    expect(other.zoom).toHaveBeenCalledWith({ min: 1, max: 2 });
    expect(chart.zoom).toHaveBeenCalledWith({ min: 1, max: 2 });
    syncSend('bar', other, 'zoom', undefined);
    expect(follower.zoom).toHaveBeenCalledWith(undefined);
    syncSend('bar', follower, 'range', { preset: 'week', shift: 0 });
    expect(other.range).not.toHaveBeenCalled();
    expect(bar.range).not.toHaveBeenCalled();
    // without the bar, they keep it again
    leaveBar();
    syncSend('bar', follower, 'zoom', { min: 3, max: 4 });
    expect(other.zoom).toHaveBeenCalledTimes(1);
    leave.forEach((l) => l());
  });

  it('gives the range of the first main card that joins to the followers, also those already there', () => {
    const [follower, main, second] = [member(), member(), member()];
    const leave = [joinSync('start', follower, true)];
    leave.push(joinSync('start', main, false, { preset: 'today', shift: 0 }));
    expect(follower.range).toHaveBeenCalledWith({ preset: 'today', shift: 0 });
    // the group has a range now: the next card takes it instead of giving its own
    leave.push(joinSync('start', second, false, { preset: 'week', shift: 0 }));
    expect(second.range).toHaveBeenCalledWith({ preset: 'today', shift: 0 });
    expect(follower.range).toHaveBeenCalledTimes(1);
    expect(main.range).not.toHaveBeenCalled();
    leave.forEach((l) => l());
  });

  it('keeps telling the others when one of them throws', () => {
    const [a, b, c] = [member(), member(), member()];
    b.hover.mockImplementation(() => {
      throw new Error('boom');
    });
    const leave = [joinSync('t8', a), joinSync('t8', b), joinSync('t8', c)];
    syncSend('t8', a, 'hover', 1);
    expect(c.hover).toHaveBeenCalledWith(1);
    leave.forEach((l) => l());
  });
});
