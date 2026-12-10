
type AIJob =
  | "run-nightly"
  | "predict-sales"
  | "calculate-bom"
  | "commodity-prices"
  | "culinary-trends"
  | "executive-summary";

export async function callAI(job: AIJob) {
  const baseUrl = process.env.AI_BASE_URL?.replace(/\/+$/, "");
  if (!baseUrl) throw new Error("AI_BASE_URL belum diisi");

  const apiKey = process.env.AI_API_KEY;

  const res = await fetch(`${baseUrl}/api/v1/ai/${job}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { "X-API-Key": apiKey } : {}),
    },
    body: "{}",
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) throw new Error(`Service AI gagal: ${res.status}`);

  return res.json();
}