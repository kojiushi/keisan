
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  ChevronRight, 
  BarChart3, 
  ClipboardList, 
  LayoutDashboard, 
  TrendingUp, 
  Calendar, 
  Trash2,
  Lightbulb,
  ArrowLeft,
  Download,
  Database,
  Search,
  Scale,
  History,
  ArrowRight
} from 'lucide-react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Cattle, WeightRecord, View, DGResult } from './types';
import { getGrowthAnalysis } from './services/geminiService';

// --- Helper Functions ---
const calculateDGBetween = (prev: WeightRecord | null, curr: WeightRecord): { dg: number, days: number, gain: number } | null => {
  if (!prev) return null;
  const d1 = new Date(prev.date);
  const d2 = new Date(curr.date);
  const diffTime = d2.getTime() - d1.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays <= 0) return null;

  const gain = curr.weight - prev.weight;
  const dg = gain / diffDays;
  return { dg, days: diffDays, gain };
};

const calculateCurrentDG = (records: WeightRecord[]): DGResult | null => {
  if (records.length < 2) return null;
  const sorted = [...records].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const current = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  
  const result = calculateDGBetween(previous, current);
  if (!result) return null;

  return {
    currentDG: result.dg,
    periodDays: result.days,
    weightGain: result.gain,
    status: result.dg < 0.8 ? 'low' : result.dg > 1.2 ? 'high' : 'normal'
  };
};

