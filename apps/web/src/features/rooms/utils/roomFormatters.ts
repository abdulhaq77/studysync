const relativeTimeFormatter = new Intl.RelativeTimeFormat("en", {
  numeric: "auto",
});

/**
 * Format room activity using its actual updatedAt timestamp.
 */
export function formatRoomActivity(updatedAt: string): string {
  const timestamp = new Date(updatedAt).getTime();

  if (!Number.isFinite(timestamp)) {
    return "Recently updated";
  }

  const differenceInSeconds = (timestamp - Date.now()) / 1000;
  const absoluteDifference = Math.abs(differenceInSeconds);

  if (absoluteDifference < 60) {
    return relativeTimeFormatter.format(
      Math.round(differenceInSeconds),
      "seconds",
    );
  }

  if (absoluteDifference < 3600) {
    return relativeTimeFormatter.format(
      Math.round(differenceInSeconds / 60),
      "minutes",
    );
  }

  if (absoluteDifference < 86400) {
    return relativeTimeFormatter.format(
      Math.round(differenceInSeconds / 3600),
      "hours",
    );
  }

  return relativeTimeFormatter.format(
    Math.round(differenceInSeconds / 86400),
    "days",
  );
}
