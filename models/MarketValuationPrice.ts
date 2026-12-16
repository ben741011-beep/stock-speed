import { getStoredStockIntradayPrice } from "@/models/StockIntradayPrice";

export async function getStoredMarketValuationPrice(stockCode: string) {
  const intraday = await getStoredStockIntradayPrice(stockCode);
  if (intraday) {
    const quoteAt = new Date(intraday.quoteAt);
    const dateParts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(quoteAt);
    const part = (type: Intl.DateTimeFormatPartTypes) => dateParts.find((item) => item.type === type)?.value ?? "";
    const quoteDate = `${part("year")}-${part("month")}-${part("day")}`;

    return {
      stockCode: intraday.stockCode,
      price: intraday.price,
      priceType: "intraday" as const,
      quoteDate,
      quoteAt: intraday.quoteAt,
      fetchedAt: intraday.fetchedAt,
    };
  }
  return null;
}
