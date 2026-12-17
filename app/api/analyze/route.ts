import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "APIキーが読み込まれていません。.env.localを確認してください。" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { mode = "single", imageDataUrl, imageDataUrl1, imageDataUrl2 } = body;

    if (mode === "single" && !imageDataUrl) {
      return NextResponse.json({ error: "画像がありません" }, { status: 400 });
    }
    if (mode === "compatibility" && (!imageDataUrl1 || !imageDataUrl2)) {
      return NextResponse.json({ error: "2人分の画像が揃っていません" }, { status: 400 });
    }

    const modelsRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    const modelsData = await modelsRes.json();

    if (!modelsData.models) {
      throw new Error("モデル一覧の取得に失敗しました: " + JSON.stringify(modelsData));
    }

    const availableModels: string[] = modelsData.models
      .filter(
        (m: { name: string; supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes("generateContent") &&
          !m.name.includes("tts") &&
          !m.name.includes("audio") &&
          !m.name.includes("embedding") &&
          !m.name.includes("imagen") &&
          !m.name.includes("veo")
      )
      .map((m: { name: string }) => m.name.replace("models/", ""));

    const targetModel =
      availableModels.find((name) => name === "gemini-3.5-flash-lite") ||
      availableModels.find((name) => name.includes("gemini-3.5-flash")) ||
      availableModels.find((name) => name.includes("gemini-3") && name.includes("flash")) ||
      availableModels.find((name) => name.includes("flash")) ||
      availableModels[0];

    let parts = [];

    if (mode === "compatibility") {
      const base64Data1 = imageDataUrl1.split(",")[1];
      const base64Data2 = imageDataUrl2.split(",")[1];

      const compatibilityPrompt = `
あなたは熟練の観相学（人相学）および唇占いの専門家です。
1枚目の画像（1人目）と、2枚目の画像（2人目）それぞれの「唇」の特徴（厚み・口角・輪郭・雰囲気など）を比較し、2人の相性を占ってください。
必ず以下のJSONオブジェクト1つだけを返してください（配列にはしないでください）。

{
  "pairTitle": "2人の相性を表すキャッチーなコンビ名（例：運命を引き寄せるゴールデン・ペア）",
  "compatibilityScore": 92,
  "lipComparison": "1人目と2人目の唇それぞれの特徴と、並んだときのバランス解説（2〜3文）",
  "loveCompatibility": "恋愛・パートナーとしての相性と惹かれ合うポイント（2〜3文）",
  "friendshipAndWork": "友人・仕事仲間としての相性と上手くいく秘訣（2〜3文）",
  "luckyAction": "2人の仲がさらに深まるラッキーアクション（1文）"
}
`;

      parts = [
        { inline_data: { mime_type: "image/jpeg", data: base64Data1 } },
        { inline_data: { mime_type: "image/jpeg", data: base64Data2 } },
        { text: compatibilityPrompt },
      ];
    } else {
      const base64Data = imageDataUrl.split(",")[1];

      const singlePrompt = `
あなたは熟練の観相学（人相学）および唇占いの専門家です。
添付された画像の「唇」の特徴（上唇と下唇の厚みのバランス、口角の上がり具合・下がり具合、輪郭のシャープさや丸み、ハリや縦ジワの質感、全体の雰囲気など）を丁寧に観察し、必ず以下のJSONオブジェクト1つだけを返してください（配列にはしないでください）。

{
  "title": "その唇の特徴を表すキャッチーな通り名（例：情熱のロイヤル・リップ）",
  "observedFeatures": "画像から読み取った実際の唇の特徴を1〜2文で具体的に記述",
  "personality": "その特徴から導き出される基本性格（2〜3文）",
  "successLuck": "今後の成功の可能性・仕事や目標達成の運勢（2〜3文）",
  "socialLuck": "対人運・コミュニケーションの傾向（2〜3文）",
  "score": 88
}
`;

      parts = [
        { inline_data: { mime_type: "image/jpeg", data: base64Data } },
        { text: singlePrompt },
      ];
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`,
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

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const cleanText = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanText);
    // AIが配列 [{...}] で返してきた場合でも先頭のオブジェクトを確実に取り出す
    const result = Array.isArray(parsed) ? parsed[0] : parsed;

    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error("AI解析エラー詳細:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}