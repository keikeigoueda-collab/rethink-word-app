"use client";

import { useEffect, useState } from "react";
import Header from "../components/Header";

export default function Home() {
  const [word, setWord] = useState("");
  const [words, setWords] = useState<string[]>([]);

  // ページを開いたときに保存済みの単語を読み込む
  useEffect(() => {
    const savedWords = localStorage.getItem("words");

    if (savedWords) {
      setWords(JSON.parse(savedWords));
    }
  }, []);

  // 単語を追加して保存
  const addWord = () => {
    if (word.trim() === "") return;

    const newWords = [word, ...words];

    setWords(newWords);
    localStorage.setItem("words", JSON.stringify(newWords));

    setWord("");
  };

  return (
    <main className="min-h-screen bg-gray-100 flex flex-col items-center p-8">
      <Header />

      <div className="w-full max-w-md mt-6">
        <input
          type="text"
          placeholder="英単語を入力..."
          value={word}
          onChange={(e) => setWord(e.target.value)}
          className="w-full p-4 rounded-xl border border-gray-300 mb-4 text-slate-800"
        />

        <button
          onClick={addWord}
          className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold hover:bg-blue-700 transition"
        >
          ＋登録
        </button>

        <div className="mt-10">
          <h2 className="text-xl font-semibold mb-3 text-slate-800">
            最近追加した単語
          </h2>

          {words.length === 0 ? (
            <p className="text-gray-500">まだ単語はありません</p>
          ) : (
            <ul className="space-y-2">
              {words.map((w, index) => (
                <li
                  key={index}
                  className="bg-white p-3 rounded-lg shadow text-slate-800 font-medium"
                >
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}