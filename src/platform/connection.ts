interface NetworkInformation {
  type?: string;
}

/** null when the browser does not tell, as in Safari and most desktop browsers. */
export function isCellular(): boolean | null {
  const { connection } = navigator as Navigator & { connection?: NetworkInformation };
  return connection?.type ? connection.type === 'cellular' : null;
}
