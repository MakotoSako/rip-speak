"use client";

import React, { useState, useEffect } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import {
  collection,
  query,
  orderBy,
  getDocs,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import Link from "next/link";

type FortuneRecord = {
  id: string;
  mode: "single" | "compatibility";
  image1?: string;
  image2?: string;
  result?: {
    title?: string;
    score?: number;
    pairTitle?: string;
    compatibilityScore?: number;
  };
  createdAt?: { toDate?: () => Date };
};

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [records, setRecords] = useState<FortuneRecord[]>([]);
  const [fetching, setFetching] = useState(false);

  const loadRecords = async () => {
    setFetching(true);
    try {
      const q = query(collection(db, "fortunes"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      const list: FortuneRecord[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FortuneRecord, "id">),
      }));
      setRecords(list);
    } catch (err) {
      console.error("履歴取得エラー:", err);
      alert("データの取得に失敗しました。Firestoreのルール設定を確認してください。");
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        loadRecords();
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      console.error(err);
      setError("メールアドレスまたはパスワードが正しくありません。");
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setRecords([]);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("この記録を削除しますか？")) return;
    try {
      await deleteDoc(doc(db, "fortunes", id));
      setRecords((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error("削除エラー:", err);
      alert("削除に失敗しました。");
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-rose-300 border-t-rose-500 rounded-full animate-spin" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 text-rose-950 flex flex-col items-center p-4 py-8">
      <div
        className={`w-full bg-white/85 backdrop-blur-xl border-2 border-white rounded-[2.2rem] p-6 sm:p-7 shadow-[0_20px_50px_rgba(244,114,182,0.18)] ${
          user ? "max-w-4xl" : "max-w-md mt-16"
        }`}
      >
        <header className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-600 text-[10px] font-bold tracking-widest uppercase mb-2">
            Admin Console
          </span>
          <h1 className="text-xl font-extrabold text-rose-950">
            くちびる占い 管理者ページ
          </h1>
        </header>

        {!user ? (
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl text-center">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-rose-800 mb-1">
                管理者メールアドレス
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full px-4 py-3 rounded-xl bg-white border border-rose-200 text-sm focus:outline-none focus:border-rose-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-rose-800 mb-1">
                パスワード
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl bg-white border border-rose-200 text-sm focus:outline-none focus:border-rose-400"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-rose-400 to-pink-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-md transition transform active:scale-95"
            >
              🔐 管理者としてログイン
            </button>

            <div className="text-center pt-2">
              <Link
                href="/"
                className="text-xs text-rose-500 hover:underline font-medium"
              >
                ← 占いトップ画面へ戻る
              </Link>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-rose-50 border border-rose-200 p-4 rounded-2xl text-xs">
              <div>
                <p className="text-rose-500 font-bold">✅ ログイン中</p>
                <p className="text-rose-900 font-medium break-all">{user.email}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={loadRecords}
                  disabled={fetching}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-full font-bold transition disabled:opacity-50"
                >
                  {fetching ? "読込中..." : "🔄 更新"}
                </button>
                <Link
                  href="/"
                  className="px-4 py-2 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-full font-bold transition"
                >
                  占い画面
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-full font-bold transition"
                >
                  ログアウト
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-rose-900 mb-3">
                📸 撮影された写真一覧（{records.length}件）
              </h2>

              {records.length === 0 ? (
                <div className="text-center py-10 bg-white/70 border border-pink-100 rounded-2xl text-xs text-rose-400">
                  まだ保存された写真はありません。占いを実行するとここに表示されます。
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {records.map((rec) => {
                    const dateStr = rec.createdAt?.toDate
                      ? rec.createdAt.toDate().toLocaleString("ja-JP")
                      : "日時不明";

                    return (
                      <div
                        key={rec.id}
                        className="bg-white border border-pink-100 rounded-2xl p-3 shadow-sm flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              rec.mode === "compatibility"
                                ? "bg-fuchsia-100 text-fuchsia-600"
                                : "bg-rose-100 text-rose-600"
                            }`}
                          >
                            {rec.mode === "compatibility" ? "💕 2人相性" : "💋 1人占い"}
                          </span>
                          <span className="text-rose-400">{dateStr}</span>
                        </div>

                        <div className="flex gap-2 justify-center">
                          {rec.image1 && (
                            <img
                              src={rec.image1}
                              alt="撮影写真1"
                              className="w-1/2 aspect-square object-cover rounded-xl border border-rose-100"
                            />
                          )}
                          {rec.mode === "compatibility" && rec.image2 && (
                            <img
                              src={rec.image2}
                              alt="撮影写真2"
                              className="w-1/2 aspect-square object-cover rounded-xl border border-rose-100"
                            />
                          )}
                        </div>

                        <div className="text-xs space-y-0.5 pt-1">
                          <p className="font-bold text-rose-900 truncate">
                            {rec.mode === "compatibility"
                              ? rec.result?.pairTitle || "相性診断"
                              : rec.result?.title || "くちびる占い"}
                          </p>
                          <p className="text-rose-500 font-bold text-[11px]">
                            {rec.mode === "compatibility"
                              ? `相性度：${rec.result?.compatibilityScore ?? "-"}%`
                              : `スコア：${rec.result?.score ?? "-"}点`}
                          </p>
                        </div>

                        <button
                          onClick={() => handleDelete(rec.id)}
                          className="mt-auto w-full py-1.5 bg-red-50 hover:bg-red-100 text-red-500 text-[11px] font-bold rounded-xl transition"
                        >
                          🗑️ 削除する
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}