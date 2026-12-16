"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type RefreshResponse = {
  error?: string;
  message?: string;
};

export function IntradayPriceRefreshButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);

  async function refreshIntradayPrice() {
    setLoading(true);
    setStatus("");
    setFailed(false);

    try {
      const response = await fetch("/api/market/quote", { method: "POST" });
      const data = (await response.json()) as RefreshResponse;
      if (!response.ok) throw new Error(data.error || "取得最近成交價失敗。");

      setStatus(data.message || "最近成交價已更新。");
      router.refresh();
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : "取得最近成交價失敗。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full rounded-2xl border border-teal-400/15 bg-teal-400/5 p-4 sm:w-auto sm:max-w-xs">
      <button
        type="button"
        disabled={loading}
        onClick={refreshIntradayPrice}
        className="w-full rounded-xl bg-teal-300 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-teal-200 disabled:cursor-wait disabled:opacity-60"
      >
        {loading ? "取得最近成交價中…" : "手動更新最近成交價"}
      </button>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        使用證交所 MIS 的 trade.z 最近成交價，並顯示該筆行情的交易日期。
      </p>
      {status ? (
        <p className={`mt-2 text-xs font-semibold ${failed ? "text-rose-300" : "text-teal-300"}`} role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
