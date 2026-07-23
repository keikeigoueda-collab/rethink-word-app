import Groq from "groq-sdk";
import { NextRequest, NextResponse } from "next/server";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY ?? "" });

export async function POST(req: NextRequest) {
    try {
        const { word, meaning, example } = await req.json();

        if (!word) {
            return NextResponse.json({ error: "単語がありません" }, { status: 400 });
        }

        const prompt = `
あなたは英語学習アプリのAIです。
英単語「${word}」(意味: ${meaning || "不明"}、例文: ${example || "なし"})について、
その単語の理解度を試す4択クイズを1問作ってください。

【重要なルール】
- 必ず英文の穴埋め形式にしてください
- sentenceEnには、対象の単語の部分を必ず "___" (アンダースコア3つ)に置き換えた文を入れてください。答えの単語をそのまま書いてはいけません
- questionは「次の文の空欄に最も適切な英単語はどれですか。」のような短い指示文だけにしてください。文の内容を繰り返さないでください
- sentenceJaは、空欄を埋めた完成状態の日本語訳にしてください(意味の参考として見せるため)

出力は必ず次のJSON形式のみで返してください。前置きや説明文は一切不要です。

{
  "question": "次の文の空欄に最も適切な英単語はどれですか。",
  "sentenceEn": "英文。対象の単語の部分は ___ にする",
  "sentenceJa": "その文の日本語訳(完成形)",
  "choices": ["選択肢A", "選択肢B", "選択肢C", "選択肢D"],
  "correctIndex": 0,
  "explanation": "なぜその答えが正しいかの簡潔な解説(日本語)"
}

choicesは必ず4個、correctIndexは0〜3の数字で、正解の選択肢のインデックスを入れてください。
`;

        const completion = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.8,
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
        return NextResponse.json({ error: "クイズ生成に失敗しました" }, { status: 500 });
    }
}