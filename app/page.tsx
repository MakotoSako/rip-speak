"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

type Mode = "single" | "compatibility";
type Step = "home" | "camera" | "analyzing" | "result";

type SingleResult = {
  title?: string;
  score?: number;
  summary?: string;
  personality?: string;
  loveAdvice?: string;
  luckyItem?: string;
  luckyColor?: string;
};

type CompatibilityResult = {
  pairTitle?: string;
  compatibilityScore?: number;
  summary?: string;
  chemistry?: string;
  advice?: string;
  luckySpot?: string;
};

export default function HomePage() {
  const [mode, setMode] = useState<Mode>("single");
  const [step, setStep] = useState<Step>("home");
  const [personTurn, setPersonTurn] = useState<1 | 2>(1);

  const [capturedImage1, setCapturedImage1] = useState<string | null>(null);
  const [capturedImage2, setCapturedImage2] = useState<string | null>(null);

  const [singleResult, setSingleResult] = useState<SingleResult | null>(null);
  const [compResult, setCompResult] = useState<CompatibilityResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMsg(null);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("カメラ起動エラー:", err);
      setErrorMsg("カメラを起動できませんでした。ブラウザのカメラ権限を許可してください。");
    }
  }, [stopCamera]);

  useEffect(() => {
    if (step === "camera") {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [step, startCamera, stopCamera]);

  const beginMode = (selectedMode: Mode) => {
    setMode(selectedMode);
    setPersonTurn(1);
    setCapturedImage1(null);
    setCapturedImage2(null);
    setSingleResult(null);
    setCompResult(null);
    setErrorMsg(null);
    setStep("camera");
  };

  const resetToHome = () => {
    stopCamera();
    setStep("home");
    setPersonTurn(1);
    setCapturedImage1(null);
    setCapturedImage2(null);
    setErrorMsg(null);
  };

  const takePhotoDataUrl = (): string => {
    if (!videoRef.current || !canvasRef.current) return "";
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Firestore保存しやすいサイズに縮小＆圧縮
      const thumbCanvas = document.createElement("canvas");
      const maxW = 480;
      const scale = Math.min(1, maxW / canvas.width);
      thumbCanvas.width = canvas.width * scale;
      thumbCanvas.height = canvas.height * scale;
      const tCtx = thumbCanvas.getContext("2d");
      if (tCtx) {
        tCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
        return thumbCanvas.toDataURL("image/jpeg", 0.6);
      }
      return canvas.toDataURL("image/jpeg", 0.6);
    }
    return "";
  };

  const analyzeSingle = async (imageDataUrl: string) => {
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "single", imageDataUrl: imageDataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || JSON.stringify(data));
      }
      setSingleResult(data);
      setStep("result");

      // Firestoreに保存（失敗しても占い結果表示は止めない）
      addDoc(collection(db, "fortunes"), {
        mode: "single",
        image1: imageDataUrl,
        result: data,
        createdAt: serverTimestamp(),
      }).catch((e) => console.error("保存エラー:", e));
    } catch (err) {
      console.error(err);
      alert(`エラー内容: ${err instanceof Error ? err.message : "解析に失敗しました"}`);
      setStep("camera");
      startCamera();
    }
  };

  const analyzeCompatibility = async (img1: string, img2: string) => {
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "compatibility", imageDataUrl1: img1, imageDataUrl2: img2 }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || JSON.stringify(data));
      }
      setCompResult(data);
      setStep("result");

      // Firestoreに保存（失敗しても占い結果表示は止めない）
      addDoc(collection(db, "fortunes"), {
        mode: "compatibility",
        image1: img1,
        image2: img2,
        result: data,
        createdAt: serverTimestamp(),
      }).catch((e) => {
  console.error("保存エラー:", e);
});
    } catch (err) {
      console.error(err);
      alert(`エラー内容: ${err instanceof Error ? err.message : "解析に失敗しました"}`);
      setPersonTurn(1);
      setCapturedImage1(null);
      setCapturedImage2(null);
      setStep("camera");
      startCamera();
    }
  };

  const handleCapture = async () => {
    const imageDataUrl = takePhotoDataUrl();
    if (!imageDataUrl) return;

    if (mode === "single") {
      setCapturedImage1(imageDataUrl);
      stopCamera();
      setStep("analyzing");
      await analyzeSingle(imageDataUrl);
      return;
    }

    if (mode === "compatibility" && personTurn === 1) {
      setCapturedImage1(imageDataUrl);
      setPersonTurn(2);
      return;
    }

    if (mode === "compatibility" && personTurn === 2 && capturedImage1) {
      setCapturedImage2(imageDataUrl);
      stopCamera();
      setStep("analyzing");
      await analyzeCompatibility(capturedImage1, imageDataUrl);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 text-rose-950 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/85 backdrop-blur-xl border-2 border-white rounded-[2.2rem] p-6 sm:p-7 shadow-[0_20px_50px_rgba(244,114,182,0.18)]">
        {/* ヘッダー */}
        <header className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-500 text-[10px] font-bold tracking-widest uppercase mb-2">
            ✨ Lip Fortune Telling ✨
          </span>
          <h1 className="text-2xl font-extrabold bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 bg-clip-text text-transparent">
            くちびる占い
          </h1>
          <p className="text-xs text-rose-700/80 mt-1">
            AIがくちびるの形から運勢や相性を診断します♡
          </p>
        </header>

        {/* ホーム画面 */}
        {step === "home" && (
          <div className="space-y-4">
            <div className="flex justify-center py-4">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-rose-200 to-pink-100 border-4 border-white shadow-inner flex items-center justify-center overflow-hidden">
                <img src="/icon-512.png" alt="くちびる占い" className="w-full h-full object-cover" />
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => beginMode("single")}
                className="w-full py-4 px-5 bg-gradient-to-r from-rose-400 to-pink-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-lg shadow-rose-300/50 transition transform active:scale-95"
              >
                📸 1人でくちびる占い
              </button>

              <button
                onClick={() => beginMode("compatibility")}
                className="w-full py-4 px-5 bg-gradient-to-r from-fuchsia-400 to-purple-500 hover:from-fuchsia-500 hover:to-purple-600 text-white rounded-full font-bold text-sm shadow-lg shadow-purple-300/50 transition transform active:scale-95"
              >
                💕 2人で相性診断（連続撮影）
              </button>
            </div>

            <p className="text-[11px] text-center text-rose-600/75 pt-3 leading-relaxed">
              🔒 サービス改善・品質管理のために集計にご協力ください
            </p>

            <div className="text-center pt-1">
              <Link
                href="/admin"
                className="text-[10px] text-rose-400 hover:text-rose-600 hover:underline transition"
              >
                管理者ページ
              </Link>
            </div>
          </div>
        )}

        {/* カメラ画面 */}
        {step === "camera" && (
          <div className="space-y-4">
            <div className="text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-pink-100 text-pink-600 text-xs font-bold">
                {mode === "single"
                  ? "くちびるを枠に合わせて撮影してください"
                  : personTurn === 1
                  ? "① 1人目のくちびるを撮影"
                  : "② 2人目のくちびるを撮影"}
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl text-center">
                {errorMsg}
              </div>
            )}

            <div className="relative overflow-hidden rounded-3xl border-4 border-white shadow-inner bg-rose-950/10 aspect-[3/4] max-h-[55vh] mx-auto">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              {/* ガイド枠 */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-28 rounded-full border-2 border-dashed border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.2)]" />
              </div>
            </div>

            <canvas ref={canvasRef} className="hidden" />

            <div className="flex gap-3 sticky bottom-4 z-10 bg-white/80 backdrop-blur-sm p-2 rounded-2xl shadow-lg">
              <button
                onClick={resetToHome}
                className="px-5 py-3.5 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded-full font-bold text-xs transition"
              >
                もどる
              </button>
              <button
                onClick={handleCapture}
                className="flex-1 py-3.5 bg-gradient-to-r from-rose-400 to-pink-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-md transition transform active:scale-95"
              >
                {mode === "compatibility" && personTurn === 1
                  ? "📸 1人目を撮影する"
                  : mode === "compatibility" && personTurn === 2
                  ? "📸 2人目を撮影して診断！"
                  : "📸 撮影して占う！"}
              </button>
            </div>
          </div>
        )}

        {/* 解析中画面 */}
        {step === "analyzing" && (
          <div className="py-12 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="w-12 h-12 border-4 border-rose-200 border-t-rose-500 rounded-full animate-spin" />
            <p className="text-sm font-bold text-rose-800">
              AIがくちびるを読み取っています...
            </p>
            <p className="text-xs text-rose-500">
              もう少しだけ待ってね♡
            </p>
          </div>
        )}

        {/* 結果画面 */}
        {step === "result" && (
          <div className="space-y-4">
            {/* 撮影サムネイル */}
            <div className="flex justify-center gap-3">
              {capturedImage1 && (
                <img
                  src={capturedImage1}
                  alt="撮影画像1"
                  className="w-20 h-20 object-cover rounded-2xl border-2 border-white shadow-sm"
                />
              )}
              {mode === "compatibility" && capturedImage2 && (
                <img
                  src={capturedImage2}
                  alt="撮影画像2"
                  className="w-20 h-20 object-cover rounded-2xl border-2 border-white shadow-sm"
                />
              )}
            </div>

            {mode === "single" && singleResult && (
              <div className="space-y-3">
                <div className="bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-bold text-rose-500">診断タイプ</p>
                  <h2 className="text-lg font-extrabold text-rose-950 mt-0.5">
                    {singleResult.title || "くちびる美人"}
                  </h2>
                  <p className="text-2xl font-black text-pink-500 mt-1">
                    {singleResult.score ?? "-"}
                    <span className="text-xs font-bold text-rose-600 ml-1">点</span>
                  </p>
                </div>

                {singleResult.summary && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-rose-500 mb-1">✨ 総合運</p>
                    <p>{singleResult.summary}</p>
                  </div>
                )}

                {singleResult.personality && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-rose-500 mb-1">💖 性格・魅力</p>
                    <p>{singleResult.personality}</p>
                  </div>
                )}

                {singleResult.loveAdvice && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-rose-500 mb-1">💌 恋愛アドバイス</p>
                    <p>{singleResult.loveAdvice}</p>
                  </div>
                )}

                {(singleResult.luckyItem || singleResult.luckyColor) && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {singleResult.luckyItem && (
                      <div className="bg-rose-50 border border-rose-100 rounded-2xl p-3 text-center">
                        <p className="text-[10px] font-bold text-rose-500">ラッキーアイテム</p>
                        <p className="font-bold text-rose-900 mt-0.5">{singleResult.luckyItem}</p>
                      </div>
                    )}
                    {singleResult.luckyColor && (
                      <div className="bg-purple-50 border border-purple-100 rounded-2xl p-3 text-center">
                        <p className="text-[10px] font-bold text-purple-500">ラッキーカラー</p>
                        <p className="font-bold text-purple-900 mt-0.5">{singleResult.luckyColor}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {mode === "compatibility" && compResult && (
              <div className="space-y-3">
                <div className="bg-gradient-to-r from-fuchsia-50 to-purple-50 border border-fuchsia-200 rounded-2xl p-4 text-center">
                  <p className="text-[11px] font-bold text-fuchsia-500">2人の相性タイプ</p>
                  <h2 className="text-lg font-extrabold text-rose-950 mt-0.5">
                    {compResult.pairTitle || "運命のペア"}
                  </h2>
                  <p className="text-2xl font-black text-fuchsia-500 mt-1">
                    {compResult.compatibilityScore ?? "-"}
                    <span className="text-xs font-bold text-fuchsia-700 ml-1">%</span>
                  </p>
                </div>

                {compResult.summary && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-fuchsia-500 mb-1">💕 総合相性</p>
                    <p>{compResult.summary}</p>
                  </div>
                )}

                {compResult.chemistry && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-fuchsia-500 mb-1">✨ 2人のケミストリー</p>
                    <p>{compResult.chemistry}</p>
                  </div>
                )}

                {compResult.advice && (
                  <div className="bg-white border border-pink-100 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed">
                    <p className="font-bold text-fuchsia-500 mb-1">💌 仲良くなるアドバイス</p>
                    <p>{compResult.advice}</p>
                  </div>
                )}

                {compResult.luckySpot && (
                  <div className="bg-purple-50 border border-purple-100 rounded-2xl p-3 text-center text-xs">
                    <p className="text-[10px] font-bold text-purple-500">おすすめデートスポット</p>
                    <p className="font-bold text-purple-900 mt-0.5">{compResult.luckySpot}</p>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={resetToHome}
              className="w-full py-3.5 bg-gradient-to-r from-rose-400 to-pink-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-md transition transform active:scale-95"
            >
              もう一度占う
            </button>
          </div>
        )}
      </div>
    </main>
  );
}