import { useSyncExternalStore } from "react";
import { formatTimestampMs, shortenDate } from "../utils/format";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

type Props = { seconds: number | null | undefined; dateOnly?: boolean }
  | { milliseconds: number | string | null | undefined; dateOnly?: boolean };

export default function LocalTime(props: Props) {
  // React uses the server snapshot during hydration, then the browser's time zone.
  const local = useSyncExternalStore(subscribe, client, server);
  const timestamp = "seconds" in props
    ? props.seconds == null ? null : props.seconds * 1000
    : props.milliseconds;
  if (timestamp == null) return null;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  const timeZone = local ? undefined : "UTC";
  return <time dateTime={date.toISOString()}>{props.dateOnly
    ? shortenDate(date.getTime() / 1000, timeZone)
    : formatTimestampMs(date.getTime(), timeZone)}</time>;
}
