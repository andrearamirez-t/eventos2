import React, { useState, useEffect, useRef } from 'react';
import { Camera, CheckCircle2, Loader2 } from 'lucide-react';
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode';
import { cn } from '../../lib/utils';

interface ScannerViewProps {
  onScan: (id: string) => Promise<{success: boolean, message: string}>;
}

export const ScannerView: React.FC<ScannerViewProps> = ({ onScan }) => {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success' | 'error'>('idle');
  const [scanMessage, setScanMessage] = useState('');

  const playSound = (type: 'success' | 'error') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      if (type === 'success') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
        oscillator.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
      } else {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.2);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.3);
      }
    } catch (e) {
      console.error("Audio playback failed", e);
    }
  };

  const handleDecodedText = async (decodedText: string) => {
    if (scanStatus === 'scanning' || scanStatus === 'success') return;
    setScanStatus('scanning');
    
    try {
      const result = await onScan(decodedText);
      if (result.success) {
        setScanStatus('success');
        setScanMessage(result.message);
        playSound('success');
      } else {
        setScanStatus('error');
        setScanMessage(result.message);
        playSound('error');
        setTimeout(() => setScanStatus('idle'), 3000);
      }
    } catch (e) {
      setScanStatus('error');
      setScanMessage('Error al procesar el código');
      playSound('error');
      setTimeout(() => setScanStatus('idle'), 3000);
    }
  };

  useEffect(() => {
    scannerRef.current = new Html5QrcodeScanner(
      "qr-reader",
      { 
        fps: 10, 
        qrbox: { width: 250, height: 250 },
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
        rememberLastUsedCamera: true
      },
      false
    );
    
    scannerRef.current.render(handleDecodedText, (error) => {});

    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear().catch(console.error);
      }
    };
  }, []);

  return (
    <div className="p-4 pb-24 flex flex-col items-center justify-center min-h-[80vh] max-w-md mx-auto">
      <div className={cn(
        "w-full rounded-[2.5rem] shadow-2xl overflow-hidden border transition-all duration-300",
        scanStatus === 'success' ? "bg-green-50 border-green-500 shadow-green-500/20" :
        scanStatus === 'error' ? "bg-red-50 border-red-500 shadow-red-500/20" :
        "bg-white border-slate-100"
      )}>
        <div className={cn(
          "p-10 text-white text-center relative overflow-hidden transition-colors duration-300",
          scanStatus === 'success' ? "bg-green-600" :
          scanStatus === 'error' ? "bg-red-600" :
          "bg-indigo-900"
        )}>
          {scanStatus === 'success' ? (
            <CheckCircle2 className="w-12 h-12 mx-auto mb-4 animate-bounce" />
          ) : (
            <Camera className="w-12 h-12 mx-auto mb-4" />
          )}
          <h2 className="text-2xl font-black">
            {scanStatus === 'success' ? '¡Éxito!' : scanStatus === 'error' ? 'Error' : 'Escanear QR'}
          </h2>
          <p className="text-sm mt-2 opacity-80">
            {scanStatus === 'idle' ? 'Apunta al código QR de la estación' : scanMessage}
          </p>
        </div>
        
        <div className="p-6 bg-slate-50 relative">
          {scanStatus === 'scanning' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-3xl m-6">
              <Loader2 className="w-10 h-10 text-white animate-spin" />
            </div>
          )}
          <div id="qr-reader" className="w-full rounded-3xl overflow-hidden shadow-inner bg-black"></div>
        </div>
      </div>
    </div>
  );
};
