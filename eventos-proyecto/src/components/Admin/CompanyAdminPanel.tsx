import React, { useState, useEffect } from 'react';
import { Calendar, QrCode, Plus, Image as ImageIcon, Map as MapIcon, ChevronLeft, Download, Eye, LogOut, Users, User as UserIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Event, Station } from '../../types';
import { MapEditor } from './MapEditor';
import { cn } from '../../lib/utils';
import { UserEventView } from '../User/UserEventView';
import { AttendeeManager } from './AttendeeManager';
import { CompanyUsersManager } from './CompanyUsersManager';

interface CompanyAdminPanelProps {
  token: string;
  companyId?: number; // Added for super admin view
  onLogout?: () => void;
}

export const CompanyAdminPanel: React.FC<CompanyAdminPanelProps> = ({ token, companyId, onLogout }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingMap, setEditingMap] = useState(false);
  const [showingAttendees, setShowingAttendees] = useState(false);
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [showEditEvent, setShowEditEvent] = useState(false);
  const [previewEventId, setPreviewEventId] = useState<number | null>(null);
  const [newEvent, setNewEvent] = useState({ name: '', description: '', floorPlanData: '', date: '', location: '' });
  const [editingEventData, setEditingEventData] = useState({ name: '', description: '', floorPlanData: '', date: '', location: '' });
  const [activeTab, setActiveTab] = useState<'events' | 'users'>('events');
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    fetchEvents();
    if (!companyId) fetchProfile();
  }, [companyId]);

  const fetchProfile = async () => {
    const res = await fetch('/api/user/profile', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) setUserProfile(await res.json());
  };

  const resolvedCompanyId = companyId || userProfile?.company_id;

  useEffect(() => {
    if (selectedEventId) {
      fetchStations(selectedEventId);
    }
  }, [selectedEventId]);

  const fetchEvents = async () => {
    const url = companyId ? `/api/admin/events?companyId=${companyId}` : '/api/admin/events';
    const res = await fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) setEvents(await res.json());
  };

  const fetchStations = async (eventId: number) => {
    const res = await fetch(`/api/admin/events/${eventId}/stations`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) setStations(await res.json());
  };

  const handleSaveStations = async (newStations: Station[]) => {
    if (!selectedEventId) return;
    setLoading(true);
    for (const station of newStations) {
      await fetch('/api/admin/stations', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ...station, eventId: selectedEventId })
      });
    }
    fetchStations(selectedEventId);
    setLoading(false);
    setEditingMap(false);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch('/api/admin/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ ...newEvent, companyId })
    });
    if (res.ok) {
      setShowNewEvent(false);
      setNewEvent({ name: '', description: '', floorPlanData: '', date: '', location: '' });
      fetchEvents();
    }
    setLoading(false);
  };

  const handleUpdateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) return;
    setLoading(true);
    const res = await fetch(`/api/admin/events/${selectedEventId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(editingEventData)
    });
    if (res.ok) {
      setShowEditEvent(false);
      fetchEvents();
    }
    setLoading(false);
  };

  const selectedEvent = events.find(e => e.id === selectedEventId);

  useEffect(() => {
    if (selectedEvent) {
      setEditingEventData({
        name: selectedEvent.name,
        description: selectedEvent.description,
        floorPlanData: selectedEvent.floor_plan_data || '',
        date: selectedEvent.date || '',
        location: selectedEvent.location || ''
      });
    }
  }, [selectedEvent]);
  const user = { role: 'admin', company_id: companyId }; // Mock user for preview

  if (previewEventId) {
    return (
      <UserEventView 
        token={token} 
        user={user} 
        onLogout={onLogout || (() => {})} 
        forcedEventId={previewEventId}
        onBackToAdmin={() => setPreviewEventId(null)}
      />
    );
  }

  if (editingMap && selectedEvent) {
    return (
      <div className="p-6">
        <button 
          onClick={() => setEditingMap(false)}
          className="mb-6 flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold"
        >
          <ChevronLeft className="w-5 h-5" /> Volver al Evento
        </button>
        <MapEditor 
          floorPlanUrl={selectedEvent.floor_plan_data}
          stations={stations}
          onSaveStations={handleSaveStations}
          onUpdateFloorPlan={(url) => {
            // In a real app we'd save this immediately or on save
          }}
          eventId={selectedEventId}
          token={token}
        />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-10">
        <div className="flex items-center gap-8">
          <div>
            <h1 className="text-4xl font-black tracking-tight flex items-center gap-4 text-slate-900 dark:text-white">
              <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl">
                {activeTab === 'events' ? <Calendar className="w-8 h-8 text-indigo-600" /> : <Users className="w-8 h-8 text-indigo-600" />}
              </div>
              {activeTab === 'events' ? 'Gestión de Eventos' : 'Gestión de Usuarios'}
            </h1>
            <p className="text-slate-500 font-medium mt-1">
              {activeTab === 'events' ? 'Configura tus mapas y puntos de interacción (stands)' : 'Administra los miembros de tu empresa y sus accesos'}
            </p>
          </div>

          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl h-fit self-end mb-1">
            <button 
              onClick={() => setActiveTab('events')}
              className={cn(
                "px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2",
                activeTab === 'events' ? "bg-white dark:bg-slate-900 shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
              )}
            >
              <Calendar className="w-4 h-4" /> Eventos
            </button>
            <button 
              onClick={() => setActiveTab('users')}
              className={cn(
                "px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2",
                activeTab === 'users' ? "bg-white dark:bg-slate-900 shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"
              )}
            >
              <Users className="w-4 h-4" /> Usuarios
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {onLogout && (
            <button 
              onClick={onLogout}
              className="px-4 py-2 text-slate-500 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold flex items-center gap-2 transition-all"
            >
              <LogOut className="w-5 h-5" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          )}
          {activeTab === 'events' && (
            <button 
              onClick={() => setShowNewEvent(true)}
              className="px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold flex items-center gap-2 hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all hover:-translate-y-0.5"
            >
              <Plus className="w-5 h-5" /> Nuevo Evento
            </button>
          )}
        </div>
      </div>

      {activeTab === 'users' ? (
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4">
           {resolvedCompanyId ? (
             <CompanyUsersManager companyId={resolvedCompanyId} token={token} />
           ) : (
             <div className="flex flex-col items-center justify-center py-20 text-slate-400">
               <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
               <p className="font-bold">Cargando configuración de empresa...</p>
             </div>
           )}
        </div>
      ) : (
        <>
          {stations.length === 0 && !editingMap && selectedEventId && (
        <div className="mb-10 p-8 bg-amber-50 dark:bg-amber-900/10 border-2 border-dashed border-amber-200 dark:border-amber-800 rounded-[2.5rem] flex flex-col items-center text-center animate-in fade-in zoom-in duration-500">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-3xl flex items-center justify-center text-amber-600 mb-6 font-black text-2xl shadow-sm">!</div>
          <h3 className="text-xl font-black text-amber-900 dark:text-amber-400 mb-2">Tu mapa aún no es interactivo</h3>
          <p className="text-amber-700 dark:text-amber-500/80 text-sm max-w-md mb-6 leading-relaxed">Has subido la imagen, pero no has marcado dónde están los stands. Haz clic en el botón <b>"Gestionar Mapa"</b> que aparece abajo en el evento seleccionado para empezar a añadir puntos de interés.</p>
        </div>
      )}

      {showNewEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">Nuevo Evento</h2>
            <form onSubmit={handleCreateEvent} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">Nombre del Evento</label>
                <input 
                  required
                  type="text" 
                  value={newEvent.name}
                  onChange={(e) => setNewEvent({...newEvent, name: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Descripción</label>
                <textarea 
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({...newEvent, description: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none h-24"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Fecha</label>
                <input 
                  type="date" 
                  value={newEvent.date}
                  onChange={(e) => setNewEvent({...newEvent, date: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Ubicación</label>
                <input 
                  type="text" 
                  value={newEvent.location}
                  onChange={(e) => setNewEvent({...newEvent, location: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                  placeholder="Eje: Centro de Convenciones"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">URL del Plano (SVG/IMG)</label>
                <input 
                  type="text" 
                  value={newEvent.floorPlanData}
                  onChange={(e) => setNewEvent({...newEvent, floorPlanData: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowNewEvent(false)}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 border border-slate-200"
                >
                  Cancelar
                </button>
                <button 
                  disabled={loading}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {loading ? 'Creando...' : 'Crear Evento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">Editar Evento</h2>
            <form onSubmit={handleUpdateEvent} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">Nombre del Evento</label>
                <input 
                  required
                  type="text" 
                  value={editingEventData.name}
                  onChange={(e) => setEditingEventData({...editingEventData, name: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Descripción</label>
                <textarea 
                  value={editingEventData.description}
                  onChange={(e) => setEditingEventData({...editingEventData, description: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none h-24"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Fecha</label>
                <input 
                  type="date" 
                  value={editingEventData.date}
                  onChange={(e) => setEditingEventData({...editingEventData, date: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">Ubicación</label>
                <input 
                  type="text" 
                  value={editingEventData.location}
                  onChange={(e) => setEditingEventData({...editingEventData, location: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                  placeholder="Eje: Centro de Convenciones"
                />
              </div>
              <div>
                <label className="block text-sm font-bold mb-1">URL del Plano (SVG/IMG)</label>
                <input 
                  type="text" 
                  value={editingEventData.floorPlanData}
                  onChange={(e) => setEditingEventData({...editingEventData, floorPlanData: e.target.value})}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 outline-none"
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setShowEditEvent(false)}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 border border-slate-200"
                >
                  Cancelar
                </button>
                <button 
                  disabled={loading}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {loading ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!selectedEventId ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {events.map(event => (
            <div 
              key={event.id}
              onClick={() => setSelectedEventId(event.id)}
              className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group"
            >
              <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center mb-6 text-indigo-600 group-hover:scale-110 transition-transform">
                <Calendar className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold mb-2">{event.name}</h2>
              <p className="text-slate-600 dark:text-slate-400 text-sm mb-6 line-clamp-2">{event.description}</p>
              <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                <span className="flex items-center gap-1"><MapIcon className="w-3 h-3" /> Stand Editor</span>
                <span className="flex items-center gap-1"><QrCode className="w-3 h-3" /> QR Builder</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
            <div>
              <button 
                onClick={() => setSelectedEventId(null)}
                className="text-xs font-bold text-indigo-600 uppercase mb-2 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Todos los eventos
              </button>
              <h2 className="text-3xl font-black">{selectedEvent?.name}</h2>
              <p className="text-slate-500 mt-1">{selectedEvent?.description}</p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowEditEvent(true)}
                className="px-6 py-3 bg-slate-100 text-slate-600 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-200 transition-colors"
                title="Editar datos del evento"
              >
                <Plus className="w-5 h-5 rotate-45" /> Editar Datos
              </button>
              <button 
                onClick={() => setPreviewEventId(selectedEventId)}
                className="px-6 py-3 bg-blue-50 text-blue-600 rounded-2xl font-bold flex items-center gap-2 hover:bg-blue-100 transition-colors"
              >
                <Eye className="w-5 h-5" /> Ver Participante
              </button>
              <button 
                onClick={() => {
                  setShowingAttendees(!showingAttendees);
                  setEditingMap(false);
                }}
                className={cn(
                  "px-6 py-3 rounded-2xl font-bold flex items-center gap-2 transition-all",
                  showingAttendees 
                    ? "bg-indigo-600 text-white shadow-lg" 
                    : "bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50"
                )}
              >
                <Users className="w-5 h-5" /> Asistencia
              </button>
              <button 
                onClick={() => {
                  setEditingMap(true);
                  setShowingAttendees(false);
                }}
                className="px-6 py-3 bg-white border-2 border-indigo-600 text-indigo-600 rounded-2xl font-bold flex items-center gap-2 hover:bg-indigo-50 transition-colors"
              >
                <MapIcon className="w-5 h-5" /> Editar Mapa
              </button>
            </div>
          </header>

          {showingAttendees ? (
            <div className="animate-in fade-in slide-in-from-top-4">
              <AttendeeManager token={token} eventId={selectedEventId} />
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            <div className="xl:col-span-2 space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2 px-2">
                <QrCode className="w-6 h-6 text-indigo-600" />
                Estaciones y Códigos QR
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {stations.map(station => (
                  <div key={station.id} className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center justify-between group">
                    <div>
                      <div className={cn("px-2 py-0.5 rounded-full text-[10px] font-black uppercase text-white mb-2 inline-block", station.color)}>
                        {station.focus}
                      </div>
                      <h4 className="font-bold text-lg">{station.name}</h4>
                      <p className="text-xs text-slate-400">ID: {station.id}</p>
                    </div>
                    <div className="relative group">
                      <div className="p-2 bg-slate-50 rounded-xl">
                        <QRCodeSVG value={station.id} size={64} />
                      </div>
                      <button className="absolute -top-2 -right-2 bg-indigo-600 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2 px-2">
                <ImageIcon className="w-6 h-6 text-indigo-600" />
                Vista Previa Mapa
              </h3>
              <div className="bg-white dark:bg-slate-900 aspect-square rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-4 flex items-center justify-center relative overflow-hidden">
                {selectedEvent?.floor_plan_data ? (
                  <img src={selectedEvent.floor_plan_data} className="w-full h-full object-contain" alt="" />
                ) : (
                  <p className="text-slate-400 text-sm text-center px-8">Configura una imagen del plano para ver la previsualización</p>
                )}
                {stations.map(s => (
                   <div 
                    key={s.id}
                    className="absolute w-4 h-4 bg-indigo-600 rounded-full border-2 border-white shadow-lg"
                    style={{ left: `${s.x}%`, top: `${s.y}%`, transform: 'translate(-50%, -50%)' }}
                   />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    )}
  </>
)}
</div>
  );
};
