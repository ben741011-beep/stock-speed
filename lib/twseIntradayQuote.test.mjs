import assert from "node:assert/strict";
import test from "node:test";
import { parseTwseMisTradeQuote } from "./twseIntradayQuote.ts";

test("只使用 trade.z 並保留台北交易日期與時間", () => {
  const quote = parseTwseMisTradeQuote({
    rtcode: "0000",
    msgArray: [{
      c: "00631L",
      n: "元大台灣50正2",
      d: "20261216",
      trade: { z: "21.15", t: "13:24:08" },
    }],
  }, "00631L");

  assert.equal(quote.price, 21.15);
  assert.equal(quote.quoteDate, "2026-12-16");
  assert.equal(quote.quoteTime, "13:24:08");
  assert.equal(quote.quoteAt.toISOString(), "2026-12-16T05:24:08.000Z");
});

test("trade.z 缺少時不會改用其他價格欄位", () => {
  assert.throws(
    () => parseTwseMisTradeQuote({
      rtcode: "0000",
      msgArray: [{ c: "00631L", d: "20261216", trade: { t: "13:24:08" } }],
    }, "00631L"),
    /trade\.z/,
  );
});

test("拒絕不合法的交易日期", () => {
  assert.throws(
    () => parseTwseMisTradeQuote({
      rtcode: "0000",
      msgArray: [{ c: "00631L", d: "20260231", trade: { z: "21.15", t: "13:24:08" } }],
    }, "00631L"),
    /交易日期/,
  );
});
