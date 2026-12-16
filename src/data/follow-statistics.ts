import { Connection } from 'home-assistant-js-websocket';
import { log } from '../utils/utils';

// Home Assistant fires its events just before it saves the statistics: how long to wait before asking for them, in ms
export const STATISTICS_SAVED_AFTER = 1000;

/**
 * Tells each time Home Assistant has new statistics: every 5 minutes, `hourly` when the hourly ones are new too (those
 * by day, week and month are made from them). After a lost connection, both may be new. Gives what stops it.
 */
export function followStatistics(connection: Connection, onNew: (hourly: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hourly = false;
  const soon = (isHourly: boolean) => {
    hourly ||= isHourly;
    timer ??= setTimeout(() => {
      const both = hourly;
      timer = undefined;
      hourly = false;
      onNew(both);
    }, STATISTICS_SAVED_AFTER);
  };
  const back = () => soon(true);
  connection.addEventListener('ready', back);
  const subscriptions = [
    connection.subscribeEvents(() => soon(false), 'recorder_5min_statistics_generated'),
    connection.subscribeEvents(() => soon(true), 'recorder_hourly_statistics_generated'),
  ];
  subscriptions.forEach((subscription) => subscription.catch(log));
  return () => {
    clearTimeout(timer);
    connection.removeEventListener('ready', back);
    // Without a connection, there is nothing left to stop
    subscriptions.forEach((subscription) => subscription.then((unsubscribe) => unsubscribe()).catch(() => undefined));
  };
}
