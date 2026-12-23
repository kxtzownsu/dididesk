import type { ProbeReport } from "./report.ts";

export type Reception = {
  received: number;
  decoded: number;
  packetsLost: number;
  hostFrameRates: number[];
};

export type Losses = {
  notSentByHost: number;
  lostInNetwork: number;
  lostInDecoder: number;
  notPainted: number;
  callbacksSkipped: number;
  packetsLost: number;
};

const missing = (expected: number, arrived: number) => Math.max(0, Math.round(expected - arrived));

export function attributeLosses(report: ProbeReport, before: Reception, after: Reception): Losses {
  const rates = after.hostFrameRates.slice(before.hostFrameRates.length);
  if (rates.length === 0) throw new Error("the host sent no statistics during the measurement");
  const sent = (rates.reduce((sum, rate) => sum + rate, 0) / rates.length) * report.seconds;
  const received = after.received - before.received;
  const decoded = after.decoded - before.decoded;
  return {
    notSentByHost: missing(report.scheduled, sent),
    lostInNetwork: missing(sent, received),
    lostInDecoder: missing(received, decoded),
    notPainted: missing(decoded, report.painted),
    callbacksSkipped: report.missedCallbacks,
    packetsLost: after.packetsLost - before.packetsLost,
  };
}

export function describeLosses(losses: Losses): string {
  return [
    `lost       host did not send ${losses.notSentByHost}, network ${losses.lostInNetwork} (${losses.packetsLost} packets), decoder ${losses.lostInDecoder}, decoded but not painted ${losses.notPainted}`,
    `callbacks  Chrome skipped ${losses.callbacksSkipped} for frames it did paint`,
  ].join("\n");
}
