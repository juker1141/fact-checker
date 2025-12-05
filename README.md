# 🌍 跨國事實查核系統 (Global Fact-Check)

一個專為揭露「假洋牌」與「誇大行銷」而設計的 AI 驅動事實查核工具。透過雙軌偵查策略，同時比對台灣在地情報與目標國原始數據，精準識別資訊不對稱的產品宣稱。

## ✨ 核心功能

### 🔍 雙軌偵查策略 (Dual-Track Investigation)
- **台灣軌道**：搜尋 PTT、Dcard、代理商背景、公司登記等在地情報
- **目標國軌道**：使用當地語言查核原始數據、官方榜單、破產紀錄等權威資訊
- **交叉比對**：智能分析兩地資訊落差，識別誤導性宣稱

### 🎯 三大偵測能力

1. **殭屍品牌偵測 (Zombie Brand Detection)**
   - 識別在台灣行銷火熱，但目標國母公司已倒閉或根本不存在該產品的品牌

2. **銷售冠軍驗證 (Sales Ranking Verification)**
   - 驗證「日本第一」、「德國熱銷」等宣稱是否與當地實際排名相符

3. **誇大行銷識別 (Marketing Exaggeration Detection)**
   - 比對台灣網紅評價與國外真實評論，識別過度誇大的行銷話術

### 📊 智能評分系統
- **90-100 分**：完全屬實，有權威佐證
- **60-80 分**：部分屬實，需澄清細節
- **40-59 分**：具誤導性，典型的假洋牌或資訊不對稱
- **0-39 分**：虛假，完全捏造的數據

## 🚀 快速開始

### 環境需求
- Node.js 18+ 
- npm / yarn / pnpm / bun

### 安裝步驟

1. **安裝依賴**
```bash
npm install
# 或
yarn install
# 或
pnpm install
```

2. **設定環境變數**

在專案根目錄建立 `.env.local` 檔案：

```env
OPENAI_API_KEY=your_openai_api_key
TAVILY_API_KEY=your_tavily_api_key
```

3. **啟動開發伺服器**

```bash
npm run dev
# 或
yarn dev
# 或
pnpm dev
# 或
bun dev
```

4. **開啟瀏覽器**

訪問 [http://localhost:3000](http://localhost:3000) 開始使用

## 📖 使用範例

### 查核範例
- 「日本熱銷 百事生可樂」
- 「德國 Balea 玻尿酸好用嗎」
- 「SANSUI 音響是日本第一品牌嗎」

### 查核流程
1. 輸入要查核的產品宣稱
2. 系統自動識別目標國家與語言
3. 同時搜尋台灣與目標國的相關資訊
4. AI 進行交叉比對與深度分析
5. 生成包含可信度評分與證據來源的完整報告

## 🛠️ 技術架構

### 前端
- **Next.js 16** - React 框架
- **React 19** - UI 函式庫
- **TypeScript** - 型別安全
- **Tailwind CSS 4** - 樣式設計
- **Framer Motion** - 動畫效果
- **Lucide React** - 圖示庫

### 後端
- **Next.js API Routes** - 伺服器端 API
- **OpenAI GPT-4o** - 智能推理與分析
- **Tavily Search API** - 網路搜尋與資料收集

### 核心流程
```
使用者輸入宣稱
    ↓
Phase 1: 雙軌戰略規劃 (識別目標國、制定搜尋策略)
    ↓
Phase 2: 平行檢索 (同時搜尋台灣與目標國資料)
    ↓
Phase 3: 深度偵探推理 (交叉比對、識別資訊落差)
    ↓
Phase 4: 報告生成 (評分、整理證據、生成報告)
    ↓
回傳結果給使用者
```

## 📁 專案結構

```
fact-checker/
├── src/
│   └── app/
│       ├── api/
│       │   └── check/
│       │       └── route.ts      # 事實查核 API 端點
│       ├── page.tsx               # 主頁面 UI
│       ├── layout.tsx             # 應用程式佈局
│       └── globals.css           # 全域樣式
├── public/                        # 靜態資源
├── package.json                   # 專案依賴
├── tsconfig.json                  # TypeScript 設定
└── README.md                      # 專案說明文件
```

## 🔧 開發指令

```bash
# 開發模式
npm run dev

# 建置生產版本
npm run build

# 啟動生產伺服器
npm start

# 執行 ESLint
npm run lint
```

## 🌐 部署

### Vercel 部署（推薦）

最簡單的部署方式是使用 [Vercel Platform](https://vercel.com/new)：

1. 將專案推送到 GitHub
2. 在 Vercel 匯入專案
3. 設定環境變數（`OPENAI_API_KEY`、`TAVILY_API_KEY`）
4. 完成部署

### 其他部署選項

參考 [Next.js 部署文件](https://nextjs.org/docs/app/building-your-application/deploying) 了解更多部署方式。

## ⚠️ 注意事項

- 本系統需要有效的 OpenAI API Key 與 Tavily API Key
- API 呼叫會產生費用，請注意使用量
- 查核結果僅供參考，不應作為唯一判斷依據
- 系統最大執行時間為 60 秒

## 📝 授權

本專案為私有專案。

## 🤝 貢獻

歡迎提出 Issue 或 Pull Request！

---

**讓資訊更透明，讓選擇更明智** ✨
