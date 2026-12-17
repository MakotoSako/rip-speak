import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY が設定されていません。" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const {
      mode = "single",
      imageDataUrl,
      imageDataUrl1,
      imageDataUrl2,
    } = body;

    if (mode === "single" && !imageDataUrl) {
      return NextResponse.json(
        { error: "画像が送信されていません。" },
        { status: 400 }
      );
    }

    if (mode === "compatibility" && (!imageDataUrl1 || !imageDataUrl2)) {
      return NextResponse.json(
        { error: "2人分の画像が揃っていません。" },
        { status: 400 }
      );
    }

    // 画像入力に対応した通常のGeminiモデルを選ぶ（tts / audio / imagen などを除外）
    let modelName = "gemini-2.5-flash";
    try {
      const modelsRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
      );
      if (modelsRes.ok) {
        const modelsData = await modelsRes.json();
        const found = (modelsData.models || []).find(
          (m: { name?: string; supportedGenerationMethods?: string[] }) => {
            const n = m.name || "";
            return (
              n.includes("gemini-2.5-flash") &&
              !n.includes("tts") &&
              !n.includes("audio") &&
              !n.includes("image") &&
              !n.includes("embedding") &&
              Array.isArray(m.supportedGenerationMethods) &&
              m.supportedGenerationMethods.includes("generateContent")
            );
          }
        );
        if (found?.name) {
          modelName = found.name.replace(/^models\//, "");
        }
      }
    } catch {
      // フォールバックの gemini-2.5-flash をそのまま使用
    }

    let parts: Array<
      | { text: string }
      | { inline_data: { mime_type: string; data: string } }
    > = [];

    if (mode === "compatibility") {
      const base64Data1 = imageDataUrl1.split(",")[1];
      const base64Data2 = imageDataUrl2.split(",")[1];

      const prompt = `あなたは明るく親しみやすいプロの「くちびる占い師」です。
2枚の画像に写っている2人の唇の形・厚み・口角・雰囲気などから、2人の相性占いを楽しくポジティブに診断してください。
もし唇がはっきり見えない場合でも、エラーにはせず、画像全体の優しい雰囲気から楽しく相性診断をしてください。

必ず以下のJSON形式のみで出力してください（余計な説明文やマークダウンは不要）：
{
  "pairTitle": "2人の相性を表すキャッチーなペア名（例：笑顔が連鎖するハッピー・ペア）",
  "compatibilityScore": 92,
  "summary": "2人の総合相性のまとめ（2文程度）",
  "chemistry": "2人の波長やケミストリー（2〜3文）",
  "advice": "もっと仲良くなるための具体的なアドバイス（2文程度）",
  "luckySpot": "2人におすすめのデートスポット（例：海沿いのカフェ）"
}`;

      parts = [
        { text: prompt },
        { inline_data: { mime_type: "image/jpeg", data: base64Data1 } },
        { inline_data: { mime_type: "image/jpeg", data: base64Data2 } },
      ];
    } else {
      const base64Data = imageDataUrl.split(",")[1];

      const prompt = `あなたは明るく親しみやすいプロの「くちびる占い師」です。
画像に写っている唇の形・厚み・口角・雰囲気などから、運勢と性格を楽しくポジティブに診断してください。
もし唇がはっきり見えない場合でも、エラーにはせず、画像全体の優しい雰囲気から楽しく診断をしてください。

必ず以下のJSON形式のみで出力してください（余計な説明文やマークダウンは不要）：
{
  "title": "その唇の特徴を表すキャッチーな通り名（例：情熱のロイヤル・リップ）",
  "score": 88,
  "summary": "全体的な運勢・印象のまとめ（2文程度）",
  "personality": "その特徴から導き出される基本性格・魅力（2〜3文）",
  "loveAdvice": "恋愛運アップのための具体的なアドバイス（2文程度）",
  "luckyItem": "ラッキーアイテム（例：ローズ系リップ）",
  "luckyColor": "ラッキーカラー（例：コーラルピンク）"
}`;

      parts = [
        { text: prompt },
        { inline_data: { mime_type: "image/jpeg", data: base64Data } },
      ];
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            response_mime_type: "application/json",
          },
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(JSON.stringify(data));
    }

    const rawText =
      data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const cleanText = rawText
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();
    const parsed = JSON.parse(cleanText);
    const result = Array.isArray(parsed) ? parsed[0] : parsed;

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "解析中にエラーが発生しました。";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}