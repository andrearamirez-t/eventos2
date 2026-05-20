import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { Plus, User as UserIcon, Trash2, Shield, Key } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CompanyUsersManagerProps {
  companyId: number;
  token: string;
}

export const CompanyUsersManager: React.FC<CompanyUsersManagerProps> = ({ companyId, token }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'user' });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/companies/${companyId}/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setUsers(await res.json());
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, [companyId]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/admin/companies/${companyId}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(newUser)
      });
      if (res.ok) {
        setShowAdd(false);
        setNewUser({ name: '', email: '', password: '', role: 'user' });
        fetchUsers();
      } else {
        const err = await res.json();
        alert(err.error || 'Error al crear usuario');
      }
    } catch (e) { console.error(e); }
  };

  const handleDeleteUser = async (id: number) => {
    if (!confirm('¿Seguro que deseas eliminar este usuario?')) return;
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) fetchUsers();
    } catch (e) { console.error(e); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-sm font-black uppercase tracking-widest text-slate-400">Administradores y Usuarios</h4>
        <button 
          onClick={() => setShowAdd(!showAdd)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Nuevo Miembro
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreateUser} className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl mb-6 space-y-4 animate-in slide-in-from-top-2">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             <div className="space-y-1">
               <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Nombre Completo</label>
               <input value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} placeholder="Ej: Juan Pérez" className="w-full bg-white dark:bg-slate-900 border-none p-4 rounded-2xl text-sm" required />
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Email</label>
               <input value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} type="email" placeholder="email@ejemplo.com" className="w-full bg-white dark:bg-slate-900 border-none p-4 rounded-2xl text-sm" required />
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Contraseña</label>
               <input value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} type="password" placeholder="••••••••" className="w-full bg-white dark:bg-slate-900 border-none p-4 rounded-2xl text-sm" required />
             </div>
             <div className="space-y-1">
               <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Rol</label>
               <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value})} className="w-full bg-white dark:bg-slate-900 border-none p-4 rounded-2xl text-sm font-bold">
                 <option value="user">Visualizador (User)</option>
                 <option value="admin">Administrador de Empresa</option>
               </select>
             </div>
           </div>
           <div className="flex gap-2">
             <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-2xl font-bold">Crear Miembro</button>
             <button type="button" onClick={() => setShowAdd(false)} className="px-6 py-3 bg-slate-200 dark:bg-slate-700 rounded-2xl font-bold">Cancelar</button>
           </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
           <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {users.map(u => (
            <div key={u.id} className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center justify-between group">
              <div className="flex items-center gap-4">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", u.role === 'admin' ? "bg-amber-100 text-amber-600" : "bg-slate-100 text-slate-600")}>
                  {u.role === 'admin' ? <Shield className="w-5 h-5" /> : <UserIcon className="w-5 h-5" />}
                </div>
                <div>
                  <h5 className="font-bold text-sm">{u.name}</h5>
                  <p className="text-xs text-slate-400 font-mono">{u.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={cn("px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest", u.role === 'admin' ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-400")}>
                  {u.role === 'admin' ? 'Admin' : 'User'}
                </span>
                <button onClick={() => handleDeleteUser(u.id)} className="p-2 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
