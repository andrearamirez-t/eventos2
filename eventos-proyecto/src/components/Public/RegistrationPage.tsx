import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { User, Mail, Phone, CheckCircle2, QrCode, Download, ChevronRight, UserCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'motion/react';

interface Field {
  id: number;
  label: string;
  field_type: 'text' | 'paragraph' | 'radio' | 'checkbox' | 'select' | 'email' | 'phone' | 'date';
  is_required: boolean;
  options: string[];
  correct_answer?: string;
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

export const RegistrationPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const [event, setEvent] = useState<any>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [settings, setSettings] = useState<RegistrationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState<{ id: string; score?: number } | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [step, setStep] = useState(1);

  useEffect(() => {
    fetchConfig();
  }, [eventId]);

  const fetchConfig = async () => {
    try {
      const res = await fetch(`/api/public/events/${eventId}/registration-config`);
      if (res.ok) {
        const data = await res.json();
        setEvent(data.event);
        setFields(data.fields.map((f: any) => ({ ...f, options: JSON.parse(f.options) })));
        setSettings(data.settings);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    
    // Find name and email if they exist in fields
    const nameField = fields.find(f => f.label.toLowerCase().includes('nombre'))?.label || 'Sin Nombre';
    const emailField = fields.find(f => f.label.toLowerCase().includes('email') || f.label.toLowerCase().includes('correo'))?.label || '';

    // Calculate score if graded
    let score = 0;
    if (settings?.is_graded) {
      fields.forEach(f => {
        if (f.correct_answer) {
          const userAnswer = formData[f.label];
          if (Array.isArray(userAnswer)) {
            // For checkboxes, check if arrays match or if userAnswer contains correct one
            if (userAnswer.includes(f.correct_answer)) score++;
          } else if (userAnswer === f.correct_answer) {
            score++;
          }
        }
      });
    }

    try {
      const res = await fetch(`/api/public/events/${eventId}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData[nameField] || 'Participante',
          email: formData[emailField] || '',
          data: formData,
          score: settings?.is_graded ? (score / fields.filter(f => f.correct_answer).length) * 100 : 0
        })
      });
      if (res.ok) {
        const data = await res.json();
        setRegistered({ 
          id: data.attendeeId, 
          score: settings?.is_graded ? Math.round((score / fields.filter(f => f.correct_answer).length) * 100) : undefined 
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!event) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8 text-center">
      <div>
        <h2 className="text-2xl font-black text-slate-800 mb-2">Evento no encontrado</h2>
        <p className="text-slate-500">El link que utilizaste no es válido o el evento ya cerró.</p>
      </div>
    </div>
  );

  const renderField = (field: Field) => {
    const commonStyles = "w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium";
    
    switch (field.field_type) {
      case 'paragraph':
        return (
          <textarea
            required={field.is_required}
            onChange={(e) => setFormData({...formData, [field.label]: e.target.value})}
            placeholder={`Escribe tu ${field.label.toLowerCase()}...`}
            rows={4}
            className={commonStyles}
          />
        );
      case 'select':
        return (
          <select
            required={field.is_required}
            onChange={(e) => setFormData({...formData, [field.label]: e.target.value})}
            className={commonStyles}
          >
            <option value="">Selecciona una opción...</option>
            {field.options.map((opt, i) => (
              <option key={i} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'radio':
        return (
          <div className="space-y-3 p-2">
            {field.options.map((opt, i) => (
              <label key={i} className="flex items-center gap-3 cursor-pointer group">
                <input
                  type="radio"
                  name={field.label}
                  value={opt}
                  required={field.is_required}
                  onChange={(e) => setFormData({...formData, [field.label]: e.target.value})}
                  className="w-5 h-5 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 transition-colors">{opt}</span>
              </label>
            ))}
          </div>
        );
      case 'checkbox':
        return (
          <div className="space-y-3 p-2">
            {field.options.map((opt, i) => (
              <label key={i} className="flex items-center gap-3 cursor-pointer group">
                <input
                  type="checkbox"
                  value={opt}
                  onChange={(e) => {
                    const current = (formData[field.label] as any || '').split(', ').filter(Boolean);
                    let next;
                    if (e.target.checked) {
                      next = [...current, opt];
                    } else {
                      next = current.filter((val: string) => val !== opt);
                    }
                    setFormData({...formData, [field.label]: next.join(', ')});
                  }}
                  className="w-5 h-5 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <span className="text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 transition-colors">{opt}</span>
              </label>
            ))}
          </div>
        );
      case 'date':
        return (
          <input
            type="date"
            required={field.is_required}
            onChange={(e) => setFormData({...formData, [field.label]: e.target.value})}
            className={commonStyles}
          />
        );
      default:
        return (
          <input
            type={field.field_type === 'email' ? 'email' : field.field_type === 'phone' ? 'tel' : 'text'}
            required={field.is_required}
            onChange={(e) => setFormData({...formData, [field.label]: e.target.value})}
            placeholder={`Ingresa tu ${field.label.toLowerCase()}...`}
            className={commonStyles}
          />
        );
    }
  };

  return (
    <div 
      className={`min-h-screen py-12 px-4 ${settings?.bg_layout === 'full' ? 'bg-cover bg-center bg-fixed bg-no-repeat' : ''}`} 
      style={{ 
        backgroundColor: settings?.bg_color || '#f8fafc',
        backgroundImage: settings?.bg_layout === 'full' && settings.bg_image_url ? `url("${settings.bg_image_url}")` : 'none',
        fontFamily: settings?.font_family || 'Inter',
        color: settings?.text_color || '#1e293b'
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&family=Playfair+Display:wght@700;900&family=JetBrains+Mono:wght@500&display=swap');
      `}</style>
      
      <div className="max-w-2xl mx-auto">
        {settings?.bg_layout === 'full' && (
          <div className="text-center mb-12 space-y-4">
            <motion.h1 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl lg:text-6xl font-black tracking-tight"
              style={{
                fontWeight: settings.title_style.bold ? 'black' : 'normal',
                fontStyle: settings.title_style.italic ? 'italic' : 'normal',
                textDecoration: settings.title_style.underline ? 'underline' : 'none',
                textShadow: '0 4px 12px rgba(0,0,0,0.2)'
              }}
            >
              {settings.title || event.name}
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-lg lg:text-xl opacity-80 max-w-lg mx-auto"
              style={{
                fontWeight: settings.desc_style.bold ? 'bold' : 'normal',
                fontStyle: settings.desc_style.italic ? 'italic' : 'normal',
                textDecoration: settings.desc_style.underline ? 'underline' : 'none',
                textShadow: '0 2px 8px rgba(0,0,0,0.1)'
              }}
            >
              {settings.description || event.description || 'Bienvenido al registro del evento.'}
            </motion.p>
          </div>
        )}

        <AnimatePresence mode="wait">
          {!registered ? (
            <motion.div 
              key="form"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`${settings?.bg_layout === 'full' ? 'bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl' : 'bg-white dark:bg-slate-900'} rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden`}
            >
              {settings?.header_image_url && (
                <div className="w-full h-48 lg:h-64 overflow-hidden border-b border-white/10">
                  <img src={settings.header_image_url} alt="Banner" className="w-full h-full object-cover" />
                </div>
              )}
              
              {settings?.bg_layout !== 'full' && (
                <div 
                  className="p-10 text-white relative"
                  style={{ backgroundColor: settings?.accent_color || '#4f46e5' }}
                >
                  <div className="absolute top-0 right-0 p-12 opacity-10">
                    <UserCheck className="w-48 h-48 rotate-12" />
                  </div>
                  <h1 
                    className="text-4xl relative z-10"
                    style={{
                      fontWeight: settings?.title_style.bold ? '900' : 'normal',
                      fontStyle: settings?.title_style.italic ? 'italic' : 'normal',
                      textDecoration: settings?.title_style.underline ? 'underline' : 'none'
                    }}
                  >
                    {settings?.title || event.name}
                  </h1>
                  <p 
                    className="mt-4 relative z-10 opacity-90 text-lg"
                    style={{
                      fontWeight: settings?.desc_style.bold ? 'bold' : 'normal',
                      fontStyle: settings?.desc_style.italic ? 'italic' : 'normal',
                      textDecoration: settings?.desc_style.underline ? 'underline' : 'none'
                    }}
                  >
                    {settings?.description || event.description || 'Bienvenido al registro del evento.'}
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="p-10 space-y-10">
                <div className="grid grid-cols-1 gap-8">
                  {fields.map((field) => (
                    <div key={field.id} className="space-y-3">
                      <label className="text-sm font-black uppercase tracking-wider flex items-center gap-2 opacity-80" style={{ color: settings?.text_color }}>
                        {field.label}
                        {field.is_required && <span className="text-red-500 font-bold">*</span>}
                      </label>
                      {renderField(field)}
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-6 text-white rounded-[2rem] font-black text-lg shadow-xl shadow-indigo-100 dark:shadow-none transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  style={{ backgroundColor: settings?.accent_color || '#4f46e5' }}
                >
                  {submitting ? (
                    <span className="flex items-center gap-3">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Procesando...
                    </span>
                  ) : (
                    <>
                      Registrarme Ahora
                      <ChevronRight className="w-6 h-6" />
                    </>
                  )}
                </button>
                
                <p className="text-center text-xs text-slate-400 font-medium">Al registrarte, aceptas que tus datos sean compartidos con el organizador para fines del evento.</p>
              </form>
            </motion.div>
          ) : (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden text-center p-12"
            >
              <div className="mb-8 inline-flex p-4 bg-green-100 text-green-600 rounded-full animate-bounce">
                <CheckCircle2 className="w-16 h-16" />
              </div>
              <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-4">¡Registro Exitoso!</h2>
              {registered.score !== undefined && (
                <div className="mb-6 p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl inline-block border-2 border-indigo-100 dark:border-indigo-800">
                  <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">Tu Calificación</div>
                  <div className="text-4xl font-black text-indigo-600">{registered.score}%</div>
                </div>
              )}
              <p className="text-slate-500 dark:text-slate-400 mb-10 max-w-sm mx-auto">Tu entrada ha sido generada. Presenta este código QR al ingresar al evento.</p>
              
              <div className="bg-indigo-50 dark:bg-slate-800/50 p-8 rounded-[2.5rem] mb-10 inline-block">
                <div className="bg-white p-6 rounded-3xl shadow-sm mb-4">
                  <QRCodeSVG value={registered.id} size={200} />
                </div>
                <div className="text-indigo-600 font-black tracking-widest text-lg font-mono">
                  {registered.id}
                </div>
              </div>

              <div className="space-y-4">
                <button 
                  onClick={() => window.print()}
                  className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  <Download className="w-5 h-5" /> Descargar Pase
                </button>
                <div className="flex gap-4">
                  <div className="flex-1 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl flex flex-col items-center">
                    <QrCode className="w-5 h-5 text-indigo-600 mb-1" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Firma Digital</span>
                  </div>
                  <div className="flex-1 p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl flex flex-col items-center">
                    <User className="w-5 h-5 text-indigo-600 mb-1" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Intransferible</span>
                  </div>
                </div>
              </div>

              <p className="mt-10 text-slate-400 text-sm">Este código es personal. No lo compartas con nadie.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
