import { NextResponse } from "next/server";

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asStringList(value: unknown): string[] {
  return asArray(value).filter(
    (item): item is string => typeof item === "string",
  );
}

export async function GET() {
  const baseUrl = process.env.AI_BASE_URL?.replace(/\/+$/, "");

  if (!baseUrl) {
    return NextResponse.json(
      {
        success: false,
        message: "Konfigurasi AI_BASE_URL belum tersedia.",
      },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(
      `${baseUrl}/api/v1/ai/market-trends/cache`,
      {
        method: "GET",
        cache: "no-store",
        headers: process.env.AI_API_KEY
          ? { "X-API-Key": process.env.AI_API_KEY }
          : undefined,
        signal: AbortSignal.timeout(20_000),
      },
    );

    const result = (await response.json().catch(() => null)) as
      | JsonObject
      | null;

    if (!response.ok || !result?.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Gagal mengambil data cache dari AI Service.",
          error: {
            message: `AI Service mengembalikan HTTP ${response.status}.`,
          },
        },
        { status: 502 },
      );
    }

    const root = asObject(result.data);
    const priceCache = asObject(root.commodityPrices);
    const trendCache = asObject(root.culinaryTrends);
    const summaryCache = asObject(root.executiveSummary);

    const priceReport = asObject(priceCache.payload);
    const trendReport = asObject(trendCache.payload);
    const summaryReport = asObject(summaryCache.payload);

    const priceDate = asString(
      priceReport.tanggal,
      asString(priceReport.generated_at),
    );

    const trendDate = asString(
      trendReport.tanggal,
      asString(trendReport.generated_at),
    );

    const commodities = asArray(priceReport.komoditas).map((item) => {
      const commodity = asObject(item);
      const sources = asStringList(commodity.sumber_berita);

      return {
        name: asString(commodity.nama_komoditas, "Komoditas"),
        type: "commodity" as const,
        date: priceDate,
        region: asString(root.wilayah, asString(priceReport.wilayah)),
        price: asNumber(commodity.harga_per_kg),
        changePercentage: asNumber(commodity.persentase_perubahan),
        source: sources.length
          ? sources.join(", ")
          : "Sumber tidak dicantumkan",
      };
    });

    const foodTrends = asArray(trendReport.tren).map((item) => {
      const trend = asObject(item);

      return {
        name: asString(trend.nama_tren, "Tren kuliner"),
        type: "food_trend" as const,
        date: trendDate,
        payload: {
          description: asString(trend.deskripsi),
          recommendation: asString(trend.saran_aksi),
          category: asString(trend.kategori, "lainnya"),
          popularity: asString(trend.tingkat_popularitas),
          relevance: asString(trend.relevansi_bakso_lintang),
          keywords: asStringList(trend.kata_kunci),
          sources: asStringList(trend.sumber_berita),
        },
      };
    });

    const recommendations = asArray(summaryReport.rekomendasi).map(asObject);

    const executiveSummary = {
      headline: asString(
        recommendations[0]?.judul,
        "Ringkasan Eksekutif",
      ),
      content: asString(summaryReport.ringkasan_eksekutif),
      actionItems: recommendations
        .map((item) => asString(item.aksi))
        .filter(Boolean),
      generatedAt: asString(
        summaryReport.generated_at,
        asString(summaryCache.cachedAt),
      ),
    };

    const aiMeta = asObject(result.meta);

    return NextResponse.json({
      success: true,
      message: "Data Radar Tren berhasil diambil.",
      data: {
        commodities,
        foodTrends,
        executiveSummary,
      },
      meta: {
        timestamp: new Date().toISOString(),
        isFallback: aiMeta.isFallback === true,
        ...(typeof aiMeta.isFallback === "boolean" &&
        aiMeta.isFallback === true
          ? {
              fallbackReason:
                "Data Radar Tren dibaca dari cache AI yang tersimpan.",
            }
          : {}),
      },
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return NextResponse.json(
      {
        success: false,
        message: isTimeout
          ? "AI Service membutuhkan waktu terlalu lama."
          : "Tidak dapat terhubung ke AI Service.",
        error: {
          message:
            error instanceof Error ? error.message : "Kesalahan tidak diketahui.",
        },
      },
      { status: isTimeout ? 504 : 502 },
    );
  }
}
