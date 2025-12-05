import { NextResponse } from 'next/server';
import { OpenAI } from 'openai';
import { tavily } from '@tavily/core';

// 設定最大執行時間為 60 秒
export const maxDuration = 60;

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

// 定義證據的介面
interface EvidenceItem {
  title: string;
  url: string;
  content: string;
  source_region: 'TW' | 'TARGET'; // 標記來源是台灣還是目標國
}

export async function POST(req: Request) {
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return NextResponse.json({ error: '無效的 JSON 格式' }, { status: 400 });
  }

  const { claim } = body;
  if (!claim) return NextResponse.json({ error: '請輸入宣稱' }, { status: 400 });

  const stream = new ReadableStream({
    async start(controller) {
      // 輔助函式：發送步驟給前端顯示
      const sendStep = (msg: string) => {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: 'step', message: msg })}\n\n`));
      };

      try {
        // ==========================================
        // Phase 1: 雙軌戰略規劃 (The Dual-Track Planner)
        // ==========================================
        sendStep('🧠 正在啟動雙軌偵查：同時分析「台灣背景」與「跨國數據」...');

        const planCompletion = await openai.chat.completions.create({
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: `你是精通多國語言的「開源情報 (OSINT) 專家」。
              你的任務是針對一個產品宣稱，制定「台灣」與「來源國」兩地的搜查計畫，以揭穿「假洋牌」或「誇大行銷」。

              請執行以下思考步驟：
              1. **國籍識別**：判斷產品聲稱來自哪個國家？(例如：SANSUI->日本；Balea->德國)。
              2. **台灣軌道 (Local Intel)**：針對台灣市場，找出「代理商背景」、「PTT/Dcard 網友踢爆」、「公司登記」等關鍵字。
              3. **目標國軌道 (Target Intel)**：針對來源國，找出「破產/倒閉紀錄」、「當地真實銷量 (Amazon/Kakaku)」、「官方榜單」等關鍵字。並強制翻譯成當地語言。

              回傳 JSON 格式：
              {
                "target_country": "目標國家 (如 Japan)",
                "target_language": "搜尋語言 (如 Japanese)",
                "taiwan_queries": ["台灣搜尋句1 (如: 某某品牌 PTT)", "台灣搜尋句2 (如: 某某品牌 代理商)"],
                "target_queries": ["當地語言搜尋句1", "當地語言搜尋句2", "當地語言搜尋句3"]
              }`
            },
            { role: 'user', content: claim }
          ],
          response_format: { type: 'json_object' },
        });

        const plan = JSON.parse(planCompletion.choices[0].message.content || '{}');
        
        sendStep(`🌍 鎖定目標：${plan.target_country}。\n🚀 台灣軌道：搜尋輿論與代理商背景...\n🚀 海外軌道：使用 ${plan.target_language} 查核原始數據...`);
        console.log(`[Phase 1] Dual-Track Plan:`, plan);

        // ==========================================
        // Phase 2: 平行檢索 (Parallel Dual-Search)
        // ==========================================
        
        // 定義搜尋函式
        const performSearch = async (queries: string[], region: 'TW' | 'TARGET'): Promise<EvidenceItem[]> => {
            const searchPromises = queries.map(q => 
                tvly.search(q, { 
                    search_depth: 'advanced', 
                    max_results: 3, // 每個關鍵字找 3 篇
                })
            );
            const rawResults = await Promise.all(searchPromises);
            
            // 攤平並格式化結果
            const items: EvidenceItem[] = [];
            rawResults.forEach(res => {
                if (res.results && Array.isArray(res.results)) {
                    res.results.forEach((r: any) => {
                        items.push({
                            title: r.title,
                            url: r.url,
                            content: r.content ? r.content.slice(0, 800) : "無內容", // 稍微縮減字數以節省 token
                            source_region: region
                        });
                    });
                }
            });
            return items;
        };

        // 同時執行兩邊的搜尋 (最耗時的步驟並行處理)
        const [twEvidence, targetEvidence] = await Promise.all([
            performSearch(plan.taiwan_queries || [], 'TW'),
            performSearch(plan.target_queries || [], 'TARGET')
        ]);

        // 合併並去重 (以 URL 為 key)
        const uniqueDocs = new Map<string, EvidenceItem>();
        [...twEvidence, ...targetEvidence].forEach(item => {
            if (!uniqueDocs.has(item.url)) {
                uniqueDocs.set(item.url, item);
            }
        });

        const evidenceList = Array.from(uniqueDocs.values());
        
        if (evidenceList.length === 0) {
            throw new Error("雙軌搜尋皆無結果，請檢查關鍵字是否過於冷門。");
        }

        // 將證據分類整理成文字給 AI
        const twContext = evidenceList.filter(e => e.source_region === 'TW').map((e, i) => `[TW-${i+1}] ${e.title} (${e.url}): ${e.content}`).join('\n\n');
        const targetContext = evidenceList.filter(e => e.source_region === 'TARGET').map((e, i) => `[TARGET-${i+1}] ${e.title} (${e.url}): ${e.content}`).join('\n\n');

        const fullContext = `=== 區域 A: 台灣在地情報 (PTT/代理商/公司資料) ===\n${twContext}\n\n=== 區域 B: 目標國原始情報 (官方數據/當地新聞) ===\n${targetContext}`;

        sendStep(`📚 搜集完成！\n🇹🇼 台灣資料：${evidenceList.filter(e => e.source_region === 'TW').length} 篇\n🏳️ 海外資料：${evidenceList.filter(e => e.source_region === 'TARGET').length} 篇\n🕵️ 進入交叉比對模式...`);
        
        // ==========================================
        // Phase 3: 深度偵探推理 (The Cross-Reference Detective)
        // ==========================================
        const thinkingCompletion = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [
              {
                role: 'system',
                content: `你是一名專精於打擊「資訊不對稱」的調查記者。請閱讀下方的「台灣 vs 目標國」雙軌證據庫，撰寫一份內部調查筆記。
  
                你的核心任務是進行【交叉比對 (Cross-Reference)】：
  
                1. **殭屍品牌偵測 (Zombie Brand Check)**：
                   - 如果「台灣情報」顯示該品牌在台灣行銷火熱，但「目標國情報」顯示該母公司早已倒閉(Bankrupt)或當地根本沒賣此型號。
                   - **結論**：判定為「商標授權貼牌」，這是高度誤導。
  
                2. **銷售冠軍驗證**：
                   - 如果宣稱「日本第一」，但「目標國情報」中的 Amazon Ranking/榜單中完全找不到該品牌。
                   - **結論**：判定為「虛假宣稱」。
  
                3. **基準線比較**：
                   - 如果台灣網紅說「超神/超有效」，但國外評論顯示「這只是普通開架產品」。
                   - **結論**：判定為「誇大行銷」。

                請用「繁體中文」撰寫，結構如下：
                - **事實查核摘要**：一句話講完結論。
                - **台灣/目標國資訊落差**：具體指出哪裡對不上（例如：台灣說日本第一，但日本查無此物）。
                - **最終判斷邏輯**：為什麼你覺得是真/假。`
              },
              { role: 'user', content: `宣稱: "${claim}"\n\n證據庫:\n${fullContext}` }
            ]
          });

        const investigationNotes = thinkingCompletion.choices[0].message.content;
        
        console.log(`[Phase 3] Investigation Notes:\n`, investigationNotes);

        sendStep('⚖️ 交叉比對結束，正在生成最終判決...');

        // ==========================================
        // Phase 4: 報告生成 (The Report Generator)
        // ==========================================
        const finalCompletion = await openai.chat.completions.create({
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: `你是一名報告編輯。請根據調查筆記整理 JSON 報告。

              評分邏輯 (Trust Score)：
              - **90-100 (完全屬實)**：台灣與國外數據一致，且有權威榜單佐證。
              - **60-80 (部分屬實/需澄清)**：事實存在，但形容詞誇大。
              - **40-59 (具誤導性)**：典型的「假洋牌」或「殭屍品牌」請落在這裡。利用資訊不對稱誤導消費者。
              - **0-39 (虛假)**：完全捏造的數據或獎項。

              JSON Schema:
              {
                "status": "string (屬實/部分屬實/具誤導性/虛假)",
                "trust_score": number,
                "reasoning": "string (繁體中文總結，特別強調國內外資訊的落差)",
                "evidence_links": [ {"title": "string", "url": "string", "source": "TW/Target"} ]
              }`
            },
            { 
              role: 'user', 
              content: `調查筆記:\n${investigationNotes}\n\n原始證據列表:\n${JSON.stringify(evidenceList)}` 
            }
          ],
          response_format: { type: 'json_object' },
        });
  
          const finalReport = JSON.parse(finalCompletion.choices[0].message.content || '{}');

        // 回傳最終結果
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: 'result', data: finalReport })}\n\n`));

      } catch (e: any) {
        console.error("查核過程發生錯誤:", e);
        
        const errorReport = {
            status: "系統錯誤",
            reasoning: `很抱歉，在查核過程中發生錯誤。原因：${e.message || '未知錯誤'}`,
            evidence_links: []
        };
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ type: 'result', data: errorReport })}\n\n`));
      } finally {
        controller.close();
      }
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}