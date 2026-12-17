"use client";

import React, { useState, useEffect } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import Link from "next/link";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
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
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-rose-300 border-t-rose-500 rounded-full animate-spin" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 text-rose-950 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/85 backdrop-blur-xl border-2 border-white rounded-[2.2rem] p-7 shadow-[0_20px_50px_rgba(244,114,182,0.18)]">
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
          <div className="space-y-5">
            <div className="bg-rose-50 border border-rose-200 p-4 rounded-2xl text-xs space-y-1">
              <p className="text-rose-500 font-bold">✅ ログイン中</p>
              <p className="text-rose-900 font-medium break-all">{user.email}</p>
            </div>

            <div className="bg-white border border-pink-100 p-4 rounded-2xl space-y-2 text-xs text-rose-800">
              <h2 className="font-bold text-sm text-rose-950">
                🛠️ 管理者メニュー（準備完了）
              </h2>
              <p className="text-rose-700/80 leading-relaxed">
                Firebase Authentication による管理者認証が正常に動作しています。今後ここに「診断回数の集計」「AIプロンプトの調整」「メンテナンスモード切替」などの機能を追加できます。
              </p>
            </div>

            <div className="flex gap-3">
              <Link
                href="/"
                className="flex-1 py-3 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-full text-xs font-bold text-center transition"
              >
                占い画面を見る
              </Link>
              <button
                onClick={handleLogout}
                className="flex-1 py-3 bg-slate-700 hover:bg-slate-800 text-white rounded-full text-xs font-bold transition"
              >
                ログアウト
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}