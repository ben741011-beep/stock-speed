type TwseMisTrade = {
  z?: string;
  t?: string;
};

type TwseMisQuote = {
  c?: string;
  n?: string;
  d?: string;
  trade?: TwseMisTrade;
};

type TwseMisResponse = {
  msgArray?: TwseMisQuote[];
  rtcode?: string;
  rtmessage?: string;
};

function parseTradePrice(value?: string) {
  const price = Number(value?.replaceAll(",", ""));
  return Number.isFinite(price) && price > 0 ? price : null;
}

function parseTaipeiQuoteAt(date?: string, time?: string) {
  if (!date || !time || !/^\d{8}$/.test(date) || !/^\d{2}:\d{2}:\d{2}$/.test(time)) return null;

  const quoteDate = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
  const quoteAt = new Date(`${quoteDate}T${time}+08:00`);
  if (Number.isNaN(quoteAt.getTime())) return null;

  const taipeiParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(quoteAt);
  const part = (type: Intl.DateTimeFormatPartTypes) => taipeiParts.find((item) => item.type === type)?.value;
  const normalized = `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}`;
  return normalized === `${quoteDate}T${time}` ? { quoteAt, quoteDate, quoteTime: time } : null;
}

export function parseTwseMisTradeQuote(data: TwseMisResponse, symbol: string) {
  if (data.rtcode && data.rtcode !== "0000") {
    throw new Error(data.rtmessage || "證交所即時行情服務暫時無法使用。");
  }

  const quote = data.msgArray?.find((item) => item.c === symbol) ?? data.msgArray?.[0];
  const price = parseTradePrice(quote?.trade?.z);
  if (!price) throw new Error("證交所目前沒有可用的 trade.z 最近成交價。");

  const timestamp = parseTaipeiQuoteAt(quote?.d, quote?.trade?.t);
  if (!timestamp) throw new Error("證交所回傳的交易日期或成交時間格式不正確。");

  return {
    symbol,
    name: quote?.n || symbol,
    price,
    ...timestamp,
  } as const;
}

export async function fetchLatestTwseIntradayPrice(symbol = "00631L") {
  if (!/^[0-9A-Z]{4,10}$/.test(symbol)) throw new Error("股票代碼格式不正確。");

  const endpoint = new URL("https://mis.twse.com.tw/stock/api/getStockInfo.jsp");
  endpoint.searchParams.set("ex_ch", `tse_${symbol}.tw`);
  endpoint.searchParams.set("json", "1");
  endpoint.searchParams.set("delay", "0");

  const response = await fetch(endpoint, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`證交所即時行情服務回傳 ${response.status}。`);

  const data = await response.json() as TwseMisResponse;
  return parseTwseMisTradeQuote(data, symbol);
}