const App: React.FC = () => {
  // --- State ---
  const [view, setView] = useState<View>('dashboard');
  const [cattles, setCattles] = useState<Cattle[]>(() => {
    const saved = localStorage.getItem('cattles');
    return saved ? JSON.parse(saved) : [];
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCattleId, setSelectedCattleId] = useState<string | null>(null);
  const [isAddingCattle, setIsAddingCattle] = useState(false);
  const [isAddingWeight, setIsAddingWeight] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // 体重入力フォーム用の一時ステート
  const [entryWeight, setEntryWeight] = useState<number | string>('');

  // --- Persistence ---
  useEffect(() => {
    localStorage.setItem('cattles', JSON.stringify(cattles));
  }, [cattles]);

  // --- Computed ---
  const filteredCattles = useMemo(() => {
    if (!searchQuery) return cattles;
    const query = searchQuery.trim();
    return cattles.filter(c => 
      c.tagId.includes(query) || // 10桁マッチ
      c.tagId.endsWith(query) || // 下5桁マッチ
      c.name.includes(query)
    );
  }, [cattles, searchQuery]);

  const selectedCattle = cattles.find(c => c.id === selectedCattleId);
  const lastRecord = selectedCattle?.records.length ? selectedCattle.records[selectedCattle.records.length - 1] : null;

  const stats = useMemo(() => {
    const total = cattles.length;
    const recordsWithDG = cattles.filter(c => c.records.length >= 2);
    const avgDG = recordsWithDG.reduce((acc, c) => {
      const dg = calculateCurrentDG(c.records);
      return acc + (dg ? dg.currentDG : 0);
    }, 0) / (recordsWithDG.length || 1);
    return { total, avgDG };
  }, [cattles]);

  // --- Handlers ---
  const handleAddCattle = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newCattle: Cattle = {
      id: crypto.randomUUID(),
      name: formData.get('name') as string,
      tagId: formData.get('tagId') as string,
      breed: formData.get('breed') as string,
      birthDate: formData.get('birthDate') as string,
      sex: formData.get('sex') as any,
      targetDG: parseFloat(formData.get('targetDG') as string) || 1.0,
      records: []
    };
    setCattles([...cattles, newCattle]);
    setIsAddingCattle(false);
  };

  const handleOpenAddWeight = () => {
    if (lastRecord) {
      setEntryWeight(lastRecord.weight);
    } else {
      setEntryWeight('');
    }
    setIsAddingWeight(true);
  };

  const handleAddWeight = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedCattleId) return;
    const formData = new FormData(e.currentTarget);
    const newRecord: WeightRecord = {
      id: crypto.randomUUID(),
      date: formData.get('date') as string,
      weight: parseFloat(entryWeight.toString())
    };
    
    setCattles(prev => prev.map(c => 
      c.id === selectedCattleId 
        ? { ...c, records: [...c.records, newRecord].sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime()) } 
        : c
    ));
    setIsAddingWeight(false);
    setAiAnalysis('');
  };

  const handleRunAiAnalysis = async () => {
    if (!selectedCattle) return;
    const dg = calculateCurrentDG(selectedCattle.records);
    if (!dg) return;
    
    setIsAnalyzing(true);
    const analysis = await getGrowthAnalysis(selectedCattle, dg);
    setAiAnalysis(analysis);
    setIsAnalyzing(false);
  };

  const deleteCattle = (id: string) => {
    if (confirm('この牛のデータを削除しますか？')) {
      setCattles(cattles.filter(c => c.id !== id));
      if (selectedCattleId === id) {
        setSelectedCattleId(null);
        setView('cattle-list');
      }
    }
  };

  const exportData = () => {
    const dataStr = JSON.stringify(cattles, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', `cowdg_export_${new Date().toISOString().split('T')[0]}.json`);
    linkElement.click();
  };

  // --- Renderers ---
  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">管理頭数</span>
            <div className="p-2 bg-emerald-50 rounded-lg"><ClipboardList className="w-5 h-5 text-emerald-600" /></div>
          </div>
          <div className="text-3xl font-bold text-slate-800">{stats.total} <span className="text-sm font-normal text-slate-400">頭</span></div>
        </div>
        
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">平均デイリーゲイン</span>
            <div className="p-2 bg-blue-50 rounded-lg"><TrendingUp className="w-5 h-5 text-blue-600" /></div>
          </div>
          <div className="text-3xl font-bold text-slate-800">{stats.avgDG.toFixed(2)} <span className="text-sm font-normal text-slate-400">kg/日</span></div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-500 uppercase">データ管理</span>
            <div className="p-2 bg-amber-50 rounded-lg"><Database className="w-5 h-5 text-amber-600" /></div>
          </div>
          <button onClick={exportData} className="flex items-center gap-2 text-amber-700 font-medium hover:underline">
            <Download className="w-4 h-4" /> データを保存
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-4">
          <Scale className="w-5 h-5 text-emerald-600" />
          <h3 className="text-lg font-bold text-slate-800">クイックデイリーゲイン計算</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase">前回記録</span>
              <History className="w-3 h-3 text-slate-300" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">測定日</label>
                <input type="date" className="w-full p-2 bg-white border border-slate-200 rounded-lg outline-none text-sm" id="q-prev-date" />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">体重(kg)</label>
                <input type="number" step="0.1" placeholder="0.0" className="w-full p-2 bg-white border border-slate-200 rounded-lg outline-none text-sm" id="q-prev-weight" />
              </div>
            </div>
          </div>
          <div className="space-y-3 p-4 bg-emerald-50 rounded-xl border border-emerald-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-600 uppercase">今回記録</span>
              <Scale className="w-3 h-3 text-emerald-400" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-emerald-400 mb-1">測定日</label>
                <input type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-2 bg-white border border-emerald-200 rounded-lg outline-none text-sm" id="q-curr-date" />
              </div>
              <div>
                <label className="block text-[10px] text-emerald-400 mb-1">体重(kg)</label>
                <input type="number" step="0.1" placeholder="0.0" className="w-full p-2 bg-white border border-emerald-200 rounded-lg outline-none text-sm font-bold text-emerald-700" id="q-curr-weight" />
              </div>
            </div>
          </div>
        </div>
        <button 
          onClick={() => {
            const d1Val = (document.getElementById('q-prev-date') as HTMLInputElement).value;
            const d2Val = (document.getElementById('q-curr-date') as HTMLInputElement).value;
            const d1 = new Date(d1Val);
            const d2 = new Date(d2Val);
            const p = parseFloat((document.getElementById('q-prev-weight') as HTMLInputElement).value);
            const c = parseFloat((document.getElementById('q-curr-weight') as HTMLInputElement).value);
            
            if (d1Val && d2Val && !isNaN(p) && !isNaN(c)) {
              const diffDays = Math.ceil(Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
              if (diffDays <= 0) alert("日付が正しくありません");
              else alert(`期間: ${diffDays}日間\n増体量: ${(c-p).toFixed(1)}kg\nデイリーゲイン: ${((c-p)/diffDays).toFixed(2)} kg/日`);
            } else {
              alert("日付と体重をすべて入力してください");
            }
          }}
          className="w-full bg-slate-800 text-white py-4 rounded-xl font-bold hover:bg-slate-900 transition-all active:scale-[0.98]"
        >
          計算する
        </button>
      </div>
    </div>
  );

  const renderCattleList = () => (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl font-bold text-slate-800">個体一覧</h2>
        <div className="flex gap-2">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="識別ID(下5桁可) / 名前で検索" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm transition-all"
            />
          </div>
          <button 
            onClick={() => setIsAddingCattle(true)}
            className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 whitespace-nowrap active:scale-95"
          >
            <Plus className="w-5 h-5" /> 新規登録
          </button>
        </div>
      </div>

      {filteredCattles.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-slate-200">
          <div className="bg-slate-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <ClipboardList className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-500 font-medium">牛が登録されていません。<br/><span className="text-sm font-normal">個体識別番号や名前で検索、または新規登録してください。</span></p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCattles.map(cattle => {
            const dg = calculateCurrentDG(cattle.records);
            const lastWeight = cattle.records.length > 0 ? cattle.records[cattle.records.length-1].weight : '---';
            
            return (
              <div 
                key={cattle.id}
                onClick={() => { setSelectedCattleId(cattle.id); setView('cattle-detail'); }}
                className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer relative group active:bg-slate-50"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-800">{cattle.name}</h3>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm text-slate-500 font-mono tracking-tighter">
                        {cattle.tagId.length > 5 ? (
                          <>
                            <span className="opacity-40">{cattle.tagId.slice(0, -5)}</span>
                            <span className="text-emerald-600 font-bold bg-emerald-50 px-0.5 rounded">{cattle.tagId.slice(-5)}</span>
                          </>
                        ) : cattle.tagId}
                      </p>
                    </div>
                  </div>
                  <div className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${dg?.status === 'low' ? 'bg-amber-100 text-amber-700' : dg?.status === 'high' ? 'bg-blue-100 text-blue-700' : dg ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                    {dg ? `DG: ${dg.currentDG.toFixed(2)}` : 'データ不足'}
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400 font-medium">最新体重: <span className="font-bold text-slate-800">{lastWeight} kg</span></span>
                  <div className="flex items-center gap-1 text-emerald-600 font-bold">
                    詳細を見る <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal for adding cattle */}
      {isAddingCattle && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 bg-emerald-600 text-white flex justify-between items-center">
              <h3 className="text-xl font-bold">個体を登録する</h3>
              <button onClick={() => setIsAddingCattle(false)} className="hover:bg-emerald-700 rounded-full p-1 transition-colors"><Plus className="w-6 h-6 rotate-45" /></button>
            </div>
            <form onSubmit={handleAddCattle} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">名前・愛称</label>
                <input required name="name" type="text" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" placeholder="例: はなこ" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">個体識別番号 (10桁推奨)</label>
                <input required name="tagId" type="text" maxLength={10} minLength={5} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none font-mono" placeholder="00000 00000" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">性別</label>
                  <select name="sex" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none">
                    <option>オス</option>
                    <option>メス</option>
                    <option>去勢</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">目標DG (kg/日)</label>
                  <input name="targetDG" step="0.1" type="number" defaultValue="0.9" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">品種</label>
                <input name="breed" type="text" defaultValue="黒毛和種" className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
              </div>
              <button type="submit" className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200">
                登録を完了する
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  const renderCattleDetail = () => {
    if (!selectedCattle) return null;
    const currentDGData = calculateCurrentDG(selectedCattle.records);
    const chartData = selectedCattle.records.map(r => ({
      date: new Date(r.date).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }),
      weight: r.weight,
    }));

    // 「前回・今回」の対比リスト用データ
    const pairHistory = [];
    for (let i = 1; i < selectedCattle.records.length; i++) {
      const prev = selectedCattle.records[i - 1];
      const curr = selectedCattle.records[i];
      const result = calculateDGBetween(prev, curr);
      if (result) {
        pairHistory.push({ prev, curr, ...result });
      }
    }
    pairHistory.reverse();

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <button onClick={() => setView('cattle-list')} className="flex items-center gap-1 text-slate-500 hover:text-emerald-600 font-medium transition-colors">
            <ArrowLeft className="w-4 h-4" /> 個体管理に戻る
          </button>
          <div className="flex gap-2">
            <button onClick={() => deleteCattle(selectedCattle.id)} className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all">
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="bg-emerald-600 p-6 text-white relative">
            <div className="flex justify-between items-start relative z-10">
              <div>
                <h2 className="text-3xl font-black">{selectedCattle.name}</h2>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded font-black tracking-widest uppercase">ID</span>
                  <span className="font-mono text-lg font-medium">{selectedCattle.tagId}</span>
                  <span className="mx-1 opacity-30">|</span>
                  <span className="text-sm font-medium opacity-90">{selectedCattle.breed}</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] opacity-70 uppercase font-black tracking-widest">目標DG</span>
                <p className="text-2xl font-black">{selectedCattle.targetDG.toFixed(2)} <span className="text-sm font-normal opacity-70">kg/d</span></p>
              </div>
            </div>
          </div>
          
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">現在のDG</span>
              <p className={`text-4xl font-black ${currentDGData && currentDGData.currentDG >= selectedCattle.targetDG ? 'text-emerald-600' : 'text-slate-800'}`}>
                {currentDGData ? currentDGData.currentDG.toFixed(2) : '--'} <span className="text-sm font-normal text-slate-400">kg/d</span>
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">期間増体量</span>
              <p className="text-4xl font-black text-slate-800">
                {currentDGData ? currentDGData.weightGain.toFixed(1) : '--'} <span className="text-sm font-normal text-slate-400">kg</span>
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">測定間隔</span>
              <p className="text-4xl font-black text-slate-800">
                {currentDGData ? currentDGData.periodDays : '--'} <span className="text-sm font-normal text-slate-400">日</span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-[380px]">
            <h3 className="text-lg font-bold mb-6 text-slate-800 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-600" /> 体重推移グラフ
            </h3>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="80%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#cbd5e1" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#cbd5e1" fontSize={10} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area type="monotone" dataKey="weight" stroke="#059669" strokeWidth={4} fillOpacity={1} fill="url(#colorWeight)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-300 font-medium">グラフを表示するためのデータがありません</div>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col h-[380px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-600" /> 測定履歴 (前回・今回)
              </h3>
              <button 
                onClick={handleOpenAddWeight}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 active:scale-95"
              >
                <Plus className="w-4 h-4" /> 測定を追加
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
              {pairHistory.length > 0 ? (
                pairHistory.map((item, idx) => (
                  <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-100 hover:border-emerald-200 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">期間</span>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                          {new Date(item.prev.date).toLocaleDateString()}
                          <ArrowRight className="w-3 h-3 text-slate-300" />
                          {new Date(item.curr.date).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-[10px] font-black text-slate-500">
                        {item.days}日間
                      </div>
                    </div>
                    <div className="flex items-end justify-between">
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <span className="block text-[8px] text-slate-400 font-bold uppercase">前回</span>
                          <span className="text-sm font-bold text-slate-400 italic">{item.prev.weight}kg</span>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-200" />
                        <div className="text-center">
                          <span className="block text-[8px] text-emerald-500 font-bold uppercase">今回</span>
                          <span className="text-lg font-black text-slate-800">{item.curr.weight}kg</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="block text-[8px] text-emerald-600 font-bold uppercase tracking-widest">デイリーゲイン</span>
                        <span className="text-xl font-black text-emerald-600">+{item.dg.toFixed(2)}</span>
                        <span className="text-[10px] font-bold text-emerald-400 ml-1">kg/d</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : selectedCattle.records.length === 1 ? (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase">最初の測定</span>
                    <span className="text-xs font-bold text-slate-600">{new Date(selectedCattle.records[0].date).toLocaleDateString()}</span>
                  </div>
                  <span className="text-xl font-black text-slate-800">{selectedCattle.records[0].weight} kg</span>
                  <p className="text-[10px] text-slate-400 mt-1 italic">※DGを計算するには2回目以降の測定が必要です。</p>
                </div>
              ) : (
                <p className="text-center text-slate-300 py-12 font-medium">測定履歴がありません</p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
            <Lightbulb className="w-32 h-32 text-emerald-600" />
          </div>
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-amber-100 p-2.5 rounded-xl text-amber-600 shadow-sm shadow-amber-100">
                <Lightbulb className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800">Gemini AI による発育診断</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Smart Growth Analysis</p>
              </div>
            </div>
            <button 
              onClick={handleRunAiAnalysis} 
              disabled={isAnalyzing || selectedCattle.records.length < 2}
              className={`px-8 py-3 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${isAnalyzing ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-100 hover:shadow-emerald-200'}`}
            >
              {isAnalyzing ? '分析中...' : '診断を開始する'}
            </button>
          </div>
          <div className="min-h-[100px] flex items-center justify-center">
            {aiAnalysis ? (
              <div className="w-full bg-emerald-50/50 p-6 rounded-2xl border border-emerald-100 text-slate-800 leading-relaxed text-lg font-medium">
                {aiAnalysis}
              </div>
            ) : (
              <div className="text-center max-w-sm">
                <p className="text-slate-400 font-medium">
                  {selectedCattle.records.length < 2 
                    ? "分析を行うには、少なくとも2回以上の測定記録が必要です。新しい体重を記録してください。" 
                    : "AIが現在の成長ペース、期間増体量、目標DGを比較し、育成アドバイスを提供します。"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Modal for adding weight (Input focused) */}
        {isAddingWeight && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
              <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                <div className="flex flex-col">
                  <h3 className="text-lg font-black tracking-tight">体重を記録</h3>
                  <div className="flex items-center gap-2 opacity-70">
                    <span className="text-[10px] font-black bg-white/20 px-1 rounded uppercase">{selectedCattle.name}</span>
                    <span className="text-[10px] font-mono tracking-tighter">ID:{selectedCattle.tagId.slice(-5)}</span>
                  </div>
                </div>
                <button onClick={() => setIsAddingWeight(false)} className="hover:bg-slate-800 rounded-full p-2 transition-colors">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              <form onSubmit={handleAddWeight} className="p-6 space-y-6">
                {lastRecord && (
                  <div className="flex items-center gap-4">
                    <div className="flex-1 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-center">
                      <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">前回値 ({new Date(lastRecord.date).toLocaleDateString()})</span>
                      <span className="text-xl font-black text-slate-400 italic">{lastRecord.weight}<span className="text-xs font-normal not-italic ml-0.5">kg</span></span>
                    </div>
                    <div className="p-2 bg-emerald-100 rounded-full text-emerald-600">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                    <div className="flex-1 bg-emerald-50 p-4 rounded-2xl border border-emerald-100 text-center">
                      <span className="block text-[8px] font-black text-emerald-400 uppercase tracking-widest mb-1">今回の記録</span>
                      <span className="text-xl font-black text-emerald-700 underline decoration-2 decoration-emerald-200 underline-offset-4">{entryWeight}<span className="text-xs font-normal ml-0.5">kg</span></span>
                    </div>
                  </div>
                )}
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">測定日</label>
                    <input required name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none text-slate-800 font-bold focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">体重 (kg)</label>
                      <span className="text-[10px] text-emerald-500 font-black italic">前回値をベースに調整</span>
                    </div>
                    <input 
                      required 
                      name="weight" 
                      type="number" 
                      step="0.1" 
                      value={entryWeight}
                      onChange={(e) => setEntryWeight(e.target.value)}
                      className="w-full p-5 bg-emerald-50 border-2 border-emerald-200 rounded-2xl focus:ring-0 focus:border-emerald-500 outline-none text-5xl font-black text-emerald-700 text-center" 
                      autoFocus 
                    />
                    <div className="grid grid-cols-4 gap-2 mt-4">
                      {[-5.0, -1.0, -0.5, -0.1, +0.1, +0.5, +1.0, +5.0].map(diff => (
                        <button 
                          key={diff}
                          type="button"
                          onClick={() => setEntryWeight(prev => {
                            const val = (parseFloat(prev.toString()) || 0) + diff;
                            return Math.max(0, parseFloat(val.toFixed(1)));
                          })}
                          className={`py-3 text-[10px] font-black rounded-xl border-2 transition-all active:scale-90 ${diff > 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100' : 'bg-rose-50 border-rose-100 text-rose-500 hover:bg-rose-100'}`}
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                
                <button type="submit" className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black text-lg hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200 active:scale-95">
                  記録を保存する
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-24 md:pb-6 selection:bg-emerald-100 selection:text-emerald-900">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-40 transition-all">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2.5 rounded-2xl text-white shadow-xl shadow-emerald-200 active:scale-90 transition-transform">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 leading-none tracking-tight">CowDG Master</h1>
              <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1.5 opacity-70">Growth Analytics</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <button onClick={() => setView('dashboard')} className={`text-xs font-black uppercase tracking-widest transition-all hover:opacity-100 ${view === 'dashboard' ? 'text-emerald-600 border-b-2 border-emerald-500 pb-1' : 'text-slate-400 opacity-60'}`}>Dashboard</button>
            <button onClick={() => setView('cattle-list')} className={`text-xs font-black uppercase tracking-widest transition-all hover:opacity-100 ${view === 'cattle-list' || view === 'cattle-detail' ? 'text-emerald-600 border-b-2 border-emerald-500 pb-1' : 'text-slate-400 opacity-60'}`}>Cattle Management</button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 md:py-10 animate-in fade-in slide-in-from-bottom-2 duration-500">
        {view === 'dashboard' && renderDashboard()}
        {view === 'cattle-list' && renderCattleList()}
        {view === 'cattle-detail' && renderCattleDetail()}
      </main>

      {/* Mobile Navigation */}
      <nav className="md:hidden fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-sm bg-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-white/5 p-2 rounded-[2.5rem] z-50 flex items-center justify-between px-6 backdrop-blur-sm">
        <button 
          onClick={() => { setView('dashboard'); window.scrollTo({top: 0, behavior: 'smooth'}); }}
          className={`p-4 rounded-full transition-all active:scale-90 ${view === 'dashboard' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/50' : 'text-slate-500 hover:text-slate-300'}`}
        >
          <LayoutDashboard className="w-6 h-6" />
        </button>
        <button 
          onClick={() => { setView('cattle-list'); window.scrollTo({top: 0, behavior: 'smooth'}); }}
          className={`p-4 rounded-full transition-all active:scale-90 ${view === 'cattle-list' || view === 'cattle-detail' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/50' : 'text-slate-500 hover:text-slate-300'}`}
        >
          <ClipboardList className="w-6 h-6" />
        </button>
        <div className="w-[1px] h-8 bg-white/10 mx-2" />
        <button 
          onClick={() => setIsAddingCattle(true)}
          className="p-4 rounded-full text-slate-500 hover:text-emerald-400 active:scale-90 transition-all"
        >
          <Plus className="w-7 h-7" />
        </button>
      </nav>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
};

export default App;
