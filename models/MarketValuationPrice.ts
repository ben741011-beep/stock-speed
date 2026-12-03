import { getStoredStockClosingPrice } from "@/models/StockClosingPrice";

export async function getStoredMarketValuationPrice(stockCode: string) {
  const closing = await getStoredStockClosingPrice(stockCode);
  if (closing) {
    return {
      stockCode: closing.stockCode,
      price: closing.close,
      priceType: "close" as const,
      quoteDate: closing.quoteDate,
      quoteAt: null,
      fetchedAt: closing.fetchedAt,
    };
  }
  return null;
}
