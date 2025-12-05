'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, CheckCircle, XCircle, AlertTriangle, HelpCircle, Search, Globe, FileText } from 'lucide-react';

interface Report {
  status: '屬實' | '部分屬實' | '虛假' | '無法證實';
  trust_score: number;
  reasoning: string;
  evidence_links: { title: string; url: string }[];
}

interface Message {
  role: 'user' | 'assistant';
  content?: string;
  steps?: string[]; // 紀錄思考過程
  report?: Report;
}

export default function Home() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 自動捲動到底部
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userClaim = input;
    setInput('');
    setIsLoading(true);

    // 加入使用者訊息
    setMessages(prev => [...prev, { role: 'user', content: userClaim }]);
    
    // 加入一個空的 AI 訊息
    setMessages(prev => [...prev, { role: 'assistant', steps: [] }]);

    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: userClaim }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) return;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              // --- 修正重點開始 ---
              setMessages(prev => {
                // 1. 複製整個陣列
                const newMsgs = [...prev];
                const lastIdx = newMsgs.length - 1;
                
                // 2. 務必複製「最後一個訊息物件」，切斷與舊狀態的參照連結
                const lastMsg = { ...newMsgs[lastIdx] };

                if (data.type === 'step') {
                  // 檢查是否已經有這個步驟 (防止重複渲染的雙重保險)
                  const currentSteps = lastMsg.steps || [];
                  if (!currentSteps.includes(data.message)) {
                     lastMsg.steps = [...currentSteps, data.message];
                  }
                } else if (data.type === 'result') {
                  lastMsg.report = data.data;
                }

                // 3. 把複製並修改好的物件放回陣列
                newMsgs[lastIdx] = lastMsg;
                return newMsgs;
              });
              // --- 修正重點結束 ---
              
            } catch (e) {
              console.error("解析 JSON 失敗", e);
            }
          }
        }
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white border-b p-4 shadow-sm sticky top-0 z-10">
        <h1 className="text-xl font-bold text-center text-blue-600 flex items-center justify-center gap-2">
          <Globe className="w-6 h-6" />
          跨國事實查核系統 (Global Fact-Check)
        </h1>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 max-w-3xl mx-auto w-full">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <Search className="w-16 h-16 mx-auto mb-4 opacity-20" />
            <p>請輸入你想查核的跨國產品宣稱...</p>
            <p className="text-sm mt-2">例如：「日本熱銷 百事生可樂」、「德國 Balea 玻尿酸好用嗎」</p>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'user' ? (
              <div className="bg-blue-600 text-white px-4 py-2 rounded-2xl rounded-tr-none max-w-[80%] shadow-md">
                {msg.content}
              </div>
            ) : (
              <div className="w-full max-w-2xl">
                {/* 思考過程 (Steps) */}
                {msg.steps && msg.steps.length > 0 && !msg.report && (
                  <div className="mb-4 space-y-2">
                    {msg.steps.map((step, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-2 text-sm text-gray-500 animate-pulse">
                        <div className="w-2 h-2 bg-blue-400 rounded-full" />
                        {step}
                      </div>
                    ))}
                  </div>
                )}

                {/* 最終報告卡片 (Report Card) */}
                {msg.report && <ResultCard report={msg.report} />}
              </div>
            )}
          </div>
        ))}
        <div ref={scrollRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="輸入要查核的內容..."
            className="w-full p-4 pr-12 rounded-full border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            disabled={isLoading}
          />
          <button 
            type="submit" 
            disabled={isLoading || !input.trim()}
            className="absolute right-2 p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:bg-gray-300 transition-colors"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

// --- 子元件：結果顯示卡片 ---
function ResultCard({ report }: { report: Report }) {
  // 根據分數決定顏色
  const getScoreColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 50) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const scoreColor = getScoreColor(report.trust_score);
  
  // 狀態設定
  const statusConfig = {
    '屬實': { color: 'bg-green-50 text-green-700 border-green-200', icon: CheckCircle },
    '部分屬實': { color: 'bg-yellow-50 text-yellow-700 border-yellow-200', icon: AlertTriangle },
    '虛假': { color: 'bg-red-50 text-red-700 border-red-200', icon: XCircle },
    '無法證實': { color: 'bg-gray-50 text-gray-700 border-gray-200', icon: HelpCircle },
  }[report.status] || { color: 'bg-gray-50', icon: HelpCircle };

  const Icon = statusConfig.icon;

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header 區域 */}
      <div className={`px-6 py-4 border-b flex items-center justify-between ${statusConfig.color}`}>
        <div className="flex items-center gap-3">
          <Icon className="w-6 h-6" />
          <h2 className="text-xl font-bold">{report.status}</h2>
        </div>
        {/* 分數大字顯示 */}
        <div className="text-2xl font-black opacity-80">
          {report.trust_score}<span className="text-sm font-medium">% 可信度</span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* 可信度計量條 (Progress Bar) */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-gray-400 uppercase font-semibold">
            <span>Fake</span>
            <span>True</span>
          </div>
          <div className="h-4 w-full bg-gray-200 rounded-full overflow-hidden shadow-inner relative">
             {/* 背景刻度線 (裝飾用) */}
             <div className="absolute inset-0 grid grid-cols-4 divide-x divide-white/20">
                <div /><div /><div /><div />
             </div>
             {/* 實際進度條 */}
            <div 
              className={`h-full ${scoreColor} transition-all duration-1000 ease-out flex items-center justify-end pr-1`}
              style={{ width: `${report.trust_score}%` }}
            >
                {/* 讓進度條有個小光暈效果 */}
                <div className="w-1 h-full bg-white/30" />
            </div>
          </div>
        </div>

        {/* 分析報告 */}
        <div>
          <h3 className="text-sm font-semibold text-gray-400 mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4" /> 深度調查報告
          </h3>
          <p className="text-gray-700 leading-relaxed text-justify bg-gray-50 p-4 rounded-lg border border-gray-100">
            {report.reasoning}
          </p>
        </div>

        {/* 證據來源 */}
        {report.evidence_links && report.evidence_links.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-gray-500 mb-3 uppercase flex items-center gap-1">
                <Globe className="w-3 h-3" /> 關鍵證據來源
            </h3>
            <div className="grid gap-2">
              {report.evidence_links.map((link, i) => (
                <a 
                  key={i}
                  href={link.url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="group block p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all"
                >
                  <div className="text-sm font-medium text-gray-900 group-hover:text-blue-700 truncate">
                    {link.title || link.url}
                  </div>
                  <div className="text-xs text-gray-400 truncate mt-1">
                    {link.url}
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}