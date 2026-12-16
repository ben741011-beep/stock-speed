import { NextResponse } from "next/server";
import { requireAppOwner } from "@/lib/app-owner-api";
import { getPositionAccounting } from "@/lib/positionAccounting";
import { calculateNetMarketValue } from "@/lib/trading";
import { connectToDatabase } from "@/lib/mongodb";
import { fetchLatestTwseIntradayPrice } from "@/lib/twseIntradayQuote";
import { ExposureRecordModel } from "@/models/ExposureRecord";
import { upsertStockIntradayPrice } from "@/models/StockIntradayPrice";
import { getStoredMarketValuationPrice } from "@/models/MarketValuationPrice";

const STOCK_CODE = "00631L";

async function buildQuoteResponse(userId: string, quote: NonNullable<Awaited<ReturnType<typeof getStoredMarketValuationPrice>>>) {
  const record = await ExposureRecordModel.findOne({ userId }).sort({ updatedAt: -1 });
  if (!record) return NextResponse.json({ error: "請先完成起始資金設定。" }, { status: 404 });

  const accounting = await getPositionAccounting(record, userId);
  const valuation = calculateNetMarketValue(accounting.holdingShares * quote.price);
  const actualPortfolioValue = valuation.netMarketValue + accounting.cash;
  const unrealizedProfitLoss = valuation.netMarketValue - accounting.costBasis;

  return NextResponse.json({
    ...quote,
    symbol: quote.stockCode,
    name: quote.stockCode,
    priceSource: "database",
    holdingShares: accounting.holdingShares,
    grossMarketValue: valuation.grossMarketValue,
    estimatedSellFee: valuation.estimatedSellFee,
    estimatedSellTax: valuation.estimatedSellTax,
    actualStockValue: valuation.netMarketValue,
    costBasis: accounting.costBasis,
    cash: accounting.cash,
    actualPortfolioValue,
    unrealizedProfitLoss,
    realizedProfitLoss: accounting.realizedProfitLoss,
    totalProfitLoss: accounting.realizedProfitLoss + unrealizedProfitLoss,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const auth = await requireAppOwner();
  if (auth.response) return auth.response;

  try {
    await connectToDatabase();
    const quote = await getStoredMarketValuationPrice(STOCK_CODE);
    if (!quote) return NextResponse.json({ error: "尚未儲存盤中成交價，請先手動更新最近成交價。" }, { status: 404 });
    return await buildQuoteResponse(auth.user.id, quote);
  } catch (error) {
    console.error("Failed to read stored market quote", error);
    return NextResponse.json({ error: "無法讀取已儲存的價格。" }, { status: 500 });
  }
}

export async function POST() {
  const auth = await requireAppOwner();
  if (auth.response) return auth.response;

  try {
    await connectToDatabase();
    const fetched = await fetchLatestTwseIntradayPrice(STOCK_CODE);
    const write = await upsertStockIntradayPrice({
      stockCode: fetched.symbol,
      price: fetched.price,
      quoteAt: fetched.quoteAt,
    });

    return NextResponse.json({
      message: `${fetched.quoteDate} ${fetched.quoteTime} 最近成交價 NT$ ${write.quote.price.toFixed(2)} ${write.modifiedCount + write.upsertedCount > 0 ? "已儲存。" : "已是資料庫中的最新價格。"}`,
      quote: write.quote,
      write: {
        matchedCount: write.matchedCount,
        modifiedCount: write.modifiedCount,
        upsertedCount: write.upsertedCount,
      },
    });
  } catch (error) {
    console.error("Failed to refresh intraday market quote", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "無法更新最近成交價。" }, { status: 502 });
  }
}
