import React, { useState, useEffect } from 'react';
import { Building2, UserPlus, Plus, Globe, Settings, ChevronLeft, LogOut, ChevronRight, LayoutDashboard, User as UserIcon, Trash2, Shield, Key, XCircle } from 'lucide-react';
import { Company, User } from '../../types';
import { CompanyAdminPanel } from './CompanyAdminPanel';
import { CompanyUsersManager } from './CompanyUsersManager';
import { cn } from '../../lib/utils';

interface SuperAdminPanelProps {
  token: string;
  onLogout: () => void;
}

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({ token, onLogout }) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [selectedCompanyForUsers, setSelectedCompanyForUsers] = useState<Company | null>(null);
  const [viewingCompany, setViewingCompany] = useState<Company | null>(null);
  const [newCompany, setNewCompany] = useState({ name: '', description: '', logoUrl: '', primaryColor: '#2563eb' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    const res = await fetch('/api/super/companies', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      setCompanies(data);
    }
  };

  if (viewingCompany) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="bg-slate-900 text-white p-4 sticky top-0 z-50 flex items-center justify-between shadow-xl">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setViewingCompany(null)}
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors border border-slate-700"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div>
              <h2 className="font-bold text-lg">{viewingCompany.name}</h2>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-black">Modo Super Admin Especial</p>
              </div>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-red-500 rounded-xl transition-all text-sm font-bold text-slate-300 hover:text-white"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
        <CompanyAdminPanel token={token} companyId={viewingCompany.id} onLogout={onLogout} />
      </div>
    );
  }

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/super/companies', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(newCompany)
    });
    if (res.ok) {
      fetchCompanies();
      setShowAddCompany(false);
      setNewCompany({ name: '', description: '', logoUrl: '', primaryColor: '#2563eb' });
    }
    setLoading(false);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Globe className="w-8 h-8 text-blue-600" />
            Panel Super Admin
          </h1>
          <p className="text-slate-500">Gestión global de empresas y marca blanca</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onLogout}
            className="px-4 py-2 text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl font-bold flex items-center gap-2 transition-all"
          >
            <LogOut className="w-5 h-5" />
            <span className="hidden sm:inline">Cerrar Sesión</span>
          </button>
          <button 
            onClick={() => setShowAddCompany(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
          >
            <Plus className="w-5 h-5" /> Nueva Empresa
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {companies.map(company => (
          <div key={company.id} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-4 mb-4">
              <div 
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-xl overflow-hidden"
                style={{ backgroundColor: company.primary_color }}
              >
                {company.logo_url ? <img src={company.logo_url} className="w-full h-full object-cover" alt="" /> : (company.name?.[0] || '?')}
              </div>
              <div>
                <h3 className="font-bold text-lg">{company.name}</h3>
                <p className="text-xs text-slate-400">ID: {company.id}</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mb-6 h-10">
              {company.description || 'Sin descripción'}
            </p>
            <div className="flex justify-between items-center pt-4 border-t border-slate-50 dark:border-slate-800">
              <button 
                onClick={() => setViewingCompany(company)}
                className="text-sm font-bold text-blue-600 flex items-center gap-1 hover:opacity-70 transition-opacity"
              >
                <Settings className="w-4 h-4" /> Configurar
              </button>
              <button 
                onClick={() => setSelectedCompanyForUsers(company)}
                className="text-sm font-bold text-indigo-600 flex items-center gap-1 hover:opacity-70 transition-opacity"
              >
                <UserPlus className="w-4 h-4" /> Usuarios
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Modal: Nueva Empresa */}
      {showAddCompany && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">Crear Nueva Empresa</h2>
            <form onSubmit={handleCreateCompany} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">Nombre de la Empresa</label>
                <input 
                  required
                  type="text" 
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({...newCompany, name: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 focus:ring-2 ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Descripción</label>
                <textarea 
                  value={newCompany.description}
                  onChange={(e) => setNewCompany({...newCompany, description: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none h-24"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold mb-1">Color Marca</label>
                  <input 
                    type="color" 
                    value={newCompany.primaryColor}
                    onChange={(e) => setNewCompany({...newCompany, primaryColor: e.target.value})}
                    className="w-full h-12 p-1 rounded-xl cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">Logo URL</label>
                  <input 
                    type="text" 
                    value={newCompany.logoUrl}
                    onChange={(e) => setNewCompany({...newCompany, logoUrl: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs"
                    placeholder="https://..."
                  />
                </div>
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowAddCompany(false)}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 border border-slate-200 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button 
                  disabled={loading}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? 'Creando...' : 'Crear Empresa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Gestión de Usuarios de Empresa */}
      {selectedCompanyForUsers && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 max-w-2xl w-full shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold">Gestión de Usuarios</h2>
                <p className="text-slate-500">Empresa: <span className="font-bold text-indigo-600">{selectedCompanyForUsers.name}</span></p>
              </div>
              <button 
                onClick={() => setSelectedCompanyForUsers(null)}
                className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
              <CompanyUsersManager companyId={selectedCompanyForUsers.id} token={token} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
