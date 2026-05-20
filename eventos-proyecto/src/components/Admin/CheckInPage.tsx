import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, XCircle, Loader2, ArrowLeft } from 'lucide-react';
import { Html5QrcodeScanner } from 'html5-qrcode';

interface Attendee {
  id: string;
  name: string;
  email: string;
  is_checked_in: boolean;
  checked_in_at: string;
}

export const CheckInPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [token] = useState<string | null>(localStorage.getItem('token'));
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string; attendee?: Attendee } | null>(null);
  const [eventName, setEventName] = useState('');

  useEffect(() => {
    if (!token) {
       navigate('/');
       return;
    }
    fetchEventName();
  }, [eventId, token]);

  const fetchEventName = async () => {
    try {
      const res = await fetch(`/api/public/events/${eventId}/registration-config`);
      if (res.ok) {
        const data = await res.json();
        setEventName(data.event.name);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCheckIn = async (attendeeId: string) => {
    setLoading(true);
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
      } else {
        setScanResult({ success: false, message: data.error, attendee: data.attendee });
      }
    } catch (e) {
      setScanResult({ success: false, message: 'Error de conexión' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let scanner: Html5QrcodeScanner | null = null;
    if (!scanResult && !loading) {
      scanner = new Html5QrcodeScanner("checkin-reader", { fps: 10, qrbox: 250 }, false);
      scanner.render((decodedText) => {
        handleCheckIn(decodedText);
        scanner?.clear();
      }, (err) => {});
    }
    return () => {
      scanner?.clear();
    };
  }, [scanResult, loading]);

  if (!token) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col items-center justify-center p-6">
      <div className="max-w-md w-full space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight">Control de Asistencia</h1>
          <p className="text-slate-400 font-medium">{eventName || 'Cargando evento...'}</p>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 animate-spin text-indigo-500" />
            <p className="font-bold text-lg animate-pulse">Validando código...</p>
          </div>
        ) : scanResult ? (
          <div className={`p-8 rounded-[3rem] border-2 animate-in zoom-in-95 duration-300 ${scanResult.success ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
            <div className="flex flex-col items-center gap-6">
              {scanResult.success ? (
                <CheckCircle2 className="w-20 h-20 text-green-500" />
              ) : (
                <XCircle className="w-20 h-20 text-red-500" />
              )}
              
              <div className="space-y-2">
                <h2 className="text-2xl font-black">{scanResult.message}</h2>
                {scanResult.attendee && (
                  <div className="space-y-1">
                    <p className="text-xl font-bold text-white">{scanResult.attendee.name}</p>
                    <p className="text-slate-400">{scanResult.attendee.email}</p>
                    {scanResult.attendee.is_checked_in && (
                       <p className="text-xs text-slate-500 mt-4">Registrado: {new Date(scanResult.attendee.checked_in_at).toLocaleTimeString()}</p>
                    )}
                  </div>
                )}
              </div>

              <button 
                onClick={() => setScanResult(null)}
                className="w-full py-4 bg-white text-slate-950 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 transition-all shadow-xl"
              >
                Escanear Siguiente
              </button>
            </div>
          </div>
        ) : (
          <div className="relative">
            <div id="checkin-reader" className="overflow-hidden rounded-[2.5rem] border-4 border-indigo-500/30 shadow-2xl bg-black"></div>
            <div className="mt-8 flex flex-col items-center gap-2">
              <Camera className="w-8 h-8 text-indigo-500 animate-pulse" />
              <p className="text-sm font-bold text-slate-400">Posiciona el código QR frente a la cámara</p>
            </div>
          </div>
        )}

        <button 
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-slate-500 hover:text-white transition-colors mx-auto pt-8 font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Volver al Panel
        </button>
      </div>
    </div>
  );
};
