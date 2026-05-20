import React, { useState, useEffect, useRef } from 'react';
import { Users, ClipboardList, QrCode, Plus, Trash2, Save, CheckCircle2, XCircle, Search, Download, Camera, Palette, Eye, Type, Image as ImageIcon, Copy } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { QRCodeSVG } from 'qrcode.react';

interface RegistrationField {
  id?: number;
  label: string;
  field_type: 'text' | 'paragraph' | 'radio' | 'checkbox' | 'select' | 'email' | 'phone' | 'date';
  options: string[];
  correct_answer?: string;
  is_required: boolean;
}

interface TextStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

interface RegistrationSettings {
  title: string;
  description: string;
  header_image_url: string;
  bg_color: string;
  text_color: string;
  accent_color: string;
  bg_image_url?: string;
  bg_layout?: 'banner' | 'full';
  font_family: string;
  title_style: TextStyle;
  desc_style: TextStyle;
  is_graded: boolean;
}

interface Attendee {
  id: string;
  name: string;
  email: string;
  data: string;
  score?: number;
  is_checked_in: boolean;
  checked_in_at: string;
  created_at: string;
}

interface AttendeeManagerProps {
  token: string;
  eventId: number;
}

export const AttendeeManager: React.FC<AttendeeManagerProps> = ({ token, eventId }) => {
  const [activeTab, setActiveTab] = useState<'attendees' | 'form' | 'scanner'>('attendees');
  const [fields, setFields] = useState<RegistrationField[]>([]);
  const [settings, setSettings] = useState<RegistrationSettings>({
    title: '',
    description: '',
    header_image_url: '',
    bg_color: '#f8fafc',
    text_color: '#1e293b',
    accent_color: '#4f46e5',
    bg_image_url: '',
    bg_layout: 'banner',
    font_family: 'Inter',
    title_style: { bold: true, italic: false, underline: false },
    desc_style: { bold: false, italic: false, underline: false },
    is_graded: false
  });
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string; attendee?: any } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<Record<string, any>>({});
  const [previewSuccess, setPreviewSuccess] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchData();
  }, [eventId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, attendeesRes] = await Promise.all([
        fetch(`/api/public/events/${eventId}/registration-config`),
        fetch(`/api/admin/events/${eventId}/attendees`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);
      
      if (configRes.ok) {
        const config = await configRes.json();
        setFields(config.fields.map((f: any) => ({ ...f, options: JSON.parse(f.options) })));
        if (config.settings) setSettings(config.settings);
      }
      if (attendeesRes.ok) {
        setAttendees(await attendeesRes.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSettings({ ...settings, header_image_url: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const StyleToolbar = ({ style, onChange }: { style: TextStyle, onChange: (s: TextStyle) => void }) => (
    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg self-start">
      <button 
        onClick={() => onChange({ ...style, bold: !style.bold })}
        className={`p-1.5 rounded transition-colors ${style.bold ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
      >
        <div className="font-bold w-4 h-4 flex items-center justify-center">B</div>
      </button>
      <button 
        onClick={() => onChange({ ...style, italic: !style.italic })}
        className={`p-1.5 rounded transition-colors ${style.italic ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
      >
        <div className="italic w-4 h-4 flex items-center justify-center">I</div>
      </button>
      <button 
        onClick={() => onChange({ ...style, underline: !style.underline })}
        className={`p-1.5 rounded transition-colors ${style.underline ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
      >
        <div className="underline w-4 h-4 flex items-center justify-center">U</div>
      </button>
    </div>
  );
  const saveAll = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetch(`/api/admin/events/${eventId}/registration-fields`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ fields })
        }),
        fetch(`/api/admin/events/${eventId}/registration-settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(settings)
        })
      ]);
      alert('Configuración guardada con éxito');
    } catch (e) {
      alert('Error al guardar la configuración');
    } finally {
      setLoading(false);
    }
  };

  const addField = () => {
    setFields([...fields, { label: '', field_type: 'text', options: [], is_required: true }]);
  };

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const updateField = (index: number, updates: Partial<RegistrationField>) => {
    setFields(fields.map((f, i) => i === index ? { ...f, ...updates } : f));
  };

  const handleCheckIn = async (attendeeId: string) => {
    try {
      const res = await fetch('/api/admin/check-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ attendeeId, eventId })
      });
      const data = await res.json();
      if (res.ok) {
        setScanResult({ success: true, message: '¡Ingreso Valorado con Éxito!', attendee: data.attendee });
        fetchData(); // Refresh list
        setManualCode('');
      } else {
        setScanResult({ success: false, message: data.error, attendee: data.attendee });
      }
    } catch (e) {
      setScanResult({ success: false, message: 'Error de conexión' });
    }
  };

  useEffect(() => {
    let scanner: Html5QrcodeScanner | null = null;
    if (activeTab === 'scanner' && !scanResult) {
      scanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: 250 }, false);
      scanner.render((decodedText) => {
        handleCheckIn(decodedText);
        scanner?.clear();
      }, (err) => {});
    }
    return () => {
      scanner?.clear();
    };
  }, [activeTab, scanResult]);

  const filteredAttendees = attendees.filter(a => 
    a.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    a.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden min-h-[600px] flex flex-col">
      <div className="flex border-b border-slate-100 dark:border-slate-800">
        <button 
          onClick={() => { setActiveTab('attendees'); setScanResult(null); }}
          className={`flex-1 p-6 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${activeTab === 'attendees' ? 'text-indigo-600 bg-indigo-50/50' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <Users className="w-5 h-5" /> Lista de Invitados
        </button>
        <button 
          onClick={() => { setActiveTab('form'); setScanResult(null); }}
          className={`flex-1 p-6 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${activeTab === 'form' ? 'text-indigo-600 bg-indigo-50/50' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <ClipboardList className="w-5 h-5" /> Configurar Registro
        </button>
        <button 
          onClick={() => { setActiveTab('scanner'); setScanResult(null); }}
          className={`flex-1 p-6 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${activeTab === 'scanner' ? 'text-indigo-600 bg-indigo-50/50' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <Camera className="w-5 h-5" /> Control de Acceso
        </button>
      </div>

      <div className="flex-1 p-8 overflow-y-auto">
        {activeTab === 'attendees' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center gap-4">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input 
                  type="text" 
                  placeholder="Buscar por nombre, correo o código ID..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <button 
                onClick={() => {
                  const csv = [
                    ['ID', 'Nombre', 'Email', 'Ingreso', 'Fecha'].join(','),
                    ...attendees.map(a => [a.id, a.name, a.email, a.is_checked_in ? 'SI' : 'NO', a.created_at].join(','))
                  ].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `asistentes-evento-${eventId}.csv`;
                  link.click();
                }}
                className="px-6 py-3 bg-white border-2 border-slate-200 dark:border-slate-800 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm"
              >
                <Download className="w-5 h-5" /> Exportar CSV
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {filteredAttendees.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="text-slate-400 italic">No hay invitados registrados aún.</p>
                </div>
              ) : (
                filteredAttendees.map(attendee => (
                  <div key={attendee.id} className="p-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl hover:border-indigo-200 transition-all flex items-center justify-between group shadow-sm">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center font-bold text-slate-400">
                        {attendee.name?.[0] || '?'}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-100">{attendee.name || 'Sin nombre'}</h4>
                        <p className="text-sm text-slate-400">{attendee.email}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-[10px] font-mono text-slate-300">#{attendee.id}</p>
                          {settings.is_graded && attendee.score !== undefined && (
                            <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 text-[10px] font-black rounded-full border border-amber-100 dark:border-amber-800">
                              CALIF: {Math.round(attendee.score)}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        {attendee.is_checked_in ? (
                          <div className="flex items-center gap-1.5 text-green-600 font-bold text-sm bg-green-50 px-3 py-1 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Ingresó
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-slate-400 font-bold text-sm bg-slate-50 px-3 py-1 rounded-full">
                            <XCircle className="w-3.5 h-3.5" /> Pendiente
                          </div>
                        )}
                        {attendee.is_checked_in && (
                          <p className="text-[10px] text-slate-400 mt-1">{new Date(attendee.checked_in_at).toLocaleTimeString()}</p>
                        )}
                      </div>
                      <button 
                        onClick={() => handleCheckIn(attendee.id)}
                        disabled={attendee.is_checked_in}
                        className="p-3 hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 rounded-xl transition-all disabled:opacity-0"
                      >
                        <CheckCircle2 className="w-6 h-6" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'form' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex items-center justify-between gap-6 bg-slate-50 dark:bg-slate-950 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
              <div className="flex-1 space-y-4">
                <h4 className="font-black text-xs uppercase tracking-widest text-indigo-500">Acceso Público</h4>
                <p className="text-sm text-slate-500">Comparte este código QR o link para que los invitados se registren.</p>
                <div className="flex gap-2">
                  <input 
                    readOnly 
                    value={`${window.location.origin}/register/${eventId}`}
                    className="flex-1 bg-white dark:bg-slate-900 p-3 rounded-xl text-xs font-mono border border-slate-200 dark:border-slate-800 outline-none"
                  />
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/register/${eventId}`);
                      alert('Link copiado');
                    }}
                    className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div ref={qrRef} className="bg-white p-4 rounded-3xl shadow-xl flex flex-col items-center gap-3">
                <QRCodeSVG value={`${window.location.origin}/register/${eventId}`} size={120} id="registration-qr" />
                <button 
                  onClick={() => {
                    const svg = document.getElementById("registration-qr");
                    if (!svg) return;
                    const svgData = new XMLSerializer().serializeToString(svg);
                    const canvas = document.createElement("canvas");
                    const ctx = canvas.getContext("2d");
                    const img = new Image();
                    img.onload = () => {
                      canvas.width = img.width;
                      canvas.height = img.height;
                      ctx?.drawImage(img, 0, 0);
                      const pngFile = canvas.toDataURL("image/png");
                      const downloadLink = document.createElement("a");
                      downloadLink.download = `QR_Registro_${eventId}.png`;
                      downloadLink.href = `${pngFile}`;
                      downloadLink.click();
                    };
                    img.src = "data:image/svg+xml;base64," + btoa(svgData);
                  }}
                  className="text-[10px] font-black uppercase text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Descargar QR
                </button>
              </div>
            </div>

            {/* Link de Control de Asistencia Público */}
            <div className="bg-indigo-600 rounded-[2.5rem] p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl shadow-indigo-200 dark:shadow-none">
              <div className="space-y-2 text-center md:text-left">
                <h3 className="text-xl font-black">Link de Control de Asistencia Público</h3>
                <p className="text-indigo-100 text-sm max-w-md">Envía este link al personal encargado del ingreso para que puedan escanear desde sus propios dispositivos.</p>
              </div>
              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    const url = `${window.location.origin}/events/${eventId}/checkin`;
                    window.open(url, '_blank');
                  }}
                  className="px-6 py-4 bg-indigo-500 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-indigo-400 transition-all flex items-center gap-2 border border-indigo-400"
                >
                  <Eye className="w-4 h-4" /> Abrir Link
                </button>
                <button 
                  onClick={() => {
                    const url = `${window.location.origin}/events/${eventId}/checkin`;
                    navigator.clipboard.writeText(url);
                    alert('Link de asistencia copiado');
                  }}
                  className="px-6 py-4 bg-white text-indigo-600 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-indigo-50 transition-all flex items-center gap-2"
                >
                  <Copy className="w-4 h-4" /> Copiar Link
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-12">
              {/* personalization section */}
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-black flex items-center gap-2">
                    <Palette className="w-6 h-6 text-indigo-500" /> Diseño y Personalización
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-8">
                  <div className="space-y-6">
                    <div className="p-8 bg-slate-50 dark:bg-slate-950 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 space-y-8">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Título del Formulario</label>
                          <StyleToolbar 
                            style={settings.title_style} 
                            onChange={(s) => setSettings({ ...settings, title_style: s })} 
                          />
                        </div>
                        <input 
                          type="text" 
                          value={settings.title}
                          onChange={(e) => setSettings({...settings, title: e.target.value})}
                          style={{
                            fontWeight: settings.title_style.bold ? 'bold' : 'normal',
                            fontStyle: settings.title_style.italic ? 'italic' : 'normal',
                            textDecoration: settings.title_style.underline ? 'underline' : 'none'
                          }}
                          className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none focus:ring-4 focus:ring-indigo-500/10 text-2xl"
                        />
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Descripción</label>
                          <StyleToolbar 
                            style={settings.desc_style} 
                            onChange={(s) => setSettings({ ...settings, desc_style: s })} 
                          />
                        </div>
                        <textarea 
                          value={settings.description}
                          onChange={(e) => setSettings({...settings, description: e.target.value})}
                          style={{
                            fontWeight: settings.desc_style.bold ? 'bold' : 'normal',
                            fontStyle: settings.desc_style.italic ? 'italic' : 'normal',
                            textDecoration: settings.desc_style.underline ? 'underline' : 'none'
                          }}
                          rows={3}
                          className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none focus:ring-4 focus:ring-indigo-500/10"
                        />
                      </div>

                      <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                          <CheckCircle2 className="w-3 h-3" /> Tipo de Formulario
                        </label>
                        <div className="flex flex-col gap-2">
                          <button 
                            onClick={() => setSettings({ ...settings, is_graded: false })}
                            className={`p-3 rounded-xl border-2 transition-all text-left flex items-center justify-between ${!settings.is_graded ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/10' : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'}`}
                          >
                            <div>
                              <h5 className="font-bold text-xs">Estándar</h5>
                              <p className="text-[9px] text-slate-500">Solo recolección de datos</p>
                            </div>
                            {!settings.is_graded && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
                          </button>
                          <button 
                            onClick={() => setSettings({ ...settings, is_graded: true })}
                            className={`p-3 rounded-xl border-2 transition-all text-left flex items-center justify-between ${settings.is_graded ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/10' : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'}`}
                          >
                            <div>
                              <h5 className="font-bold text-xs">Calificado</h5>
                              <p className="text-[9px] text-slate-500">Con respuestas correctas y puntaje</p>
                            </div>
                            {settings.is_graded && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                          <ImageIcon className="w-3 h-3" /> Imagen de Cabecera (Banner)
                        </label>
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <input 
                              type="text" 
                              value={settings.header_image_url}
                              onChange={(e) => setSettings({...settings, header_image_url: e.target.value})}
                              placeholder="https://ejemplo.com/banner.png"
                              className="flex-1 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/10 text-[10px] font-mono"
                            />
                            {settings.header_image_url && (
                              <button 
                                onClick={() => setSettings({ ...settings, header_image_url: '' })}
                                className="p-3 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                                title="Eliminar imagen"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] text-slate-400">O sube una imagen:</span>
                            <label className="flex-1 cursor-pointer group">
                              <div className="flex items-center justify-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-100 dark:border-slate-800 group-hover:border-indigo-500/50 transition-all">
                                <Plus className="w-3 h-3 text-indigo-500" />
                                <span className="text-[10px] font-bold text-slate-600">Seleccionar</span>
                              </div>
                              <input 
                                type="file" 
                                className="hidden" 
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => {
                                      setSettings({ ...settings, header_image_url: reader.result as string });
                                    };
                                    reader.readAsDataURL(file);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                          <ImageIcon className="w-3 h-3" /> Imagen de Fondo (Full Body)
                        </label>
                        
                        <div className="flex flex-col gap-2 p-1 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                          <button 
                            onClick={() => setSettings({ ...settings, bg_layout: 'full' })}
                            className={`py-3 rounded-lg text-[9px] font-black transition-all ${settings.bg_layout === 'full' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400'}`}
                          >
                            FONDO COMPLETO (FULL BODY)
                          </button>
                          <button 
                            onClick={() => setSettings({ ...settings, bg_layout: 'banner' })}
                            className={`py-3 rounded-lg text-[9px] font-black transition-all ${settings.bg_layout !== 'full' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400'}`}
                          >
                            SOLO COLOR (ESTÁNDAR)
                          </button>
                        </div>

                        {settings.bg_layout === 'full' && (
                          <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                            <div className="flex gap-2">
                              <input 
                                type="text" 
                                placeholder="URL de la imagen de fondo..."
                                value={settings.bg_image_url || ''}
                                onChange={(e) => setSettings({ ...settings, bg_image_url: e.target.value })}
                                className="flex-1 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none focus:ring-2 focus:ring-indigo-500/10 text-[10px] font-mono"
                              />
                              {settings.bg_image_url && (
                                <button 
                                  onClick={() => setSettings({ ...settings, bg_image_url: '' })}
                                  className="p-3 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                                  title="Eliminar imagen"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-3">
                              <span className="text-[9px] text-slate-400">O sube una imagen:</span>
                              <label className="flex-1 cursor-pointer group">
                                <div className="flex items-center justify-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-100 dark:border-slate-800 group-hover:border-indigo-500/50 transition-all">
                                  <Plus className="w-3 h-3 text-indigo-500" />
                                  <span className="text-[10px] font-bold text-slate-600">Seleccionar</span>
                                </div>
                                <input 
                                  type="file" 
                                  className="hidden" 
                                  accept="image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      const reader = new FileReader();
                                      reader.onloadend = () => {
                                        setSettings({ ...settings, bg_image_url: reader.result as string });
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div className="p-8 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-[2.5rem] border border-indigo-100 dark:border-indigo-800 space-y-6">
                      <h4 className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Esquema de Colores</h4>
                      
                      <div className="flex flex-col gap-4">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Color de Fondo</label>
                          <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <input 
                              type="color" 
                              value={settings.bg_color}
                              onChange={(e) => setSettings({...settings, bg_color: e.target.value})}
                              className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                            />
                            <span className="text-xs font-mono font-bold uppercase">{settings.bg_color}</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Color de Texto</label>
                          <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <input 
                              type="color" 
                              value={settings.text_color}
                              onChange={(e) => setSettings({...settings, text_color: e.target.value})}
                              className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                            />
                            <span className="text-xs font-mono font-bold uppercase">{settings.text_color}</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Color de Acento</label>
                          <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <input 
                              type="color" 
                              value={settings.accent_color}
                              onChange={(e) => setSettings({...settings, accent_color: e.target.value})}
                              className="w-10 h-10 rounded-xl cursor-pointer bg-transparent border-0"
                            />
                            <span className="text-xs font-mono font-bold uppercase">{settings.accent_color}</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                            <Type className="w-3 h-3" /> Tipografía
                          </label>
                          <select 
                            value={settings.font_family}
                            onChange={(e) => setSettings({...settings, font_family: e.target.value})}
                            className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none text-xs font-bold"
                          >
                            <option value="Inter">Sans Moderno (Inter)</option>
                            <option value="'Space Grotesk'">Tech Futuro (Space Grotesk)</option>
                            <option value="'Playfair Display'">Elegante (Playfair)</option>
                            <option value="'JetBrains Mono'">Técnico (JetBrains Mono)</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => setShowPreview(true)}
                      className="w-full h-32 bg-white border-4 border-dashed border-indigo-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 rounded-[2.5rem] font-black uppercase tracking-widest text-lg flex flex-col items-center justify-center gap-2 hover:border-indigo-400 hover:bg-indigo-50 transition-all shadow-sm"
                    >
                      <Eye className="w-10 h-10" /> Ver Preview del Formulario
                    </button>
                  </div>
                </div>
              </div>

              {/* Questions Section */}
              <div className="space-y-6">
                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-10">
                  <h3 className="text-xl font-black flex items-center gap-2">
                    <ClipboardList className="w-6 h-6 text-indigo-500" /> Estructura de Preguntas
                  </h3>
                </div>

                <div className="space-y-6">
                  {fields.map((field, index) => (
                    <div key={index} className="p-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] shadow-sm space-y-6 relative group border-l-8 border-l-indigo-600">
                      <button 
                        onClick={() => removeField(index)}
                        className="absolute top-6 right-6 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-6 h-6" />
                      </button>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">PREGUNTA</label>
                          <input 
                            type="text" 
                            value={field.label}
                            onChange={(e) => updateField(index, { label: e.target.value })}
                            placeholder="Ej. ¿Cómo se enteró del evento?"
                            className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-100 outline-none focus:border-indigo-500 transition-colors font-black text-slate-800"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">TIPO DE RESPUESTA</label>
                          <select 
                            value={field.field_type}
                            onChange={(e) => {
                              const newType = e.target.value as any;
                              const updates: any = { field_type: newType };
                              if (['radio', 'checkbox', 'select'].includes(newType) && (!field.options || field.options.length === 0)) {
                                updates.options = ['Opción 1'];
                              }
                              updateField(index, updates);
                            }}
                            className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-100 outline-none font-bold text-slate-600"
                          >
                            <option value="text">Respuesta corta</option>
                            <option value="paragraph">Párrafo</option>
                            <option value="radio">Varias opciones (Radio)</option>
                            <option value="checkbox">Casillas (Checkbox)</option>
                            <option value="select">Desplegable</option>
                            <option value="email">Correo Electrónico</option>
                            <option value="phone">Teléfono / WhatsApp</option>
                            <option value="date">Fecha</option>
                          </select>
                        </div>
                      </div>

                      {['radio', 'checkbox', 'select'].includes(field.field_type) && (
                        <div className="space-y-4 pl-4 border-l-4 border-slate-100">
                          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">OPCIONES DE RESPUESTA</label>
                          <div className="space-y-3">
                            {field.options.map((option, optIndex) => (
                              <div key={optIndex} className="flex items-center gap-4 group/opt">
                                {settings.is_graded && (
                                  <button 
                                    onClick={() => updateField(index, { correct_answer: option })}
                                    className={`p-1 rounded-full transition-all ${field.correct_answer === option ? 'text-green-500' : 'text-slate-200 hover:text-slate-300'}`}
                                    title="Marcar como respuesta correcta"
                                  >
                                    <CheckCircle2 className="w-5 h-5" />
                                  </button>
                                )}
                                {field.field_type === 'radio' && <div className="w-4 h-4 rounded-full border-2 border-slate-300" />}
                                {field.field_type === 'checkbox' && <div className="w-4 h-4 rounded border-2 border-slate-300" />}
                                {field.field_type === 'select' && <div className="text-slate-300 font-black text-[10px] w-4">{optIndex + 1}.</div>}
                                
                                <input 
                                  type="text"
                                  value={option}
                                  onChange={(e) => {
                                    const newOptions = [...field.options];
                                    newOptions[optIndex] = e.target.value;
                                    updateField(index, { options: newOptions });
                                  }}
                                  placeholder={`Opción ${optIndex + 1}`}
                                  className="flex-1 bg-transparent border-b border-slate-100 focus:border-indigo-400 outline-none py-1 font-bold text-slate-700"
                                />
                                
                                <button 
                                  onClick={() => {
                                    const newOptions = field.options.filter((_, i) => i !== optIndex);
                                    updateField(index, { options: newOptions });
                                  }}
                                  className="p-1 text-slate-300 hover:text-red-500 transition-colors opacity-40 group-hover/opt:opacity-100"
                                >
                                  <XCircle className="w-5 h-5" />
                                </button>
                              </div>
                            ))}
                            
                            <button 
                              onClick={() => {
                                const newOptions = [...(field.options || []), `Opción ${field.options.length + 1}`];
                                updateField(index, { options: newOptions });
                              }}
                              className="flex items-center gap-2 text-sm font-black text-indigo-500 hover:text-indigo-600 pl-9 mt-4 transition-colors"
                            >
                              <Plus className="w-5 h-5" /> Añadir otra opción
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                        <button 
                          onClick={() => updateField(index, { is_required: !field.is_required })}
                          className={`flex items-center gap-2 px-5 py-2 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${field.is_required ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                        >
                          {field.is_required ? 'Requerido' : 'Opcional'}
                        </button>
                        <span className="text-[10px] font-black text-slate-200 uppercase tracking-[0.2em]">{field.field_type}</span>
                      </div>
                    </div>
                  ))}

                  <button 
                    onClick={addField}
                    className="w-full py-10 border-4 border-dashed border-slate-100 dark:border-slate-800 rounded-[3rem] text-slate-300 font-black uppercase tracking-widest text-lg hover:border-indigo-200 hover:text-indigo-400 hover:bg-indigo-50/10 transition-all flex flex-col items-center justify-center gap-4 group"
                  >
                    <Plus className="w-12 h-12 group-hover:scale-125 transition-transform" /> 
                    <span>Insertar Nueva Pregunta</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-8 border-t border-slate-100 flex justify-end sticky bottom-0 bg-white dark:bg-slate-900 pb-4">
              <button 
                onClick={saveAll}
                disabled={loading}
                className="px-12 py-5 bg-indigo-600 text-white rounded-[2rem] font-black uppercase tracking-widest text-sm shadow-2xl shadow-indigo-200 hover:translate-y-[-2px] active:translate-y-[1px] transition-all flex items-center gap-3 disabled:opacity-50"
              >
                <Save className="w-5 h-5" /> {loading ? 'Sincronizando...' : 'Guardar y Publicar'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'scanner' && (
          <div className="flex flex-col items-center justify-center py-10 animate-in zoom-in-95 duration-500 max-w-2xl mx-auto">
            {scanResult ? (
              <div className={`w-full p-8 rounded-[4rem] border-4 flex flex-col items-center text-center ${scanResult.success ? 'bg-green-50 border-green-200 text-green-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
                {scanResult.success ? (
                  <CheckCircle2 className="w-24 h-24 text-green-600 mb-6 drop-shadow-xl" />
                ) : (
                  <XCircle className="w-24 h-24 text-red-600 mb-6 drop-shadow-xl" />
                )}
                <h3 className="text-4xl font-black mb-4">
                  {scanResult.success ? 'Acceso Autorizado' : 'Acceso Denegado'}
                </h3>
                <p className="text-xl font-bold opacity-80 mb-8">{scanResult.message}</p>
                
                {scanResult.attendee && (
                  <div className="bg-white p-8 rounded-[2.5rem] w-full text-left space-y-3 mb-8 shadow-sm">
                    <p className="text-[10px] font-black uppercase text-slate-400">Información del Invitado:</p>
                    <h4 className="text-2xl font-black">{scanResult.attendee.name}</h4>
                    <p className="text-slate-500 font-medium">{scanResult.attendee.email}</p>
                    <div className="pt-4 border-t border-slate-50 flex justify-between items-center">
                      <span className="text-xs font-mono text-slate-300">ID: {scanResult.attendee.id}</span>
                      <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black rounded-full uppercase">Validado con éxito</span>
                    </div>
                  </div>
                )}
                
                <button 
                  onClick={() => setScanResult(null)}
                  className="w-full py-6 bg-slate-900 text-white rounded-[2rem] font-black uppercase tracking-widest text-sm hover:scale-[1.02] active:scale-95 transition-all shadow-xl"
                >
                  Continuar Escaneando
                </button>
              </div>
            ) : (
              <div className="w-full space-y-8">
                <div className="text-center space-y-2 mb-8">
                  <h3 className="text-3xl font-black">Control de Acceso</h3>
                  <p className="text-slate-500 font-medium">Escanea o ingresa el código del invitado manualmente.</p>
                </div>

                <div className="bg-white dark:bg-slate-950 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl space-y-8">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-4">Ingreso Manual</label>
                    <div className="flex gap-3">
                      <input 
                        type="text" 
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && manualCode && handleCheckIn(manualCode)}
                        placeholder="Ej. ABCD-1234"
                        className="flex-1 p-5 rounded-[1.5rem] bg-slate-50 dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 outline-none focus:border-indigo-500 transition-all font-mono font-bold text-center text-xl tracking-widest"
                      />
                      <button 
                        onClick={() => handleCheckIn(manualCode)}
                        disabled={!manualCode}
                        className="px-8 bg-indigo-600 text-white rounded-[1.5rem] font-black uppercase tracking-widest text-xs disabled:opacity-50 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                      >
                        Validar
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100 dark:border-slate-800" /></div>
                    <div className="relative flex justify-center text-[10px] font-black uppercase"><span className="bg-white dark:bg-slate-950 px-4 text-slate-400">O Escanea QR</span></div>
                  </div>

                  <div id="reader" className="overflow-hidden rounded-[2.5rem] border-4 border-slate-100 dark:border-slate-800 shadow-inner bg-black"></div>
                </div>

                <div className="p-6 bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-800 rounded-3xl flex items-start gap-4">
                  <div className="p-2 bg-indigo-200 dark:bg-indigo-800 rounded-xl text-indigo-700 dark:text-indigo-300"><QrCode className="w-5 h-5" /></div>
                  <p className="text-xs text-indigo-800 dark:text-indigo-300 leading-relaxed font-medium">Pide al invitado que te muestre el código QR que se le generó al registrarse. Si no lo tiene, puedes buscarlo en la lista de invitados.</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {showPreview && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl h-[90vh] bg-white rounded-[3rem] overflow-hidden flex flex-col relative shadow-2xl">
            <button 
              onClick={() => setShowPreview(false)}
              className="absolute top-6 right-6 z-50 p-3 bg-white/80 backdrop-blur rounded-full shadow-lg hover:scale-110 active:scale-95 transition-all"
            >
              <XCircle className="w-6 h-6 text-slate-900" />
            </button>
            <div className="flex-1 overflow-auto bg-slate-50 pb-20">
               <div 
                className={`${settings.bg_layout === 'full' ? 'bg-cover bg-center bg-fixed bg-no-repeat' : ''}`}
                style={{ 
                  backgroundColor: settings.bg_color, 
                  fontFamily: settings.font_family, 
                  minHeight: '100%', 
                  color: settings.text_color,
                  backgroundImage: settings.bg_layout === 'full' && settings.bg_image_url ? `url("${settings.bg_image_url}")` : 'none'
                }}
              >
                  {settings.header_image_url && settings.bg_layout !== 'full' && (
                    <img src={settings.header_image_url} alt="Header" className="w-full h-48 lg:h-64 object-cover" />
                  )}
                  <div className="max-w-2xl mx-auto py-12 px-6">
                    {settings.bg_layout === 'full' && (
                      <div className="text-center mb-12 space-y-4">
                        <h1 
                          className="text-4xl lg:text-6xl font-black tracking-tight"
                          style={{
                            fontWeight: settings.title_style.bold ? 'black' : 'normal',
                            fontStyle: settings.title_style.italic ? 'italic' : 'normal',
                            textDecoration: settings.title_style.underline ? 'underline' : 'none',
                            textShadow: '0 4px 12px rgba(0,0,0,0.2)'
                          }}
                        >
                          {settings.title}
                        </h1>
                        <p 
                          className="text-lg lg:text-xl opacity-80"
                          style={{
                            fontWeight: settings.desc_style.bold ? 'bold' : 'normal',
                            fontStyle: settings.desc_style.italic ? 'italic' : 'normal',
                            textDecoration: settings.desc_style.underline ? 'underline' : 'none',
                            textShadow: '0 2px 8px rgba(0,0,0,0.1)'
                          }}
                        >
                          {settings.description}
                        </p>
                      </div>
                    )}

                    <div className={`${settings.bg_layout === 'full' ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl' : 'bg-white dark:bg-slate-900'} p-12 rounded-[3.5rem] shadow-2xl space-y-12 border border-slate-100 dark:border-slate-800 relative`}>
                      {previewSuccess ? (
                        <div className="py-20 text-center space-y-8 animate-in zoom-in-95 duration-500">
                          <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                            <CheckCircle2 className="w-12 h-12" />
                          </div>
                          <div className="space-y-2">
                             <h2 className="text-3xl font-black">¡Registro Exitoso!</h2>
                             <p className="text-slate-500 font-medium tracking-tight">Esto es una previsualización de cómo lo verá tu invitado.</p>
                          </div>
                          <div className="bg-white p-8 rounded-[3rem] shadow-2xl border border-slate-50 max-w-xs mx-auto space-y-6">
                            <div className="bg-slate-50 p-6 rounded-3xl flex items-center justify-center">
                              <QRCodeSVG value="PREVIEW-QR-CODE" size={180} />
                            </div>
                            <div className="text-center space-y-1">
                              <p className="text-xs font-black uppercase text-slate-400 tracking-widest">Tu Código de Acceso:</p>
                              <p className="text-2xl font-black font-mono tracking-tighter">PREVIEW-123</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => {
                              setPreviewSuccess(false);
                              setPreviewData({});
                            }}
                            className="text-indigo-600 font-black uppercase tracking-widest text-xs hover:underline"
                          >
                            Reiniciar Previsualización
                          </button>
                        </div>
                      ) : (
                        <>
                          {settings.header_image_url && settings.bg_layout === 'full' && (
                            <div className="w-full h-48 -mt-12 -mx-12 mb-12 overflow-hidden rounded-t-[3.5rem] border-b border-white/10">
                              <img src={settings.header_image_url} alt="Banner" className="w-full h-full object-cover" />
                            </div>
                          )}
                          
                          {settings.bg_layout !== 'full' && (
                            <div className="space-y-4">
                              <h2 
                                className="text-4xl font-black"
                                style={{
                                  fontWeight: settings.title_style.bold ? 'black' : 'normal',
                                  fontStyle: settings.title_style.italic ? 'italic' : 'normal',
                                  textDecoration: settings.title_style.underline ? 'underline' : 'none'
                                }}
                              >
                                {settings.title || 'Título del Formulario'}
                              </h2>
                              <p 
                                className="text-lg font-medium leading-relaxed opacity-70"
                                style={{
                                  fontWeight: settings.desc_style.bold ? 'bold' : 'normal',
                                  fontStyle: settings.desc_style.italic ? 'italic' : 'normal',
                                  textDecoration: settings.desc_style.underline ? 'underline' : 'none'
                                }}
                              >
                                {settings.description || 'Descripción del registro.'}
                              </p>
                            </div>
                          )}

                          <div className="space-y-10">
                            {fields.map((f, i) => (
                              <div key={i} className="space-y-3">
                                <label className="text-sm font-black uppercase tracking-wider flex items-center gap-2 opacity-80" style={{ color: settings.text_color }}>
                                  {f.label}
                                  {f.is_required && <span className="text-red-500 font-bold">*</span>}
                                </label>
                                
                                {['text', 'email', 'phone', 'date'].includes(f.field_type) && (
                                  <input 
                                    type={f.field_type === 'date' ? 'date' : 'text'}
                                    value={previewData[f.label] || ''}
                                    onChange={(e) => setPreviewData({ ...previewData, [f.label]: e.target.value })}
                                    className="w-full p-5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-indigo-500 outline-none transition-all font-medium"
                                    placeholder={`Tu respuesta aquí...`}
                                  />
                                )}

                                {f.field_type === 'paragraph' && (
                                  <textarea 
                                    rows={4}
                                    value={previewData[f.label] || ''}
                                    onChange={(e) => setPreviewData({ ...previewData, [f.label]: e.target.value })}
                                    className="w-full p-5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-indigo-500 outline-none transition-all font-medium"
                                    placeholder={`Tu respuesta aquí...`}
                                  />
                                )}
                                
                                {f.field_type === 'select' && (
                                  <div className="relative">
                                    <select 
                                      value={previewData[f.label] || ''}
                                      onChange={(e) => setPreviewData({ ...previewData, [f.label]: e.target.value })}
                                      className="w-full p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 font-medium appearance-none outline-none focus:border-indigo-500"
                                    >
                                      <option value="">Selecciona una opción...</option>
                                      {f.options.map((opt, idx) => (
                                        <option key={idx} value={opt}>{opt}</option>
                                      ))}
                                    </select>
                                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                      ▼
                                    </div>
                                  </div>
                                )}

                                {f.field_type === 'radio' && (
                                  <div className="space-y-4 p-2">
                                    {f.options.map((opt, idx) => (
                                      <button 
                                        key={idx} 
                                        onClick={() => setPreviewData({ ...previewData, [f.label]: opt })}
                                        className="flex items-center gap-4 w-full text-left group"
                                      >
                                        <div className={`w-6 h-6 border-2 flex items-center justify-center rounded-full transition-all ${previewData[f.label] === opt ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}>
                                          {previewData[f.label] === opt && <div className="w-2 h-2 bg-white rounded-full" />}
                                        </div>
                                        <span className={`font-medium transition-all ${previewData[f.label] === opt ? 'text-indigo-600 font-bold' : 'opacity-80'}`}>{opt}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {f.field_type === 'checkbox' && (
                                  <div className="space-y-4 p-2">
                                    {f.options.map((opt, idx) => {
                                      const checked = (previewData[f.label] || []).includes(opt);
                                      return (
                                        <button 
                                          key={idx} 
                                          onClick={() => {
                                            const current = previewData[f.label] || [];
                                            const next = checked ? current.filter((c: string) => c !== opt) : [...current, opt];
                                            setPreviewData({ ...previewData, [f.label]: next });
                                          }}
                                          className="flex items-center gap-4 w-full text-left group"
                                        >
                                          <div className={`w-6 h-6 border-2 flex items-center justify-center rounded transition-all ${checked ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'}`}>
                                            {checked && <CheckCircle2 className="w-4 h-4 text-white" />}
                                          </div>
                                          <span className={`font-medium transition-all ${checked ? 'text-indigo-600 font-bold' : 'opacity-80'}`}>{opt}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="pt-8">
                            <button 
                              onClick={() => {
                                setPreviewSuccess(true);
                              }}
                              className="w-full py-6 rounded-3xl font-black uppercase tracking-widest text-sm shadow-xl transition-all brightness-95 hover:scale-[1.01] active:translate-y-1"
                              style={{ backgroundColor: settings.accent_color, color: '#fff' }}
                            >
                              Finalizar Registro (Preview)
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
