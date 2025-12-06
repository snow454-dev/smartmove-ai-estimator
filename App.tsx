import React, { useState, useEffect, useMemo } from 'react';
import { AppStep, FormData, RecognizedItem, Quote } from './types';
import { analyzeRoomImages } from './services/geminiService';
import { StepIndicator } from './components/StepIndicator';

// SVG Icons
const CameraIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
);
const TrashIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
);
const CheckCircleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-500"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
);
const LoadingSpinner = () => (
  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
);

// Constants
const BASE_MOVE_COST = 25000;
const COST_PER_M3 = 8000;
const BOX_COST = 400; // Handling cost per box
const JUNK_DISPOSAL_FEE_FACTOR = 0.5; // If buyback is 0, sometimes it costs money to dispose. Simplified here.

export default function App() {
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.INPUT);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Data State
  const [formData, setFormData] = useState<FormData>({
    fromAddress: '',
    toAddress: '',
    moveDate: '',
    images: [],
    imagePreviews: [],
  });
  
  const [analyzedItems, setAnalyzedItems] = useState<RecognizedItem[]>([]);
  const [boxCount, setBoxCount] = useState<number>(0);
  
  // Handlers
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files) as File[];
      const newPreviews: string[] = [];

      for (const file of newFiles) {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        await new Promise<void>((resolve) => {
          reader.onload = () => {
            if (reader.result) {
              newPreviews.push(reader.result as string);
            }
            resolve();
          };
        });
      }

      setFormData(prev => ({
        ...prev,
        images: [...prev.images, ...newFiles],
        imagePreviews: [...prev.imagePreviews, ...newPreviews]
      }));
    }
  };

  const removeImage = (index: number) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
      imagePreviews: prev.imagePreviews.filter((_, i) => i !== index)
    }));
  };

  const handleAnalyze = async () => {
    if (formData.imagePreviews.length === 0) {
      setError("写真を少なくとも1枚アップロードしてください");
      return;
    }
    
    setIsLoading(true);
    setError(null);
    try {
      const result = await analyzeRoomImages(formData.imagePreviews);
      setAnalyzedItems(result.items);
      setBoxCount(result.estimatedBoxCount);
      setCurrentStep(AppStep.REVIEW);
    } catch (err: any) {
      console.error(err);
      setError("AI分析に失敗しました。もう一度お試しください。");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleJunk = (itemId: string) => {
    setAnalyzedItems(prev => prev.map(item => 
      item.id === itemId ? { ...item, isJunk: !item.isJunk } : item
    ));
  };

  const calculateQuote = useMemo((): Quote => {
    // 1. Calculate Moving Cost
    // Filter out junk items from moving list
    const itemsToMove = analyzedItems.filter(i => !i.isJunk);
    const volumeCost = itemsToMove.reduce((sum, item) => sum + (item.volumeM3 * item.quantity * COST_PER_M3), 0);
    // Simple box volume calculation
    const boxVolumeCost = boxCount * 0.05 * COST_PER_M3; 
    
    // Distance multiplier simulation (randomized slightly based on address length for demo)
    const distanceMultiplier = 1 + (formData.fromAddress.length + formData.toAddress.length) * 0.01;

    const totalMoveCost = Math.round((BASE_MOVE_COST + volumeCost + boxVolumeCost) * distanceMultiplier);

    // 2. Calculate Buyback
    const junkItems = analyzedItems.filter(i => i.isJunk);
    const totalBuybackValue = junkItems.reduce((sum, item) => sum + (item.estimatedBuybackPrice * item.quantity), 0);

    return {
      baseMoveCost: BASE_MOVE_COST,
      variableMoveCost: Math.round(volumeCost + boxVolumeCost),
      totalMoveCost,
      totalBuybackValue,
      finalUserCost: totalMoveCost - totalBuybackValue
    };
  }, [analyzedItems, boxCount, formData.fromAddress, formData.toAddress]);

  const handleSubmitRequest = () => {
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
      setIsSuccess(true);
    }, 1500);
  };

  // --- RENDER FUNCTIONS ---

  const renderStep1 = () => (
    <div className="space-y-6 fade-in pb-24">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <span className="bg-blue-100 text-blue-600 w-6 h-6 rounded-full flex items-center justify-center text-sm">1</span>
          基本情報
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">現在の住所</label>
            <input 
              type="text" 
              name="fromAddress"
              value={formData.fromAddress}
              onChange={handleInputChange}
              placeholder="例：東京都世田谷区"
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">引越し先の住所</label>
            <input 
              type="text" 
              name="toAddress"
              value={formData.toAddress}
              onChange={handleInputChange}
              placeholder="例：神奈川県横浜市"
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">引越し希望日</label>
            <input 
              type="date" 
              name="moveDate"
              value={formData.moveDate}
              onChange={handleInputChange}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <span className="bg-blue-100 text-blue-600 w-6 h-6 rounded-full flex items-center justify-center text-sm">2</span>
          お部屋の写真
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          AIが荷物量を判定します。部屋全体が見渡せる写真を複数枚アップロードしてください。
        </p>
        
        <div className="grid grid-cols-3 gap-3 mb-4">
          {formData.imagePreviews.map((src, idx) => (
            <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200">
              <img src={src} alt={`Upload ${idx}`} className="w-full h-full object-cover" />
              <button 
                onClick={() => removeImage(idx)}
                className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1 hover:bg-red-500 transition-colors"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          ))}
          <label className="aspect-square flex flex-col items-center justify-center border-2 border-dashed border-blue-200 rounded-lg bg-blue-50 cursor-pointer hover:bg-blue-100 transition-colors text-blue-500">
            <CameraIcon />
            <span className="text-xs mt-1 font-bold">追加</span>
            <input 
              type="file" 
              accept="image/*" 
              multiple 
              onChange={handleFileChange} 
              className="hidden"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-600 rounded-lg text-sm border border-red-200">
          {error}
        </div>
      )}

      <div className="fixed bottom-0 left-0 w-full p-4 bg-white border-t border-slate-200 z-30">
        <div className="max-w-md mx-auto">
          <button 
            onClick={handleAnalyze}
            disabled={isLoading || formData.imagePreviews.length === 0 || !formData.fromAddress}
            className={`w-full py-3.5 rounded-xl font-bold text-lg shadow-lg flex items-center justify-center gap-2
              ${isLoading || formData.imagePreviews.length === 0 
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed' 
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white active:scale-[0.98] transition-transform'}`}
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                AI分析中...
              </>
            ) : (
              'AIで荷物を分析する'
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6 fade-in pb-32">
       <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 text-indigo-900 text-sm">
        <p className="font-bold mb-1">✨ AI分析完了</p>
        <p>写真から荷物を検出しました。「不用品」として処分・買取を希望するものにチェックを入れてください。</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 font-bold text-slate-700 flex justify-between items-center">
          <span>検出アイテム</span>
          <span className="text-xs font-normal text-slate-500">{analyzedItems.length}点</span>
        </div>
        <div className="divide-y divide-slate-100">
          {analyzedItems.map((item) => (
            <div 
              key={item.id} 
              className={`p-4 flex items-center justify-between transition-colors ${item.isJunk ? 'bg-orange-50' : 'bg-white'}`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800">{item.name}</span>
                  <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">x{item.quantity}</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {item.estimatedBuybackPrice > 0 ? (
                    <span className="text-orange-600 font-bold">買取目安: ¥{item.estimatedBuybackPrice.toLocaleString()}</span>
                  ) : (
                    <span>査定対象外</span>
                  )}
                </div>
              </div>

              <label className={`
                flex flex-col items-center justify-center p-2 rounded-lg border cursor-pointer w-20 transition-all
                ${item.isJunk 
                  ? 'border-orange-500 bg-orange-100 text-orange-700' 
                  : 'border-slate-200 hover:bg-slate-50 text-slate-400'}
              `}>
                <input 
                  type="checkbox" 
                  checked={item.isJunk}
                  onChange={() => toggleJunk(item.id)}
                  className="hidden"
                />
                <TrashIcon />
                <span className="text-[10px] font-bold mt-1 leading-tight">不用品</span>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <h3 className="font-bold text-slate-800 mb-3">📦 必要ダンボール数 (AI概算)</h3>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="text-sm text-slate-500 mb-1">衣類・小物類から推定</p>
            <div className="text-3xl font-bold text-blue-600">{boxCount} <span className="text-base text-slate-500">箱</span></div>
          </div>
          <div className="flex flex-col gap-1">
            <button 
              onClick={() => setBoxCount(p => p + 1)}
              className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600"
            >
              ＋
            </button>
            <button 
              onClick={() => setBoxCount(p => Math.max(0, p - 1))}
              className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600"
            >
              －
            </button>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 w-full p-4 bg-white border-t border-slate-200 z-30 flex gap-3">
        <div className="max-w-md mx-auto w-full flex gap-3">
          <button 
            onClick={() => setCurrentStep(AppStep.INPUT)}
            className="w-1/3 py-3 rounded-xl font-bold text-slate-600 bg-slate-100"
          >
            戻る
          </button>
          <button 
            onClick={() => setCurrentStep(AppStep.RESULT)}
            className="w-2/3 py-3 rounded-xl font-bold text-white bg-blue-600 shadow-lg hover:bg-blue-700"
          >
            見積もりを見る
          </button>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => {
    const quote = calculateQuote;
    
    if (isSuccess) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] fade-in text-center p-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircleIcon />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">依頼完了！</h2>
          <p className="text-slate-600 mb-8">
            {formData.fromAddress}近隣の優良業者5社へ<br/>見積もり依頼を送信しました。
          </p>
          <div className="bg-white p-4 rounded-xl w-full border border-slate-200 shadow-sm text-left mb-6">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">送信先</h4>
            <ul className="space-y-2 text-sm text-slate-700 font-medium">
              <li className="flex items-center gap-2">✅ サカイ引越センター</li>
              <li className="flex items-center gap-2">✅ アート引越センター</li>
              <li className="flex items-center gap-2">✅ 日本通運</li>
              <li className="flex items-center gap-2">✅ 地域の格安配送便 A社</li>
              <li className="flex items-center gap-2">✅ エコ回収パートナーズ</li>
            </ul>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="px-8 py-3 bg-slate-800 text-white rounded-lg font-bold"
          >
            トップに戻る
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-6 fade-in pb-32">
        <div className="bg-slate-800 text-white p-6 rounded-xl shadow-lg relative overflow-hidden">
           <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl"></div>
           
           <h3 className="text-sm font-medium text-slate-300 mb-1">概算見積もり総額</h3>
           <div className="text-4xl font-bold mb-4">
             ¥{quote.finalUserCost.toLocaleString()}
             <span className="text-base font-normal text-slate-400 ml-1">〜</span>
           </div>
           
           <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
             <div className="flex justify-between">
               <span className="text-slate-300">🚚 引っ越し費用</span>
               <span>¥{quote.totalMoveCost.toLocaleString()}</span>
             </div>
             <div className="flex justify-between text-green-400">
               <span className="flex items-center gap-1"><TrashIcon /> 不用品買取・相殺</span>
               <span>- ¥{quote.totalBuybackValue.toLocaleString()}</span>
             </div>
           </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h3 className="font-bold text-slate-800 mb-4">内訳詳細</h3>
          
          <div className="space-y-4">
             <div>
                <h4 className="text-xs font-bold text-slate-400 mb-2">引越し内容</h4>
                <div className="flex justify-between text-sm py-1 border-b border-slate-50">
                  <span className="text-slate-600">移動距離 (推定)</span>
                  <span className="font-medium">エリア内</span>
                </div>
                <div className="flex justify-between text-sm py-1 border-b border-slate-50">
                  <span className="text-slate-600">荷物量</span>
                  <span className="font-medium">{analyzedItems.filter(i => !i.isJunk).length}点 + 箱{boxCount}個</span>
                </div>
             </div>

             {quote.totalBuybackValue > 0 && (
               <div>
                  <h4 className="text-xs font-bold text-slate-400 mb-2">買取対象アイテム</h4>
                  {analyzedItems.filter(i => i.isJunk && i.estimatedBuybackPrice > 0).map(item => (
                    <div key={item.id} className="flex justify-between text-sm py-1">
                      <span className="text-slate-600">{item.name}</span>
                      <span className="font-medium text-green-600">¥{item.estimatedBuybackPrice.toLocaleString()}</span>
                    </div>
                  ))}
               </div>
             )}
          </div>
        </div>

        <div className="fixed bottom-0 left-0 w-full p-4 bg-white border-t border-slate-200 z-30 flex gap-3">
          <div className="max-w-md mx-auto w-full flex gap-3">
            <button 
              onClick={() => setCurrentStep(AppStep.REVIEW)}
              className="w-1/3 py-3 rounded-xl font-bold text-slate-600 bg-slate-100"
            >
              修正
            </button>
            <button 
              onClick={handleSubmitRequest}
              disabled={isLoading}
              className="w-2/3 py-3 rounded-xl font-bold text-white bg-green-600 shadow-lg hover:bg-green-700 flex justify-center items-center"
            >
              {isLoading ? '送信中...' : '提携業者に依頼する (無料)'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-md mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">
              SM
            </div>
            <h1 className="font-bold text-lg tracking-tight text-slate-800">SmartMove AI</h1>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto w-full min-h-screen relative">
        {!isSuccess && <StepIndicator currentStep={currentStep} />}
        
        <div className="p-4">
          {currentStep === AppStep.INPUT && renderStep1()}
          {currentStep === AppStep.REVIEW && renderStep2()}
          {currentStep === AppStep.RESULT && renderStep3()}
        </div>
      </main>
    </div>
  );
}