import Groq from "groq-sdk";
import { NextRequest, NextResponse } from "next/server";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY ?? "" });

export async function POST(req: NextRequest) {
  try {
    const { word } = await req.json();

    if (!word) {
      return NextResponse.json({ error: "単語がありません" }, { status: 400 });
    }

    const prompt = `
あなたは英語学習アプリのAIです。
英単語「${word}」について、以下の項目を日本語で分かりやすく生成してください。

出力は必ず次のJSON形式のみで返してください。前置きや説明文、Markdown記法は一切不要です。

{
  "meaning": "意味(日本語で簡潔に)",
  "partOfSpeech": "この単語自体の品詞を1文字の略語で(動/名/形/副/前/接/代 のいずれか)",
  "example": "英語の例文",
  "exampleTranslation": "例文の日本語訳",
  "pronunciation": "発音記号(IPA表記のみ、例: /dɪˈraɪv/)",
  "derivatives": [
    {"word": "派生語1", "pos": "品詞の略語(動/名/形/副など)", "meaning": "5〜10文字程度の簡潔な意味"},
    {"word": "派生語2", "pos": "品詞の略語", "meaning": "5〜10文字程度の簡潔な意味"},
    {"word": "派生語3", "pos": "品詞の略語", "meaning": "5〜10文字程度の簡潔な意味"}
  ],
  "synonyms": ["類義語1", "類義語2"],
  "memoryTip": "覚え方のコツ(日本語)"
}

derivativesは3〜4個、実際に存在する派生語のみを挙げてください。
`;

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
    });

    const text = completion.choices[0]?.message?.content ?? "";

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "AIの応答を解析できませんでした" }, { status: 500 });
    }

    const data = JSON.parse(jsonMatch[0]);

    return NextResponse.json(data);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "AI生成に失敗しました" }, { status: 500 });
  }
}