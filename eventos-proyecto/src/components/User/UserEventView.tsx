import React, { useState, useEffect } from 'react';
import { Map, QrCode, User, CheckCircle2, MapPin, Camera, Trophy, ChevronRight, Loader2, LogOut, ChevronLeft, Calendar, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Company, Event, Station } from '../../types';
import { cn } from '../../lib/utils';
import { PRESET_COLORS } from '../../constants';
import { ScannerView } from './ScannerView';
import { TriviaQuizView } from './TriviaQuizView';

interface UserEventViewProps {
  token: string;
  user: any;
  onLogout: () => void;
  forcedEventId?: number; // Added for preview mode
  onBackToAdmin?: () => void; // Added to exit preview
}

export const UserEventView: React.FC<UserEventViewProps> = ({ token, user, onLogout, forcedEventId, onBackToAdmin }) => {
  const [eventData, setEventData] = useState<{ event: Event, stations: Station[], visits: string[], company: Company } | null>(null);
  const [activeTab, setActiveTab] = useState<'map' | 'scan' | 'profile'>('map');
  const [loading, setLoading] = useState(true);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [activeTrivia, setActiveTrivia] = useState<{ station: Station, config: any } | null>(null);
  const [triviaResults, setTriviaResults] = useState<any[]>([]);
  const [imgAspectRatio, setImgAspectRatio] = useState(16/9);

  useEffect(() => {
    fetchActiveEvent();
    fetchTriviaResults();
  }, [forcedEventId]);

  const fetchTriviaResults = async () => {
    try {
      const res = await fetch('/api/user/trivia-scores', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setTriviaResults(await res.json());
    } catch (e) {
      console.error("Fetch trivia results error:", e);
    }
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth && naturalHeight) {
      setImgAspectRatio(naturalWidth / naturalHeight);
    }
  };

  const fetchActiveEvent = async () => {
    setLoading(true);
    try {
      let eventId = forcedEventId;
      console.log("Fetching active event. Forced ID:", eventId);

      if (!eventId) {
        const activeEventsRes = await fetch('/api/events/active', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (activeEventsRes.ok) {
          const activeEvents = await activeEventsRes.json();
          if (activeEvents.length > 0) eventId = activeEvents[0].id;
        }
      }
      
      if (eventId) {
        const res = await fetch(`/api/events/${eventId}/data`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (res.ok) {
          const data = await res.json();
          setEventData(data);
        } else {
          console.error("Failed to fetch event data:", res.status);
        }
      } else {
        console.warn("No event ID found to fetch");
      }
    } catch (e) {
      console.error("Fetch active event error:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async (id: string) => {
    if (!eventData) return { success: false, message: 'No hay evento activo' };
    const station = eventData.stations.find(s => s.id === id);
    if (!station) return { success: false, message: 'Código QR inválido' };
    
    if (eventData.visits.includes(id)) return { success: false, message: 'Ya visitaste esta estación' };

    // Check for trivia
    if (station.trivia_config?.questions && station.trivia_config.questions.length > 0) {
      setActiveTrivia({ station, config: station.trivia_config });
      return { success: true, message: '¡Has encontrado una trivia!' };
    }

    return await finalizeVisit(id);
  };

  const finalizeVisit = async (stationId: string) => {
    const res = await fetch('/api/visits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ stationId, eventId: eventData?.event.id })
    });

    if (res.ok) {
      setEventData(prev => prev ? { ...prev, visits: [...prev.visits, stationId] } : null);
      setTimeout(() => setActiveTab('profile'), 1500);
      return { success: true, message: `¡Estación registrada!` };
    }
    return { success: false, message: 'Error al registrar visita' };
  };

  const handleTriviaComplete = async (score: number, total: number, details: any[], timeTaken: number) => {
    if (!activeTrivia || !eventData) return;
    
    // Save trivia results
    await fetch(`/api/user/events/${eventData.event.id}/stations/${activeTrivia.station.id}/trivia/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ score, totalQuestions: total, details, timeTaken })
    });

    // Finalize the visit
    await finalizeVisit(activeTrivia.station.id);
    setActiveTrivia(null);
    fetchTriviaResults();
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>;

  if (!eventData) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
      <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-400 mb-6">
        <MapPin className="w-10 h-10" />
      </div>
      <h2 className="text-2xl font-bold mb-2">No hay evento activo</h2>
      <p className="text-slate-500 mb-8">Ponte en contacto con tu administrador para asignar un evento a tu empresa.</p>
      <button onClick={onLogout} className="text-red-500 font-bold flex items-center gap-2">
        <LogOut className="w-5 h-5" /> Cerrar sesión
      </button>
    </div>
  );

  const { event, stations, visits, company } = eventData;
  const primaryColor = company.primary_color || '#2563eb';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors" style={{ '--primary': primaryColor } as any}>
      <header className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {onBackToAdmin ? (
              <button 
                onClick={onBackToAdmin}
                className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-full text-xs font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all"
              >
                <ChevronLeft className="w-4 h-4" /> Admin
              </button>
            ) : (
              company.logo_url ? (
                <img src={company.logo_url} className="h-8 w-auto object-contain" alt="" />
              ) : (
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: primaryColor }}>
                  {company.name?.[0] || '?'}
                </div>
              )
            )}
            <span className="font-black text-xl tracking-tight">{company.name}</span>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-full">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <span className="text-sm font-bold">{visits.length}/{stations.length}</span>
            </div>
            <button 
              onClick={onLogout} 
              className="flex items-center gap-2 px-3 py-1.5 text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all font-bold text-sm"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto">
        <AnimatePresence mode="wait">
          {activeTrivia && (
            <TriviaQuizView 
              station={activeTrivia.station}
              config={activeTrivia.config}
              onComplete={handleTriviaComplete}
              onClose={() => {
                finalizeVisit(activeTrivia.station.id);
                setActiveTrivia(null);
              }}
            />
          )}

          {activeTab === 'map' && (
            <motion.div key="map" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 pb-24">
               <div className="mb-6 text-center">
                <h1 className="text-2xl font-bold mb-1">{event.name}</h1>
                <div className="flex flex-wrap justify-center gap-3 text-xs font-bold text-slate-400 mt-2">
                  {event.date && (
                    <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full uppercase tracking-widest">
                      <Calendar className="w-3 h-3 text-indigo-500" /> {new Date(event.date + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  )}
                  {event.location && (
                    <span className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full uppercase tracking-widest">
                      <MapPin className="w-3 h-3 text-indigo-500" /> {event.location}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500 mt-4">{event.description}</p>
              </div>

              <div 
                className="relative w-full bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden mb-8"
                style={{ aspectRatio: `${imgAspectRatio}` }}
              >
                {event.floor_plan_data ? (
                  <div className="relative w-full h-full">
                    <img src={event.floor_plan_data} className="w-full h-full object-contain" alt="" onLoad={handleImageLoad} />
                    {stations.map(station => {
                      const isVisited = visits.includes(station.id);
                      const colorHex = PRESET_COLORS.find(c => c.class === station.color)?.hex || '#4f46e5';
                      
                      const renderShape = () => {
                        if (station.shape_type === 'circle') {
                          return (
                            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                              <ellipse 
                                cx="50" cy="50" rx="48" ry="48" 
                                fill={isVisited ? '#10b98133' : `${colorHex}33`} 
                                stroke={isVisited ? '#059669' : colorHex} 
                                strokeWidth="2" 
                              />
                            </svg>
                          );
                        }
                        
                        if (station.shape_type === 'poly' && station.points && Array.isArray(station.points)) {
                          const svgPoints = [];
                          for (let i = 0; i < station.points.length; i += 2) {
                            const px = station.points[i];
                            const py = station.points[i+1];
                            svgPoints.push(`${px},${py}`);
                          }
                          return (
                            <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                              <polygon 
                                points={svgPoints.join(' ')} 
                                fill={isVisited ? '#10b98133' : `${colorHex}33`} 
                                stroke={isVisited ? '#059669' : colorHex} 
                                strokeWidth="2" 
                              />
                            </svg>
                          );
                        }

                        // Default rectangle
                        return (
                          <div 
                            className="absolute inset-0 border-2 rounded-md" 
                            style={{ 
                              backgroundColor: isVisited ? '#10b98133' : `${colorHex}33`, 
                              borderColor: isVisited ? '#059669' : colorHex 
                            }} 
                          />
                        );
                      };

                      return (
                        <button
                          key={station.id}
                          onClick={() => setSelectedStation(station)}
                          style={{ 
                            left: `${station.x}%`, 
                            top: `${station.y}%`, 
                            width: `${station.w}%`, 
                            height: `${station.h}%`, 
                            transform: `rotate(${station.rotation || 0}deg)`,
                            transformOrigin: 'top left',
                          }}
                          className={cn(
                            "absolute transition-all flex flex-col items-center justify-center z-10 group",
                            !isVisited && "hover:scale-[1.02] active:scale-95"
                          )}
                        >
                          {renderShape()}
                          <div className="relative z-10 flex flex-col items-center justify-center p-0.5 pointer-events-none">
                            {isVisited ? (
                              <CheckCircle2 className="w-3 h-3 text-green-600 drop-shadow-sm" />
                            ) : (
                              <span className="text-[6px] font-black text-center leading-tight drop-shadow-sm text-slate-800 dark:text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity bg-white/40 dark:bg-black/40 px-1 rounded-sm whitespace-nowrap overflow-hidden truncate max-w-full">
                                {station.name}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                   <div className="absolute inset-0 flex items-center justify-center text-slate-300">
                     <MapPin className="w-20 h-20 opacity-10" />
                   </div>
                )}
              </div>

              {selectedStation && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl max-w-lg w-full relative max-h-[80vh] flex flex-col"
                  >
                    <button 
                      onClick={() => setSelectedStation(null)}
                      className="absolute top-6 right-6 p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      <LogOut className="w-5 h-5 rotate-45" />
                    </button>

                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                      <div className="mb-6">
                        <div className={cn("px-4 py-1.5 rounded-full text-[12px] font-black uppercase text-white mb-4 inline-block", selectedStation.color || 'bg-indigo-600 shadow-lg shadow-indigo-200')}>
                          {selectedStation.focus}
                        </div>
                        <h3 className="text-4xl font-black leading-tight">{selectedStation.name}</h3>
                      </div>
                      
                      {visits.includes(selectedStation.id) && (
                        <div className="bg-green-500/10 text-green-600 px-5 py-3 rounded-2xl text-sm font-black flex items-center gap-3 border border-green-200 mb-6">
                          <CheckCircle2 className="w-5 h-5" /> ¡YA VISITASTE ESTE STAND!
                        </div>
                      )}

                      <div className="prose dark:prose-invert max-w-none">
                        <p className="text-slate-600 dark:text-slate-400 text-xl leading-relaxed whitespace-pre-wrap font-medium">
                          {selectedStation.description || "Esta estación no tiene descripción disponible."}
                        </p>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex gap-3 mt-4">
                      {selectedStation.trivia_config?.questions && selectedStation.trivia_config.questions.length > 0 && !visits.includes(selectedStation.id) && (
                        <button 
                          onClick={() => {
                            setActiveTrivia({ station: selectedStation, config: selectedStation.trivia_config });
                            setSelectedStation(null);
                          }}
                          className="flex-[2] py-5 bg-indigo-600 text-white rounded-3xl font-black hover:bg-indigo-700 shadow-xl shadow-indigo-200 transition-all uppercase tracking-widest text-xs flex items-center justify-center gap-2"
                        >
                          <HelpCircle className="w-5 h-5" /> Responder Trivia
                        </button>
                      )}
                      <button 
                        onClick={() => setSelectedStation(null)} 
                        className="flex-1 py-5 bg-slate-100 dark:bg-slate-800 rounded-3xl text-slate-600 dark:text-slate-400 font-black hover:bg-slate-200 transition-colors uppercase tracking-widest text-xs"
                      >
                        Cerrar
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-lg font-black px-2 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-indigo-600" />
                  Lista de Stands ({stations.length})
                </h3>
                {stations.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 p-10 rounded-[2.5rem] text-center border border-dashed border-slate-200 dark:border-slate-800">
                    <p className="text-slate-400">No hay estaciones configuradas para este evento.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {stations.map(station => (
                      <button 
                        key={station.id}
                        onClick={() => setSelectedStation(station)}
                        className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center justify-between hover:shadow-md transition-shadow group"
                      >
                        <div className="flex items-center gap-4">
                          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white", station.color || 'bg-slate-200')}>
                            {visits.includes(station.id) ? <CheckCircle2 className="w-6 h-6" /> : <MapPin className="w-6 h-6" />}
                          </div>
                          <div className="text-left">
                            <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest">{station.focus}</p>
                            <h4 className="font-bold">{station.name}</h4>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-600 transition-colors" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'scan' && (
            <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ScannerView onScan={handleScan} />
            </motion.div>
          )}

          {activeTab === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-4 pb-24">
               <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-10 text-center mb-10 shadow-sm border border-slate-100 dark:border-slate-800">
                  <div className="w-24 h-24 rounded-full mx-auto mb-6 flex items-center justify-center text-white font-black text-3xl shadow-xl" style={{ backgroundColor: primaryColor }}>
                    {user.name?.[0] || '?'}
                  </div>
                  <h2 className="text-3xl font-black mb-2">{user.name}</h2>
                  <p className="text-slate-500">{user.email}</p>
                  
                  <div className="mt-10 bg-slate-50 dark:bg-slate-800/50 p-8 rounded-[2rem]">
                    <div className="flex justify-between font-black text-sm uppercase mb-4">
                      <span>Progreso del Evento</span>
                      <span style={{ color: primaryColor }}>{Math.round((visits.length / stations.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-4 rounded-full overflow-hidden">
                       <div className="h-full transition-all duration-1000" style={{ width: `${(visits.length / stations.length) * 100}%`, backgroundColor: primaryColor }} />
                    </div>
                  </div>
               </div>

               {triviaResults.length > 0 && (
                 <div className="space-y-4 mb-10">
                    <h3 className="font-black text-xl px-4 flex items-center gap-2">
                      <Trophy className="w-6 h-6 text-indigo-500" />
                      Resultados de Trivia
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {triviaResults.map(result => (
                        <div key={result.id} className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                             <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center text-indigo-600">
                               <CheckCircle2 className="w-6 h-6" />
                             </div>
                             <div>
                               <h4 className="font-bold text-sm">{result.station_name}</h4>
                               <p className="text-[10px] text-slate-400 font-bold uppercase">Puntaje: {result.score}/{result.total_questions}</p>
                             </div>
                          </div>
                          <div className="text-xl font-black text-indigo-600">
                             {Math.round((result.score / result.total_questions) * 100)}%
                          </div>
                        </div>
                      ))}
                    </div>
                 </div>
               )}

               <div className="space-y-4">
                  <h3 className="font-black text-xl px-4 flex items-center gap-2">
                    <Trophy className="w-6 h-6 text-yellow-500" />
                    Mis Logros
                  </h3>
                  {stations.map(s => {
                    const visited = visits.includes(s.id);
                    return (
                      <div key={s.id} className={cn("p-6 rounded-[2rem] border transition-all flex items-center gap-4", visited ? "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800" : "bg-slate-100/50 dark:bg-slate-800/20 border-transparent opacity-50")}>
                        <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner", visited ? s.color : "bg-slate-200")}>
                          {visited ? <CheckCircle2 className="w-7 h-7 text-white" /> : <MapPin className="w-7 h-7 text-slate-400" />}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-black">{s.name}</h4>
                          <p className="text-xs text-slate-400 font-bold uppercase">{s.focus}</p>
                        </div>
                        {visited && <ChevronRight className="w-5 h-5 text-slate-200" />}
                      </div>
                    );
                  })}
               </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 pb-safe z-50">
        <div className="max-w-md mx-auto flex justify-around p-2">
          <button onClick={() => setActiveTab('map')} className={cn("flex flex-col items-center p-3 rounded-2xl transition-all flex-1", activeTab === 'map' ? "text-blue-600 bg-blue-50" : "text-slate-400")}>
            <Map className="w-6 h-6 mb-1" />
            <span className="text-[10px] font-black uppercase">Mapa</span>
          </button>
          
          <div className="relative -top-6 flex-1 flex justify-center">
            <button onClick={() => setActiveTab('scan')} className="w-16 h-16 rounded-full shadow-2xl flex items-center justify-center text-white transition-transform active:scale-90" style={{ backgroundColor: primaryColor }}>
              <QrCode className="w-8 h-8" />
            </button>
          </div>
          
          <button onClick={() => setActiveTab('profile')} className={cn("flex flex-col items-center p-3 rounded-2xl transition-all flex-1", activeTab === 'profile' ? "text-blue-600 bg-blue-50" : "text-slate-400")}>
            <User className="w-6 h-6 mb-1" />
            <span className="text-[10px] font-black uppercase">Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
