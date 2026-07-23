"use client";

import { useEffect, useState, ReactNode } from "react";
import Header from "../components/Header";
import {
  BookOpen,
  MessageSquareQuote,
  GitBranch,
  Link2,
  Lightbulb,
  ArrowLeft,
  Sparkles,
  Check,
  X,
} from "lucide-react";

type Derivative = {
  word: string;
  pos: string;
  meaning: string;
};

type WordData = {
  meaning: string;
  partOfSpeech: string;
  example: string;
  exampleTranslation: string;
  pronunciation: string;
  derivatives: Derivative[];
  synonyms: string[];
  memoryTip: string;
};

type QuizData = {
  question: string;
  sentenceEn: string;
  sentenceJa: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
};

// 忘却曲線：復習を1回終えるごとに、次はこの日数後に出題する
const REVIEW_INTERVALS_DAYS = [3, 7, 30]; // stage0→1で3日後, stage1→2で7日後, stage2→3で30日後

type ReviewInfo = {
  stage: number;
  nextReviewDate: string; // "YYYY-MM-DD"
  reviewCount: number;
};

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// セクション見出し用の小さな部品
function Section({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-500 uppercase tracking-wide mb-1.5">
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

// 派生語ツリー
function DerivativeTree({ root, items }: { root: string; items: Derivative[] }) {
  if (items.length === 0) {
    return <span className="text-gray-400 text-sm">—</span>;
  }

  return (
    <div className="flex items-stretch">
      <div className="flex items-center pr-3">
        <div className="bg-blue-600 text-white rounded-lg px-3 py-2 font-bold text-sm shrink-0">
          {root}
        </div>
      </div>

      <div className="relative pl-4 border-l-2 border-blue-200 flex flex-col gap-2.5 ml-1">
        {items.map((d, i) => (
          <div key={i} className="relative pl-4">
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-0.5 bg-blue-200" />
            <div className="bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-1.5 inline-block">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-800 text-sm">{d.word}</span>
                {d.pos && (
                  <span className="text-[10px] bg-white border border-blue-200 text-blue-600 rounded px-1 py-0.5 font-medium">
                    {d.pos}
                  </span>
                )}
              </div>
              {d.meaning && (
                <p className="text-xs text-gray-500 mt-0.5">{d.meaning}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [word, setWord] = useState("");
  const [words, setWords] = useState<string[]>([]);
  const [wordsData, setWordsData] = useState<Record<string, WordData | undefined>>({});
  const [reviewData, setReviewData] = useState<Record<string, ReviewInfo>>({});
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({});

  // クイズ関連の状態
  const [quizActive, setQuizActive] = useState(false);
  const [quizQueue, setQuizQueue] = useState<string[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    try {
      const savedWords = localStorage.getItem("words");
      const savedData = localStorage.getItem("wordsData");
      const savedReview = localStorage.getItem("reviewData");
      if (savedWords) setWords(JSON.parse(savedWords));
      if (savedData) setWordsData(JSON.parse(savedData));
      if (savedReview) setReviewData(JSON.parse(savedReview));
    } catch (e) {
      console.error("localStorage parse error:", e);
      localStorage.removeItem("words");
      localStorage.removeItem("wordsData");
      localStorage.removeItem("reviewData");
      setWords([]);
      setWordsData({});
      setReviewData({});
    }
  }, []);

  const fetchWordData = async (targetWord: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/generate-word", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: targetWord }),
      });

      let raw: any;
      try {
        raw = await res.clone().json();
      } catch {
        raw = await res.clone().text();
      }
      console.log("API response status:", res.status, "ok:", res.ok);
      console.log("API raw response:", raw);

      const data = await res.json().catch((e) => {
        console.warn("res.json() failed, using raw as data", e);
        return typeof raw === "string" ? { raw } : raw;
      });

      console.log("Parsed data (after json()):", data);

      if (res.ok) {
        const normalizedDerivatives: Derivative[] = Array.isArray(data.derivatives)
          ? data.derivatives.map((d: any) =>
            typeof d === "string"
              ? { word: d, pos: "", meaning: "" }
              : {
                word: typeof d.word === "string" ? d.word : "",
                pos: typeof d.pos === "string" ? d.pos : "",
                meaning: typeof d.meaning === "string" ? d.meaning : "",
              }
          )
          : [];

        const normalized: WordData = {
          meaning: typeof data.meaning === "string" ? data.meaning : "",
          partOfSpeech: typeof data.partOfSpeech === "string" ? data.partOfSpeech : "",
          example: typeof data.example === "string" ? data.example : "",
          exampleTranslation: typeof data.exampleTranslation === "string" ? data.exampleTranslation : "",
          pronunciation: typeof data.pronunciation === "string" ? data.pronunciation : "",
          derivatives: normalizedDerivatives,
          synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
          memoryTip: typeof data.memoryTip === "string" ? data.memoryTip : "",
        };

        console.log("Normalized data:", normalized);

        const isEmpty =
          (!normalized.meaning || normalized.meaning.trim() === "") &&
          (!normalized.example || normalized.example.trim() === "") &&
          normalized.derivatives.length === 0 &&
          normalized.synonyms.length === 0;

        if (isEmpty) {
          console.warn("Normalized data is empty for", targetWord);

          const saved = wordsData[targetWord];
          if (saved) {
            console.log("Using saved data from state for", targetWord);
            setWordsData((prev) => ({ ...prev, [targetWord]: saved }));
            setLoading(false);
            return;
          }

          try {
            const stored = JSON.parse(localStorage.getItem("wordsData") || "{}");
            if (stored && stored[targetWord]) {
              console.log("Using saved data from localStorage for", targetWord);
              setWordsData((prev) => ({ ...prev, [targetWord]: stored[targetWord] }));
              setLoading(false);
              return;
            }
          } catch (e) {
            console.error("localStorage parse error while fallback:", e);
          }

          const maxRetries = 1;
          const currentRetries = retryCounts[targetWord] ?? 0;
          if (currentRetries >= maxRetries) {
            console.warn("Max retries reached for", targetWord);
            setLoading(false);
            return;
          }
          setRetryCounts((prev) => ({ ...prev, [targetWord]: (prev[targetWord] ?? 0) + 1 }));
          setTimeout(() => fetchWordData(targetWord), 500);
          return;
        }

        setWordsData((prev) => {
          const newData = { ...prev, [targetWord]: normalized };
          try {
            localStorage.setItem("wordsData", JSON.stringify(newData));
            console.log("Saved to localStorage:", localStorage.getItem("wordsData"));
          } catch (e) {
            console.error("Failed to save wordsData to localStorage:", e);
          }
          return newData;
        });
      } else {
        console.error("API returned non-OK status:", res.status, data);
        alert("AI生成に失敗しました: " + (data?.error ?? JSON.stringify(data)));
      }
    } catch (e) {
      console.error("fetchWordData error:", e);
      alert("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  const addWord = () => {
    if (word.trim() === "") return;
    const newWord = word.trim();
    const newWords = [newWord, ...words.filter((w) => w !== newWord)];
    setWords(newWords);
    try {
      localStorage.setItem("words", JSON.stringify(newWords));
    } catch (e) {
      console.error("Failed to save words to localStorage:", e);
    }

    setReviewData((prev) => {
      if (prev[newWord]) return prev;
      const newReview: Record<string, ReviewInfo> = {
        ...prev,
        [newWord]: { stage: 0, nextReviewDate: todayStr(), reviewCount: 0 },
      };
      try {
        localStorage.setItem("reviewData", JSON.stringify(newReview));
      } catch (e) {
        console.error("Failed to save reviewData:", e);
      }
      return newReview;
    });

    setWord("");
    setSelectedWord(newWord);
    fetchWordData(newWord);
  };

  const selectWord = (w: string) => {
    setSelectedWord(w);
    if (!wordsData[w]) {
      fetchWordData(w);
    }
  };

  const currentData: WordData | null = selectedWord ? (wordsData[selectedWord] ?? null) : null;

  // 今日復習すべき単語一覧
  const dueWords = words.filter((w) => {
    const info = reviewData[w];
    if (!info) return false;
    return info.nextReviewDate <= todayStr();
  });

  // ==================== クイズ関連の関数 ====================

  const fetchQuizFor = async (targetWord: string) => {
    setQuizLoading(true);
    setQuizData(null);
    setSelectedAnswer(null);
    setAnswered(false);
    try {
      const info = wordsData[targetWord];
      const res = await fetch("/api/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: targetWord,
          meaning: info?.meaning ?? "",
          example: info?.example ?? "",
        }),
      });
      const data = await res.json();

      if (res.ok) {
        const normalized: QuizData = {
          question: typeof data.question === "string" ? data.question : "",
          sentenceEn: typeof data.sentenceEn === "string" ? data.sentenceEn : "",
          sentenceJa: typeof data.sentenceJa === "string" ? data.sentenceJa : "",
          choices: Array.isArray(data.choices) ? data.choices : [],
          correctIndex: typeof data.correctIndex === "number" ? data.correctIndex : 0,
          explanation: typeof data.explanation === "string" ? data.explanation : "",
        };
        setQuizData(normalized);
      } else {
        alert("クイズ生成に失敗しました: " + (data?.error ?? ""));
      }
    } catch (e) {
      console.error("fetchQuizFor error:", e);
      alert("通信エラーが発生しました");
    } finally {
      setQuizLoading(false);
    }
  };

  const startReview = () => {
    if (dueWords.length === 0) return;
    setQuizQueue(dueWords);
    setQuizIndex(0);
    setQuizActive(true);
    setQuizFinished(false);
    fetchQuizFor(dueWords[0]);
  };

  const handleAnswer = (index: number) => {
    if (answered) return;
    setSelectedAnswer(index);
    setAnswered(true);
  };

  const advanceReviewStage = (targetWord: string) => {
    setReviewData((prev) => {
      const info = prev[targetWord] ?? { stage: 0, nextReviewDate: todayStr(), reviewCount: 0 };
      const nextStage = Math.min(info.stage + 1, REVIEW_INTERVALS_DAYS.length);
      const intervalDays = REVIEW_INTERVALS_DAYS[info.stage] ?? REVIEW_INTERVALS_DAYS[REVIEW_INTERVALS_DAYS.length - 1];
      const newInfo: ReviewInfo = {
        stage: nextStage,
        nextReviewDate: addDays(todayStr(), intervalDays),
        reviewCount: info.reviewCount + 1,
      };
      const newData = { ...prev, [targetWord]: newInfo };
      try {
        localStorage.setItem("reviewData", JSON.stringify(newData));
      } catch (e) {
        console.error("Failed to save reviewData:", e);
      }
      return newData;
    });
  };

  const nextQuestion = () => {
    const currentWord = quizQueue[quizIndex];
    advanceReviewStage(currentWord);

    const nextIndex = quizIndex + 1;
    if (nextIndex >= quizQueue.length) {
      setQuizFinished(true);
      return;
    }
    setQuizIndex(nextIndex);
    fetchQuizFor(quizQueue[nextIndex]);
  };

  const exitQuiz = () => {
    setQuizActive(false);
    setQuizFinished(false);
    setQuizQueue([]);
    setQuizIndex(0);
    setQuizData(null);
  };

  // ==================== クイズ画面 ====================
  if (quizActive) {
    const currentWord = quizQueue[quizIndex];

    if (quizFinished) {
      return (
        <main className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-6">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-7 h-7" strokeWidth={2.5} />
            </div>
            <h2 className="text-xl font-extrabold text-slate-800 mb-2">復習完了！</h2>
            <p className="text-sm text-gray-500 mb-6">
              {quizQueue.length}個の単語を復習しました。お疲れさまでした。
            </p>
            <button
              onClick={exitQuiz}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition"
            >
              ホームに戻る
            </button>
          </div>
        </main>
      );
    }

    return (
      <main className="min-h-screen bg-gray-100 flex flex-col items-center p-6">
        <div className="w-full max-w-md">
          {/* 上部：戻る＋進捗バー */}
          <div className="flex items-center gap-3 mb-5">
            <button onClick={exitQuiz} className="flex items-center gap-1 text-blue-600 font-semibold shrink-0">
              <ArrowLeft className="w-4 h-4" />
              終了
            </button>
            <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all"
                style={{ width: `${((quizIndex) / quizQueue.length) * 100}%` }}
              />
            </div>
            <span className="text-xs text-gray-400 font-semibold shrink-0">
              {quizIndex + 1}/{quizQueue.length}
            </span>
          </div>

          {/* AIバッジ */}
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-xl px-4 py-2.5 mb-4">
            <Sparkles className="w-4 h-4 text-blue-500" />
            <span className="text-xs text-blue-700 font-medium">
              「{currentWord}」の理解度を確認しています
            </span>
          </div>

          {quizLoading || !quizData ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center gap-3 text-gray-400">
              <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
              問題を作成中...
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <p className="text-sm text-gray-500 mb-3">{quizData.question}</p>

              {quizData.sentenceEn && (
                <div className="mb-5">
                  <p className="text-lg font-bold text-slate-800">{quizData.sentenceEn}</p>
                  {quizData.sentenceJa && (
                    <p className="text-sm text-gray-500 mt-1">{quizData.sentenceJa}</p>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                {quizData.choices.map((choice, i) => {
                  const isCorrect = i === quizData.correctIndex;
                  const isSelected = i === selectedAnswer;

                  let style =
                    "border-gray-200 bg-white hover:bg-gray-50 text-slate-700";
                  if (answered && isCorrect) {
                    style = "border-green-400 bg-green-50 text-green-700";
                  } else if (answered && isSelected && !isCorrect) {
                    style = "border-red-300 bg-red-50 text-red-600";
                  }

                  return (
                    <button
                      key={i}
                      onClick={() => handleAnswer(i)}
                      disabled={answered}
                      className={`w-full flex items-center justify-between text-left px-4 py-3 rounded-xl border font-medium transition ${style}`}
                    >
                      <span>
                        {String.fromCharCode(65 + i)}. {choice}
                      </span>
                      {answered && isCorrect && <Check className="w-4 h-4 shrink-0" />}
                      {answered && isSelected && !isCorrect && <X className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {answered && (
                <div className="mt-4 bg-gray-50 border border-gray-100 rounded-lg p-3">
                  <p className="text-xs font-bold text-gray-500 mb-1">解説</p>
                  <p className="text-sm text-slate-600">{quizData.explanation}</p>
                </div>
              )}

              <button
                onClick={nextQuestion}
                disabled={!answered}
                className={`w-full mt-5 py-3 rounded-xl font-bold transition ${answered
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                  }`}
              >
                次の問題へ
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  // ==================== 単語詳細画面（別画面） ====================
  if (selectedWord) {
    return (
      <main className="min-h-screen bg-gray-100 flex flex-col items-center p-6">
        <div className="w-full max-w-md">
          <button
            onClick={() => setSelectedWord(null)}
            className="flex items-center gap-1 text-blue-600 font-semibold mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            戻る
          </button>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-slate-800">
            <div className="flex items-baseline justify-between mb-1">
              <h3 className="text-3xl font-extrabold">{selectedWord}</h3>
              {currentData && (
                <span className="text-sm text-gray-400 font-mono">
                  {currentData.pronunciation}
                </span>
              )}
            </div>

            {currentData?.partOfSpeech && (
              <span className="inline-block mt-1 text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md font-medium">
                {currentData.partOfSpeech}詞
              </span>
            )}

            {loading && !currentData && (
              <div className="flex items-center gap-2 text-gray-400 py-6">
                <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                <span>AIが単語を分析中...</span>
              </div>
            )}

            {currentData ? (
              <div className="mt-4 space-y-5">
                <Section icon={<BookOpen className="w-4 h-4" />} label="意味">
                  <p className="text-lg font-semibold">{currentData.meaning || "—"}</p>
                </Section>

                <Section icon={<MessageSquareQuote className="w-4 h-4" />} label="例文">
                  <p className="italic">{currentData.example || "—"}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {currentData.exampleTranslation}
                  </p>
                </Section>

                <Section icon={<GitBranch className="w-4 h-4" />} label="派生語ツリー">
                  <DerivativeTree root={selectedWord} items={currentData.derivatives} />
                </Section>

                <Section icon={<Link2 className="w-4 h-4" />} label="類義語">
                  <div className="flex flex-wrap gap-2">
                    {currentData.synonyms.length > 0 ? (
                      currentData.synonyms.map((s, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium"
                        >
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400 text-sm">—</span>
                    )}
                  </div>
                </Section>

                <Section icon={<Lightbulb className="w-4 h-4" />} label="覚え方">
                  <p className="text-sm bg-yellow-50 border border-yellow-100 rounded-lg p-3">
                    {currentData.memoryTip || "—"}
                  </p>
                </Section>
              </div>
            ) : (
              !loading && (
                <p className="text-gray-500 mt-4">
                  データがありません(再試行中または保存データを使用しています)
                </p>
              )
            )}
          </div>
        </div>
      </main>
    );
  }

  // ==================== ホーム画面 ====================
  return (
    <main className="min-h-screen bg-gray-100 flex flex-col items-center p-8">
      <Header />

      <div className="w-full max-w-md mt-6">
        {/* 検索＋登録欄 */}
        <div className="flex items-center gap-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-2">
          <input
            type="text"
            placeholder="英単語を入力..."
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className="flex-1 px-3 py-2 outline-none text-slate-800"
          />
          <button
            onClick={addWord}
            disabled={loading}
            className={`w-10 h-10 flex items-center justify-center rounded-xl text-white font-bold text-xl shrink-0 transition ${loading ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"
              }`}
          >
            {loading ? "…" : "＋"}
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-1.5 ml-1">
          例）derive, adequate, implement...
        </p>

        {/* 今日の復習カード */}
        <div className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <h2 className="text-sm font-bold text-slate-700 mb-3">今日の復習</h2>
          {dueWords.length === 0 ? (
            <p className="text-sm text-gray-500">今日復習する単語はありません 🎉</p>
          ) : (
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0">
                <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
                  <circle cx="18" cy="18" r="16" fill="none" stroke="#E5E7EB" strokeWidth="4" />
                  <circle
                    cx="18" cy="18" r="16"
                    fill="none" stroke="#2563EB" strokeWidth="4"
                    strokeDasharray="100" strokeDashoffset="100"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-700">
                  {dueWords.length}
                </span>
              </div>
              <div className="flex-1">
                <p className="text-sm text-gray-500 mb-2">
                  {dueWords.length}個の単語が復習待ちです
                </p>
                <button
                  onClick={startReview}
                  className="w-full bg-blue-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-blue-700 transition"
                >
                  復習を始める →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 最近登録した単語 */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-slate-800">最近登録した単語</h2>
            <button className="text-sm text-blue-600 font-semibold">すべて見る</button>
          </div>

          {words.length === 0 ? (
            <p className="text-gray-500">まだ単語はありません</p>
          ) : (
            <ul className="space-y-2">
              {words.map((w, index) => (
                <li
                  key={index}
                  onClick={() => selectWord(w)}
                  className="flex items-center justify-between p-3.5 rounded-xl shadow-sm border border-gray-100 bg-white hover:bg-gray-50 cursor-pointer transition"
                >
                  <span className="text-slate-800 font-semibold">{w}</span>
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-md font-medium">
                    復習{reviewData[w]?.reviewCount ?? 0}回目
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}