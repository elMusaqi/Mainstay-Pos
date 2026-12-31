export interface ParsedTableQR {
  table: string;
  session?: string;
  rawText: string;
}

export function parseTableQR(rawText: string): ParsedTableQR | null {
  if (!rawText || typeof rawText !== 'string') return null;

  const trimmed = rawText.trim();

  // 1. Try URL parsing
  try {
    // If it's a URL or contains query parameters
    let urlString = trimmed;
    if (!urlString.startsWith('http://') && !urlString.startsWith('https://')) {
      if (urlString.startsWith('?') || urlString.startsWith('/')) {
        urlString = `https://mainstaydrink.local${urlString}`;
      } else if (urlString.includes('table=')) {
        urlString = `https://mainstaydrink.local/?${urlString}`;
      }
    }

    if (urlString.startsWith('http://') || urlString.startsWith('https://')) {
      const parsedUrl = new URL(urlString);
      const tableParam = parsedUrl.searchParams.get('table');
      const sessionParam = parsedUrl.searchParams.get('session');

      if (tableParam) {
        return {
          table: decodeURIComponent(tableParam).trim(),
          session: sessionParam ? decodeURIComponent(sessionParam).trim() : undefined,
          rawText: trimmed
        };
      }
    }
  } catch (err) {
    // Not a valid URL, continue to next parsers
  }

  // 2. Try JSON parsing
  try {
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const json = JSON.parse(trimmed);
      const table = json.table || json.tableNumber || json.meja || json.tableName;
      const session = json.session || json.sessionId || json.tableSessionId;
      if (table && typeof table === 'string') {
        return {
          table: table.trim(),
          session: session && typeof session === 'string' ? session.trim() : undefined,
          rawText: trimmed
        };
      }
    }
  } catch (err) {
    // Not JSON
  }

  // 3. Try key-value pattern (e.g. "table=Meja 01&session=SES-123" or "table: Meja 02, session: SES-456")
  const tableMatch = trimmed.match(/(?:table|meja)[=: ]+([^&,;\n]+)/i);
  if (tableMatch && tableMatch[1]) {
    const sessionMatch = trimmed.match(/(?:session|sesi)[=: ]+([^&,;\n]+)/i);
    return {
      table: tableMatch[1].trim(),
      session: sessionMatch && sessionMatch[1] ? sessionMatch[1].trim() : undefined,
      rawText: trimmed
    };
  }

  // 4. Try direct table name matching (e.g. "Meja 01", "Meja VIP", "Outdoor 02", "Bar Counter")
  const directTablePattern = /^(Meja\s+\d+|Meja\s+VIP|Outdoor\s+\d+|Bar\s+Counter|VIP\s+\d+|Table\s+\d+)$/i;
  if (directTablePattern.test(trimmed)) {
    return {
      table: trimmed,
      rawText: trimmed
    };
  }

  // 5. If it starts with "Meja" or "Table"
  if (/^(?:meja|table)\b/i.test(trimmed)) {
    return {
      table: trimmed,
      rawText: trimmed
    };
  }

  return null;
}
