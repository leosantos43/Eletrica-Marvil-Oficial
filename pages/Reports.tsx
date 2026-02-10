
import React, { useState, useEffect, useMemo } from 'react';
import { FileText, Calendar, Filter, Download, Printer, Loader2, Briefcase, DollarSign, CheckSquare, MapPin, ExternalLink, Zap } from 'lucide-react';
import { supabase } from '../services/supabase';
import { Project, Checklist, FinanceEntry } from '../types';
import { useAuth } from '../context/AuthContext';

const Reports = () => {
  const { user } = useAuth();
  
  // Selection States
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Data States
  const [projects, setProjects] = useState<Project[]>([]);
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [finance, setFinance] = useState<FinanceEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Helper: format YYYY-MM-DD to DD/MM/YYYY
  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const fetchBaseData = async () => {
      const { data } = await supabase.from('projects').select('*').order('nome');
      if (data) setProjects(data);
  };

  useEffect(() => {
      fetchBaseData();
  }, []);

  const generateReport = async () => {
      setLoading(true);
      try {
          // Checklists
          let chkQuery = supabase.from('checklists').select(`
              *,
              checklist_templates ( nome ),
              projects ( nome ),
              profiles ( name )
          `).gte('data_referencia', startDate).lte('data_referencia', endDate);
          
          if (selectedProjectId !== 'all') {
              chkQuery = chkQuery.eq('obra_id', selectedProjectId);
          }
          
          const { data: chks } = await chkQuery;
          
          // Finance
          let finQuery = supabase.from('finance_entries').select('*').gte('data', startDate).lte('data', endDate);
          
          if (selectedProjectId !== 'all') {
              finQuery = finQuery.eq('obra_id', selectedProjectId);
          }

          const { data: fins } = await finQuery;

          if (chks) {
              setChecklists(chks.map((c: any) => ({
                  ...c,
                  template_nome: c.checklist_templates?.nome,
                  obra_nome: c.projects?.nome,
                  responsavel_nome: c.profiles?.name
              })));
          }

          if (fins) setFinance(fins);

      } catch (err) {
          console.error(err);
          alert('Erro ao gerar relatório.');
      } finally {
          setLoading(false);
      }
  };

  // Grouped and Sorted Checklists
  const groupedChecklists = useMemo(() => {
    const groups: Record<string, Checklist[]> = {};
    checklists.forEach(chk => {
        const key = chk.obra_nome || 'Obra não identificada';
        if (!groups[key]) groups[key] = [];
        groups[key].push(chk);
    });
    return Object.keys(groups).sort().reduce((obj, key) => {
        obj[key] = groups[key];
        return obj;
    }, {} as Record<string, Checklist[]>);
  }, [checklists]);

  // Grouped and Sorted Finance
  const groupedFinance = useMemo(() => {
    const groups: Record<string, FinanceEntry[]> = {};
    finance.forEach(entry => {
        const proj = projects.find(p => p.id === entry.obra_id);
        const key = proj?.nome || 'Obra não identificada';
        if (!groups[key]) groups[key] = [];
        groups[key].push(entry);
    });
    return Object.keys(groups).sort().reduce((obj, key) => {
        obj[key] = groups[key];
        return obj;
    }, {} as Record<string, FinanceEntry[]>);
  }, [finance, projects]);

  const totals = useMemo(() => {
      const income = finance.filter(f => f.tipo === 'receita').reduce((acc, f) => acc + Number(f.valor), 0);
      const expense = finance.filter(f => f.tipo === 'despesa').reduce((acc, f) => acc + Number(f.valor), 0);
      return { income, expense, balance: income - expense };
  }, [finance]);

  const handlePrint = () => {
      window.print();
  };

  const selectedProjectName = selectedProjectId === 'all' ? 'Todas as Obras' : projects.find(p => p.id === selectedProjectId)?.nome || 'Obra';

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Configuration Header - Hidden on Print */}
      <div className="bg-secondary p-6 rounded-xl border border-gray-800 shadow-lg print:hidden">
        <div className="flex items-center gap-3 mb-6">
            <FileText className="text-primary" size={24} />
            <h1 className="text-xl font-bold text-white">Central de Relatórios</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Obra</label>
                <select 
                    value={selectedProjectId} 
                    onChange={e => setSelectedProjectId(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:border-primary focus:outline-none"
                >
                    <option value="all">Todas as Obras</option>
                    {projects.map(p => (
                        <option key={p.id} value={p.id}>{p.nome}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Data Início</label>
                <input 
                    type="date" 
                    value={startDate} 
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:border-primary"
                />
            </div>

            <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase">Data Fim</label>
                <input 
                    type="date" 
                    value={endDate} 
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2 text-white focus:border-primary"
                />
            </div>

            <div className="flex gap-2">
                <button 
                    onClick={generateReport}
                    disabled={loading}
                    className="flex-1 bg-primary hover:bg-orange-600 text-white font-bold py-2.5 rounded-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                >
                    {loading ? <Loader2 className="animate-spin" size={20} /> : <Zap size={18} />}
                    Gerar
                </button>
                <button 
                    onClick={handlePrint}
                    disabled={checklists.length === 0 && finance.length === 0}
                    className="p-2.5 bg-gray-800 text-white rounded-lg hover:bg-gray-700 disabled:opacity-30 border border-gray-700"
                    title="Imprimir / PDF"
                >
                    <Printer size={20} />
                </button>
            </div>
        </div>
      </div>

      {/* Report Content - Visible on screen and print */}
      {(checklists.length > 0 || finance.length > 0) ? (
          <div className="bg-white p-8 md:p-12 rounded-xl shadow-2xl print:shadow-none print:p-0 animate-fade-in font-serif text-slate-900 print:rounded-none overflow-visible h-auto min-h-screen">
              
              {/* Report Header */}
              <div className="flex justify-between items-start border-b-2 border-slate-200 pb-6 mb-8">
                  <div>
                      <h2 className="text-3xl font-black uppercase tracking-tighter text-slate-900">Elétrica Marvil</h2>
                      <p className="text-slate-500 text-sm font-sans">Gestão de Obras Elétricas</p>
                  </div>
                  <div className="text-right font-sans">
                      <h3 className="text-lg font-bold uppercase text-primary">Relatório Gerencial</h3>
                      <p className="text-xs text-slate-500">{formatDateDisplay(startDate)} - {formatDateDisplay(endDate)}</p>
                      <p className="text-xs font-bold mt-1 text-slate-800">{selectedProjectName}</p>
                  </div>
              </div>

              {/* Financial Summary Section */}
              <div className="mb-10 break-inside-avoid">
                  <h4 className="text-sm font-black uppercase text-slate-400 mb-4 border-l-4 border-primary pl-2 font-sans">1. Resumo Financeiro Global</h4>
                  <div className="grid grid-cols-3 gap-6 font-sans">
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <p className="text-[10px] text-slate-500 font-bold uppercase">Total Recebido</p>
                          <p className="text-xl font-bold text-emerald-700">R$ {totals.income.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <p className="text-[10px] text-slate-500 font-bold uppercase">Total Despesas</p>
                          <p className="text-xl font-bold text-rose-700">R$ {totals.expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className={`p-4 rounded-lg border ${totals.balance >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                          <p className="text-[10px] text-slate-500 font-bold uppercase">Saldo Líquido</p>
                          <p className={`text-xl font-bold ${totals.balance >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
                              R$ {totals.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                      </div>
                  </div>
              </div>

              {/* Checklist Section Agrupada */}
              <div className="mb-10">
                  <h4 className="text-sm font-black uppercase text-slate-400 mb-6 border-l-4 border-primary pl-2 font-sans">2. Atividades e Checklists por Obra</h4>
                  
                  {Object.keys(groupedChecklists).map((obraNome) => (
                      <div key={obraNome} className="mb-8 last:mb-0 break-inside-avoid-page">
                          <h5 className="text-xs font-bold uppercase text-slate-800 bg-slate-100 py-1.5 px-3 rounded mb-4 font-sans border-l-2 border-slate-400">
                              Obra: {obraNome}
                          </h5>
                          <div className="space-y-4 font-sans pl-4">
                              {groupedChecklists[obraNome].map((chk) => (
                                  <div key={chk.id} className="border border-slate-100 p-4 rounded-lg bg-slate-50/50 break-inside-avoid">
                                      <div className="flex justify-between items-start mb-2">
                                          <div>
                                              <p className="text-sm font-bold text-slate-900">{chk.template_nome}</p>
                                          </div>
                                          <div className="text-right">
                                              <p className="text-xs font-bold text-slate-700">{formatDateDisplay(chk.data_referencia)}</p>
                                              <p className="text-[10px] text-slate-500">{chk.responsavel_nome}</p>
                                          </div>
                                      </div>
                                      
                                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 mt-2">
                                          {Object.entries(chk.respostas || {}).map(([key, val]: [string, any]) => {
                                              if (typeof val === 'object' && val?.lat) {
                                                  return (
                                                      <div key={key} className="flex items-center gap-1 text-[10px] text-primary font-bold">
                                                          <MapPin size={10} /> GPS Registrado
                                                      </div>
                                                  );
                                              }
                                              if (key.endsWith('_obs')) return null;
                                              return (
                                                  <div key={key} className="text-[10px] text-slate-600 truncate border-l border-slate-300 pl-2">
                                                      <span className="font-bold text-slate-400 mr-1">{key}:</span>
                                                      {val === true ? '✅ Sim' : val === false ? '❌ Não' : val}
                                                  </div>
                                              );
                                          })}
                                      </div>
                                  </div>
                              ))}
                          </div>
                      </div>
                  ))}
                  
                  {checklists.length === 0 && <p className="text-xs text-slate-400 italic font-sans">Nenhum checklist no período.</p>}
              </div>

              {/* Finance Table Section Agrupada */}
              <div className="mb-10">
                  <h4 className="text-sm font-black uppercase text-slate-400 mb-6 border-l-4 border-primary pl-2 font-sans">3. Detalhamento Financeiro por Obra</h4>
                  
                  {Object.keys(groupedFinance).map((obraNome) => {
                      const obraEntries = groupedFinance[obraNome];
                      const obraIncome = obraEntries.filter(e => e.tipo === 'receita').reduce((acc, e) => acc + Number(e.valor), 0);
                      const obraExpense = obraEntries.filter(e => e.tipo === 'despesa').reduce((acc, e) => acc + Number(e.valor), 0);
                      const obraBalance = obraIncome - obraExpense;

                      return (
                          <div key={obraNome} className="mb-10 last:mb-0 break-inside-avoid-page">
                              <div className="flex justify-between items-center bg-slate-100 py-1.5 px-3 rounded mb-2 border-l-2 border-slate-400">
                                  <h5 className="text-xs font-bold uppercase text-slate-800 font-sans">
                                      Obra: {obraNome}
                                  </h5>
                                  <div className="text-[10px] font-bold text-slate-600 font-sans flex gap-4">
                                      <span>Rec: R$ {obraIncome.toLocaleString('pt-BR')}</span>
                                      <span>Desp: R$ {obraExpense.toLocaleString('pt-BR')}</span>
                                      <span className={obraBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                                          Saldo: R$ {obraBalance.toLocaleString('pt-BR')}
                                      </span>
                                  </div>
                              </div>
                              <div className="overflow-x-visible pl-4">
                                <table className="w-full text-[10px] font-sans text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-300 text-slate-500 uppercase">
                                            <th className="py-2 px-1 w-20">Data</th>
                                            <th className="py-2 px-1">Categoria</th>
                                            <th className="py-2 px-1">Tipo</th>
                                            <th className="py-2 px-1 text-right">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody className="text-slate-700">
                                        {obraEntries.map(entry => (
                                            <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50">
                                                <td className="py-2 px-1">{formatDateDisplay(entry.data)}</td>
                                                <td className="py-2 px-1">{entry.categoria}</td>
                                                <td className={`py-2 px-1 font-bold ${entry.tipo === 'receita' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                    {entry.tipo.toUpperCase()}
                                                </td>
                                                <td className="py-2 px-1 text-right font-mono font-bold">
                                                    R$ {Number(entry.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                              </div>
                          </div>
                      );
                  })}

                  {finance.length === 0 && <p className="text-xs text-slate-400 italic font-sans">Nenhum lançamento no período.</p>}
                  
                  {finance.length > 0 && (
                      <div className="mt-6 border-t-2 border-slate-900 pt-4 text-right break-inside-avoid">
                          <p className="text-xs font-black uppercase text-slate-900">Total Geral de Todas as Obras Listadas</p>
                          <p className={`text-xl font-mono font-bold ${totals.balance >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
                              R$ {totals.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                      </div>
                  )}
              </div>

              {/* Report Footer */}
              <div className="mt-16 pt-8 border-t border-slate-200 text-center font-sans break-inside-avoid">
                  <p className="text-[10px] text-slate-400 italic">Documento gerado eletronicamente via Sistema Elétrica Marvil em {new Date().toLocaleString('pt-BR')}</p>
                  <p className="text-[10px] text-slate-300 mt-1">Este relatório é de uso interno e confidencial.</p>
              </div>

          </div>
      ) : (
          <div className="bg-secondary p-20 rounded-xl border border-dashed border-gray-700 text-center flex flex-col items-center justify-center space-y-4 print:hidden">
              <div className="p-4 bg-gray-800 rounded-full text-gray-600">
                  <FileText size={48} />
              </div>
              <div>
                  <h3 className="text-xl font-bold text-white">Nenhum relatório gerado</h3>
                  <p className="text-gray-500">Selecione os parâmetros acima e clique em "Gerar".</p>
              </div>
          </div>
      )}
    </div>
  );
};

export default Reports;
