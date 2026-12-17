"use client";

import React, { useState, useRef, useEffect } from "react";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

type SingleFortuneResult = {
  title: string;
  observedFeatures: string;
  personality: string;
  successLuck: string;
  socialLuck: string;
  score: number;
};

type CompatibilityResult = {
  pairTitle: string;
  compatibilityScore: number;
  lipComparison: string;
  loveCompatibility: string;
  friendshipAndWork: string;
  luckyAction: string;
};

export default function LipFortunePage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<"single" | "compatibility">("single");
  const [step, setStep] = useState<"intro" | "camera" | "analyzing" | "result">("intro");
  const [personTurn, setPersonTurn] = useState<1 | 2>(1);

  const [capturedImage1, setCapturedImage1] = useState<string | null>(null);
  const [capturedImage2, setCapturedImage2] = useState<string | null>(null);

  const [singleResult, setSingleResult] = useState<SingleFortuneResult | null>(null);
  const [compResult, setCompResult] = useState<CompatibilityResult | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const startCamera = async () => {
    setCameraError(null);
    setStep("camera");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error(err);
      setCameraError("カメラの起動に失敗しました。ブラウザのカメラ権限を許可してください。");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startSingleMode = () => {
    setMode("single");
    setPersonTurn(1);
    setCapturedImage1(null);
    setCapturedImage2(null);
    startCamera();
  };

  const startCompatibilityMode = () => {
    setMode("compatibility");
    setPersonTurn(1);
    setCapturedImage1(null);
    setCapturedImage2(null);
    startCamera();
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
     // 保存しやすいサイズに縮小＆圧縮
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
setSingleResult(data);
setStep("result");
// Firestoreに保存（失敗しても占い結果表示は止めない）
addDoc(collection(db, "fortunes"), {
  mode: "single",
  image1: imageDataUrl,
  result: data,
  createdAt: serverTimestamp(),
}).catch((e) => console.error("保存エラー:", e));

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
setCompResult(data);
setStep("result");
addDoc(collection(db, "fortunes"), {
  mode: "compatibility",
  image1: img1,
  image2: img2,
  result: data,
  createdAt: serverTimestamp(),
}).catch((e) => console.error("保存エラー:", e));
  const analyzeSingle = async (imageDataUrl: string) => {
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "single", imageDataUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI診断APIエラー");

      setSingleResult(data);
      setStep("result");
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "不明なエラー";
      alert("エラー内容: " + msg);
      setStep("intro");
    }
  };

  const analyzeCompatibility = async (img1: string, img2: string) => {
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "compatibility",
          imageDataUrl1: img1,
          imageDataUrl2: img2,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI診断APIエラー");

      setCompResult(data);
      setStep("result");
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "不明なエラー";
      alert("エラー内容: " + msg);
      setStep("intro");
    }
  };

  const reset = () => {
    stopCamera();
    setCapturedImage1(null);
    setCapturedImage2(null);
    setSingleResult(null);
    setCompResult(null);
    setPersonTurn(1);
    setStep("intro");
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-rose-100 via-pink-50 to-purple-100 text-rose-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 bg-pink-300/30 rounded-full blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 bg-rose-300/30 rounded-full blur-3xl" />

      <div className="max-w-md w-full bg-white/80 backdrop-blur-xl border-2 border-white rounded-[2.2rem] p-6 sm:p-7 shadow-[0_20px_50px_rgba(244,114,182,0.18)] relative z-10">
        <header className="text-center mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100/80 border border-rose-200/80 mb-2">
            <span className="text-[10px]">✨</span>
            <p className="text-[10px] font-bold tracking-[0.2em] text-rose-500 uppercase">
              Lip Fortune Telling
            </p>
            <span className="text-[10px]">✨</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 bg-clip-text text-transparent">
            くちびる占い
          </h1>
        </header>

        {step === "intro" && (
          <div className="text-center space-y-5 py-2">
            <div className="relative w-28 h-28 mx-auto">
              <div className="absolute inset-0 bg-gradient-to-tr from-rose-300 to-pink-200 rounded-full animate-pulse opacity-60 blur-md" />
              <div className="relative w-full h-full bg-gradient-to-b from-white to-rose-50 rounded-full flex items-center justify-center border-2 border-rose-200 shadow-inner text-5xl">
                💋
              </div>
              <span className="absolute -top-1 -right-1 text-lg">🎀</span>
              <span className="absolute bottom-1 -left-2 text-base">✨</span>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-bold text-rose-900">
                あなたの唇が語る、魅力と未来のストーリー
              </p>
              <p className="text-xs text-rose-700/80 leading-relaxed px-2">
                唇の形・ぷっくり感・口角のバランスをAIがチェック！1人での性格診断も、2人での相性診断もできるよ♡
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <button
                onClick={startSingleMode}
                className="w-full py-4 px-6 bg-gradient-to-r from-rose-400 via-pink-500 to-rose-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-[0_10px_25px_rgba(244,63,94,0.35)] transition-all transform hover:-translate-y-0.5 active:scale-95 flex items-center justify-center gap-2"
              >
                <span>📸</span>
                <span>1人でくちびる占い</span>
              </button>

              <button
                onClick={startCompatibilityMode}
                className="w-full py-3.5 px-6 bg-gradient-to-r from-purple-400 via-fuchsia-500 to-pink-500 hover:from-purple-500 hover:to-pink-600 text-white rounded-full font-bold text-sm shadow-[0_10px_25px_rgba(217,70,239,0.3)] transition-all transform hover:-translate-y-0.5 active:scale-95 flex items-center justify-center gap-2"
              >
                <span>💕</span>
                <span>2人で相性診断（連続撮影）</span>
              </button>
            </div>

            <p className="text-[11px] text-rose-400 flex items-center justify-center gap-1 pt-1">
              <span>🔒</span>
              <span>撮影した画像は解析後すぐに破棄されます</span>
            </p>
          </div>
        )}

        {step === "camera" && (
          <div className="space-y-4">
            {mode === "compatibility" && (
              <div className="flex items-center justify-between bg-gradient-to-r from-pink-100 to-purple-100 border border-pink-200 px-4 py-2.5 rounded-2xl">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-fuchsia-500 text-white text-xs font-bold rounded-full">
                    {personTurn === 1 ? "STEP 1 / 2" : "STEP 2 / 2"}
                  </span>
                  <span className="text-xs font-bold text-rose-900">
                    {personTurn === 1 ? "1人目の唇を撮影してね！" : "次は2人目に交代して撮影！"}
                  </span>
                </div>
                {personTurn === 2 && capturedImage1 && (
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-rose-500 font-bold">1人目OK</span>
                    <img
                      src={capturedImage1}
                      alt="1人目"
                      className="w-7 h-7 rounded-full object-cover border-2 border-white shadow"
                    />
                  </div>
                )}
              </div>
            )}

            {cameraError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-600 text-center">
                {cameraError}
              </div>
            ) : (
              <div className="relative rounded-3xl overflow-hidden bg-rose-950 aspect-[3/4] flex items-center justify-center border-4 border-white shadow-lg">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <div className="w-52 h-28 border-2 border-dashed border-pink-300 rounded-[999px] flex flex-col items-center justify-center bg-pink-500/10 backdrop-blur-[1px] shadow-[0_0_20px_rgba(244,114,182,0.4)]">
                    <span className="text-lg mb-0.5">💋</span>
                    <span className="text-xs text-white font-bold drop-shadow">
                      {mode === "compatibility"
                        ? `${personTurn}人目の唇を合わせてね`
                        : "ここに唇を合わせてね"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={reset}
                className="flex-1 py-3.5 bg-rose-100/80 hover:bg-rose-200/80 text-rose-700 rounded-full text-sm font-bold transition"
              >
                もどる
              </button>
              <button
                onClick={handleCapture}
                className="flex-[2] py-3.5 bg-gradient-to-r from-rose-400 to-pink-500 hover:from-rose-500 hover:to-pink-600 text-white rounded-full text-sm font-bold shadow-[0_8px_20px_rgba(244,63,94,0.3)] transition transform active:scale-95"
              >
                {mode === "compatibility" && personTurn === 1
                  ? "📸 1人目を撮影して次へ"
                  : "✨ 撮影して診断する"}
              </button>
            </div>
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        {step === "analyzing" && (
          <div className="py-14 text-center space-y-5">
            <div className="relative w-16 h-16 mx-auto">
              <div className="w-16 h-16 border-4 border-pink-200 border-t-rose-500 rounded-full animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-xl">
                {mode === "compatibility" ? "💕" : "💄"}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-rose-600 font-bold animate-pulse">
                {mode === "compatibility"
                  ? "AIが2人の唇の相性をじっくり鑑定中..."
                  : "AIが唇の魅力をじっくり解析中..."}
              </p>
              <p className="text-xs text-rose-400">もうすぐ診断結果が出るよ♡</p>
            </div>
          </div>
        )}

        {step === "result" && mode === "single" && singleResult && (
          <div className="space-y-4">
            {capturedImage1 && (
              <div className="relative w-24 h-24 mx-auto">
                <div className="w-full h-full rounded-full overflow-hidden border-4 border-white shadow-[0_8px_20px_rgba(244,114,182,0.3)]">
                  <img
                    src={capturedImage1}
                    alt="Captured lip"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute -bottom-1 -right-1 bg-white rounded-full p-1 shadow text-sm">
                  💖
                </span>
              </div>
            )}

            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1 px-3.5 py-1 bg-gradient-to-r from-rose-100 to-pink-100 border border-rose-200 text-rose-600 font-bold text-xs rounded-full">
                <span>👑</span>
                <span>魅力ポテンシャル：{singleResult.score}点</span>
              </span>
              <h2 className="text-xl font-extrabold text-rose-950 pt-1">
                {singleResult.title}
              </h2>
            </div>

            {singleResult.observedFeatures && (
              <div className="bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200/80 p-3.5 rounded-2xl text-xs text-rose-800 leading-relaxed shadow-sm">
                <span className="font-bold text-rose-500 block mb-1">
                  🔍 AIのパーツ観察メモ
                </span>
                {singleResult.observedFeatures}
              </div>
            )}

            <div className="space-y-3 bg-white/90 border border-pink-100 p-4 rounded-2xl text-sm shadow-sm">
              <div>
                <h3 className="text-rose-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>🌷</span>
                  <span>あなたの基本性格</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed">
                  {singleResult.personality}
                </p>
              </div>
              <div className="border-t border-pink-100 pt-2.5">
                <h3 className="text-amber-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>🌟</span>
                  <span>今後の成功・ハッピー運</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed">
                  {singleResult.successLuck}
                </p>
              </div>
              <div className="border-t border-pink-100 pt-2.5">
                <h3 className="text-pink-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>💌</span>
                  <span>愛され対人運・コミュニケーション</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed">
                  {singleResult.socialLuck}
                </p>
              </div>
            </div>

            <button
              onClick={reset}
              className="w-full py-3.5 bg-gradient-to-r from-pink-100 to-rose-100 hover:from-pink-200 hover:to-rose-200 text-rose-700 border border-rose-200 rounded-full text-sm font-bold transition shadow-sm"
            >
              🎀 トップにもどる
            </button>
          </div>
        )}

        {step === "result" && mode === "compatibility" && compResult && (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-3">
              {capturedImage1 && (
                <div className="relative">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-md">
                    <img src={capturedImage1} alt="1人目" className="w-full h-full object-cover" />
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                    1人目
                  </span>
                </div>
              )}

              <div className="text-2xl animate-bounce">💞</div>

              {capturedImage2 && (
                <div className="relative">
                  <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white shadow-md">
                    <img src={capturedImage2} alt="2人目" className="w-full h-full object-cover" />
                  </div>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-fuchsia-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                    2人目
                  </span>
                </div>
              )}
            </div>

            <div className="text-center space-y-1.5 pt-1">
              <span className="inline-flex items-center gap-1 px-4 py-1 bg-gradient-to-r from-fuchsia-100 to-pink-100 border border-fuchsia-200 text-fuchsia-600 font-extrabold text-xs rounded-full">
                <span>💘</span>
                <span>くちびる相性度：{compResult.compatibilityScore}%</span>
              </span>
              <h2 className="text-lg font-extrabold text-rose-950 pt-1">
                {compResult.pairTitle}
              </h2>
            </div>

            <div className="bg-gradient-to-r from-fuchsia-50 to-pink-50 border border-fuchsia-200/80 p-3.5 rounded-2xl text-xs text-rose-800 leading-relaxed shadow-sm">
              <span className="font-bold text-fuchsia-600 block mb-1">
                💋 2人の唇バランス比較
              </span>
              {compResult.lipComparison}
            </div>

            <div className="space-y-3 bg-white/90 border border-pink-100 p-4 rounded-2xl text-sm shadow-sm">
              <div>
                <h3 className="text-rose-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>❤️</span>
                  <span>恋愛・パートナーとしての相性</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed">
                  {compResult.loveCompatibility}
                </p>
              </div>
              <div className="border-t border-pink-100 pt-2.5">
                <h3 className="text-purple-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>🤝</span>
                  <span>友情・コンビとしての相性</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed">
                  {compResult.friendshipAndWork}
                </p>
              </div>
              <div className="border-t border-pink-100 pt-2.5">
                <h3 className="text-amber-500 font-bold text-xs mb-1 flex items-center gap-1">
                  <span>✨</span>
                  <span>仲が深まるラッキーアクション</span>
                </h3>
                <p className="text-rose-950/85 text-xs leading-relaxed font-medium">
                  {compResult.luckyAction}
                </p>
              </div>
            </div>

            <button
              onClick={reset}
              className="w-full py-3.5 bg-gradient-to-r from-pink-100 to-rose-100 hover:from-pink-200 hover:to-rose-200 text-rose-700 border border-rose-200 rounded-full text-sm font-bold transition shadow-sm"
            >
              🎀 トップにもどる
            </button>
          </div>
        )}
      </div>
    </main>
  );
}