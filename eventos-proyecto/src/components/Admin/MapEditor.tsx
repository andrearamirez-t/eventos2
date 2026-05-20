import React, { useState, useRef, useEffect } from 'react';
import { Save, Plus, Trash2, MapIcon, Maximize2, RotateCw, Move, Square, Circle as CircleIcon, Type as TypeIcon, MousePointer2, ZoomIn, ZoomOut, Maximize, Palette, PenTool, Hand, Sparkles, Trophy, Loader2, RefreshCw } from 'lucide-react';
import { Stage, Layer, Image as KonvaImage, Rect, Transformer, Group, Text, Ellipse, Line, Circle } from 'react-konva';
import useImage from 'use-image';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { Station } from '../../types';
import { cn } from '../../lib/utils';
import { PRESET_COLORS } from '../../constants';
import { TriviaEditor } from './TriviaEditor';
import { TriviaQuizView } from '../User/TriviaQuizView';
import { Eye, Save as SaveIcon } from 'lucide-react';

interface MapEditorProps {
  floorPlanUrl: string | null;
  stations: Station[];
  onSaveStations: (stations: Station[]) => void;
  onUpdateFloorPlan: (url: string) => void;
  eventId?: number | string | null;
  token?: string;
}

type Tool = 'select' | 'rect' | 'circle' | 'poly' | 'pan';

export const MapEditor: React.FC<MapEditorProps> = ({ 
  floorPlanUrl, 
  stations, 
  onSaveStations,
  onUpdateFloorPlan,
  eventId,
  token
}) => {
  const [localStations, setLocalStations] = useState<Station[]>(stations);
  const [history, setHistory] = useState<Station[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'trivia'>('general');
  const [activeTool, setActiveTool] = useState<Tool>('rect');
  const [isScanning, setIsScanning] = useState(false);
  const [image] = useImage(floorPlanUrl || '');
  const stageRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [newShape, setNewShape] = useState<{ x: number, y: number, w: number, h: number, points?: number[] } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [previewTrivia, setPreviewTrivia] = useState(false);
  const [ranking, setRanking] = useState<any[]>([]);
  const [loadingRanking, setLoadingRanking] = useState(false);
  
  const selectedStation = localStations.find(s => s.id === selectedId);

  useEffect(() => {
    if (selectedStation && eventId && token) {
      fetchRanking(selectedStation.id);
    }
  }, [selectedStation, eventId, token]);

  const fetchRanking = async (stationId: string) => {
    setLoadingRanking(true);
    try {
      const res = await fetch(`/api/admin/events/${eventId}/stations/${stationId}/trivia/ranking`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setRanking(await res.json());
    } catch (e) {
      console.error("Fetch ranking error:", e);
    } finally {
      setLoadingRanking(false);
    }
  };

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const width = containerRef.current.offsetWidth;
        setDimensions({
          width: width,
          height: width * (image ? image.height / image.width : 0.5)
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [image]);

  useEffect(() => {
     setLocalStations(stations);
  }, [stations]);

  const handleAIScan = async () => {
    if (!floorPlanUrl) return;
    
    // Save state before scan
    setHistory(prev => [...prev, localStations]);
    
    try {
      setIsScanning(true);
      
      let base64Data = '';
      let mimeType = 'image/png';

      if (floorPlanUrl.startsWith('data:')) {
        const parts = floorPlanUrl.split(',');
        mimeType = parts[0].split(':')[1].split(';')[0];
        base64Data = parts[1];
      } else {
        // Fetch image via proxy to avoid CORS issues
        const response = await fetch(`/api/proxy-image?url=${encodeURIComponent(floorPlanUrl)}`);
        if (!response.ok) {
          const text = await response.text();
          throw new Error(`Error al obtener imagen del plano: ${response.status} - ${text.substring(0, 100)}`);
        }
        
        const blob = await response.blob();
        mimeType = blob.type;
        const reader = new FileReader();
        
        base64Data = await new Promise<string>((resolve) => {
          reader.onloadend = () => {
            const base64String = (reader.result as string).split(',')[1];
            resolve(base64String);
          };
          reader.readAsDataURL(blob);
        });
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const prompt = `Act as a high-precision architectural digitizer. Your task is to CALCARE (trace) the event floor plan image with absolute geometrical fidelity. 
      
      CRITICAL CONSTRAINTS:
      1. ZERO SIMPLIFICATION: If an area (stand, booth, pavilion) is L-shaped, diagonal, or irregular, you MUST return a polygon that captures every single corner. Never approximate a complex shape with a generic rectangle.
      2. EXACT GEOMETRY: Trace the exact outline of every colored stand and architectural area. Every diagonal line and non-orthogonal corner must be represented exactly as it appears.
      3. NO INVENTIONS/DECORATIONS: Do not add any supplementary vectors or interpret empty spaces. Only digitize the actual structures shown on the map. 
      4. PIXEL-PERFECT COORDINATES: Vertices [x1, y1, x2, y2, ...] must be exact percentages (0-100) of the image's dimensions, matching the edges of the shapes.
      5. SEMANTIC IDENTIFICATION: Read labels within or near the shapes to name them accurately (e.g., 'Pabellón 11-16', 'Auditorio José Silva').
      
      Return ONLY a JSON array of objects.
      Example structure: [{"name": "Pabellón Brasil", "points": [5.2, 10.1, 15.8, 10.1, 15.8, 25.4, 20.1, 25.4, 20.1, 35.0, 5.2, 35.0]}]`;

      const aiResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                points: { 
                  type: Type.ARRAY, 
                  items: { type: Type.NUMBER }
                },
              },
              required: ["name", "points"]
            }
          }
        }
      });

      const text = aiResponse.text;
      if (!text) throw new Error("La IA no devolvió ninguna respuesta.");
      
      let detectedStations;
      try {
        detectedStations = JSON.parse(text);
      } catch (e) {
        console.error("AI returned invalid JSON:", text);
        throw new Error("La IA devolvió una respuesta inválida.");
      }
      
      const newStations: Station[] = detectedStations.map((s: any, index: number) => {
          // Calculate bounding box from AI points (%)
          const xs: number[] = [];
          const ys: number[] = [];
          for (let i = 0; i < s.points.length; i += 2) {
            xs.push(s.points[i]);
            ys.push(s.points[i+1]);
          }
          
          const minX = Math.min(...xs);
          const maxX = Math.max(...xs);
          const minY = Math.min(...ys);
          const maxY = Math.max(...ys);
          
          const w = Math.max(0.1, maxX - minX);
          const h = Math.max(0.1, maxY - minY);

          // Convert absolute percentage points to relative percentage points for the group
          const relativePoints = s.points.map((p: number, i: number) => {
            if (i % 2 === 0) return ((p - minX) / w) * 100;
            return ((p - minY) / h) * 100;
          });

          return {
            id: `ai-station-${Date.now()}-${index}`,
            event_id: 0,
            name: s.name,
            description: '',
            focus: 'Digitalización IA',
            color: 'bg-indigo-600',
            x: minX,
            y: minY,
            w: w,
            h: h,
            rotation: 0,
            shape_type: 'poly',
            points: relativePoints
          };
        });
        
        setLocalStations(prev => [...prev, ...newStations]);
        alert(`Se han detectado y vectorizado ${newStations.length} áreas con precisión geométrica.`);
    } catch (error) {
      console.error("Error scanning map with AI:", error);
      alert("Hubo un error al digitalizar el mapa con IA. Asegúrate de que la URL de la imagen sea válida y accesible.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleZoom = (direction: 'in' | 'out' | 'reset') => {
    if (direction === 'reset') {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      return;
    }
    const factor = direction === 'in' ? 1.2 : 0.8;
    setScale(prev => Math.min(Math.max(prev * factor, 0.5), 5));
  };

  const handleWheel = (e: any) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const newScale = e.evt.deltaY < 0 ? oldScale * 1.05 : oldScale * 0.95;
    const clampedScale = Math.min(Math.max(newScale, 0.5), 5);

    setScale(clampedScale);
    setPosition({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    });
  };

  const undo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory(prev => prev.slice(0, -1));
    setLocalStations(previous);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [history, localStations]);

  const pushToHistory = () => {
    setHistory(prev => [...prev.slice(-29), localStations]); // Keep last 30 states
  };

  const finalizePolygon = () => {
    if (newShape && newShape.points && newShape.points.length >= 6) {
      pushToHistory();
      const xs = newShape.points.filter((_, i) => i % 2 === 0);
      const ys = newShape.points.filter((_, i) => i % 2 !== 0);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      const newId = `station-${Date.now()}`;
      const station: Station = {
        id: newId,
        event_id: 0,
        name: `Stand ${localStations.length + 1}`,
        description: '',
        focus: 'General',
        color: 'bg-indigo-600',
        x: (minX / dimensions.width) * 100,
        y: (minY / dimensions.height) * 100,
        w: (Math.max(1, maxX - minX) / dimensions.width) * 100,
        h: (Math.max(1, maxY - minY) / dimensions.height) * 100,
        rotation: 0,
        shape_type: 'poly',
        points: newShape.points.map((p, i) => {
          if (i % 2 === 0) {
            return ((p - minX) / Math.max(1, maxX - minX)) * 100;
          } else {
            return ((p - minY) / Math.max(1, maxY - minY)) * 100;
          }
        })
      };
      setLocalStations([...localStations, station]);
      setSelectedId(newId);
    }
    setIsDrawing(false);
    setNewShape(null);
  };

  const handleMouseDown = (e: any) => {
    if (activeTool === 'select' || activeTool === 'pan') return;
    
    const clickedOnBackground = e.target === e.target.getStage() || e.target.name() === 'map-background';
    
    if (clickedOnBackground) {
      pushToHistory();
      const stage = stageRef.current;
      const pos = stage.getRelativePointerPosition();

      if (activeTool === 'poly') {
        setSelectedId(null);
        if (!newShape || !newShape.points) {
          setIsDrawing(true);
          setNewShape({ x: pos.x, y: pos.y, w: 0, h: 0, points: [pos.x, pos.y] });
        } else {
          const firstX = newShape.points[0];
          const firstY = newShape.points[1];
          const dist = Math.sqrt(Math.pow(pos.x - firstX, 2) + Math.pow(pos.y - firstY, 2));
          
          if (dist < 10) {
            finalizePolygon();
          } else {
            setNewShape({
              ...newShape,
              points: [...newShape.points, pos.x, pos.y]
            });
          }
        }
      } else {
        setSelectedId(null);
        setIsDrawing(true);
        setNewShape({ x: pos.x, y: pos.y, w: 0, h: 0 });
      }
    }
  };

  const handleMouseMove = (e: any) => {
    const stage = stageRef.current;
    const pos = stage.getRelativePointerPosition();
    setMousePos(pos);

    if (!isDrawing || !newShape) return;
    if (activeTool !== 'poly') {
      setNewShape({
        ...newShape,
        w: pos.x - newShape.x,
        h: pos.y - newShape.y
      });
    }
  };

  const handleMouseUp = () => {
    if (isDrawing && newShape && activeTool !== 'poly') {
      const isTiny = Math.abs(newShape.w) < 5 || Math.abs(newShape.h) < 5;
      if (!isTiny) {
        const newId = `station-${Date.now()}`;
        const station: Station = {
          id: newId,
          event_id: 0,
          name: `Stand ${localStations.length + 1}`,
          description: '',
          focus: 'General',
          color: 'bg-indigo-600',
          x: (newShape.w > 0 ? newShape.x : newShape.x + newShape.w) / dimensions.width * 100,
          y: (newShape.h > 0 ? newShape.y : newShape.y + newShape.h) / dimensions.height * 100,
          w: Math.abs(newShape.w) / dimensions.width * 100,
          h: Math.abs(newShape.h) / dimensions.height * 100,
          rotation: 0,
          shape_type: activeTool as any
        };
        setLocalStations([...localStations, station]);
        setSelectedId(newId);
      }
      setIsDrawing(false);
      setNewShape(null);
    }
  };

  const handleTransformEnd = (e: any, id: string) => {
    pushToHistory();
    const node = e.target;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    node.scaleX(1);
    node.scaleY(1);

    setLocalStations(prev => prev.map(s => {
      if (s.id === id) {
        return {
          ...s,
          x: (node.x() / dimensions.width) * 100,
          y: (node.y() / dimensions.height) * 100,
          w: ((node.width() * scaleX) / dimensions.width) * 100,
          h: ((node.height() * scaleY) / dimensions.height) * 100,
          rotation: node.rotation()
        };
      }
      return s;
    }));
  };

  const handleDragEnd = (e: any, id: string) => {
    // Only process the drag if it's the group itself being dragged, not a point handle
    if (e.target !== e.currentTarget) return;
    
    pushToHistory();
    const node = e.target;
    setLocalStations(prev => prev.map(s => {
      if (s.id === id) {
        return {
          ...s,
          x: (node.x() / dimensions.width) * 100,
          y: (node.y() / dimensions.height) * 100
        };
      }
      return s;
    }));
  };

  const updateStation = (id: string, updates: Partial<Station>) => {
    // Don't push to history on every keystroke, but maybe we should debounced or on blur
    // For now simple push
    setLocalStations(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handlePointDragStart = () => {
    pushToHistory();
  };

  const handlePointDragMove = (stationId: string, pointIndex: number, newX: number, newY: number, boxWidth: number, boxHeight: number) => {
    setLocalStations(prev => prev.map(s => {
      if (s.id === stationId && s.points) {
        const newPoints = [...s.points];
        // Convert screen pixel position back to percentage relative to the bounding box
        newPoints[pointIndex * 2] = (newX / boxWidth) * 100;
        newPoints[pointIndex * 2 + 1] = (newY / boxHeight) * 100;
        return { ...s, points: newPoints };
      }
      return s;
    }));
  };

  const deleteStation = (id: string) => {
    pushToHistory();
    setLocalStations(prev => prev.filter(s => s.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto p-4">
      <AnimatePresence>
        {previewTrivia && selectedStation?.trivia_config && (
          <TriviaQuizView 
            station={selectedStation}
            config={selectedStation.trivia_config}
            onComplete={() => setPreviewTrivia(false)}
            onClose={() => setPreviewTrivia(false)}
          />
        )}
      </AnimatePresence>
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-2xl font-black flex items-center gap-3">
            <MapIcon className="w-8 h-8 text-indigo-600" />
            Diseño Interactivo del Mapa
          </h2>
          <p className="text-slate-500 font-medium">Dibuja, arrastra y rota los stands sobre el plano del evento</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onSaveStations(localStations)}
            className="px-8 py-4 bg-green-600 text-white rounded-2xl font-black flex items-center gap-2 hover:bg-green-700 shadow-xl shadow-green-100 transition-all active:scale-95"
          >
            <Save className="w-5 h-5" /> PUBLICAR MAPA
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main Editor Area */}
        <div className="flex-1 space-y-4">
          {/* Toolbar */}
          <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 shadow-sm">
             <ToolButton 
                active={activeTool === 'select'} 
                onClick={() => setActiveTool('select')} 
                icon={<MousePointer2 className="w-5 h-5" />} 
                label="Seleccionar" 
             />
             <div className="w-px h-6 bg-slate-100 dark:bg-slate-800 mx-1" />
             <ToolButton 
                active={activeTool === 'rect'} 
                onClick={() => setActiveTool('rect')} 
                icon={<Square className="w-5 h-5" />} 
                label="Rectángulo" 
             />
             <ToolButton 
                active={activeTool === 'circle'} 
                onClick={() => setActiveTool('circle')} 
                icon={<CircleIcon className="w-5 h-5" />} 
                label="Círculo" 
             />
             <ToolButton 
                active={activeTool === 'poly'} 
                onClick={() => setActiveTool('poly')} 
                icon={<PenTool className="w-5 h-5" />} 
                label="Selección Libre" 
             />
             <ToolButton 
                active={activeTool === 'pan'} 
                onClick={() => setActiveTool('pan')} 
                icon={<Hand className="w-5 h-5" />} 
                label="Mover Mapa" 
             />
             
             <div className="w-px h-6 bg-slate-100 dark:bg-slate-800 mx-1" />
             
             <ToolButton 
                active={false} 
                onClick={handleAIScan} 
                icon={<Sparkles className={cn("w-5 h-5 text-indigo-500", isScanning && "animate-pulse")} />} 
                label={isScanning ? "Escaneando..." : "Digitalizar con IA"} 
                disabled={isScanning || !floorPlanUrl}
             />
             
             <div className="flex items-center gap-1">
                <button onClick={() => handleZoom('in')} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"><ZoomIn className="w-5 h-5" /></button>
                <button onClick={() => handleZoom('out')} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"><ZoomOut className="w-5 h-5" /></button>
                <button onClick={() => handleZoom('reset')} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"><Maximize className="w-5 h-5" /></button>
             </div>

             <div className="w-px h-6 bg-slate-100 dark:bg-slate-800 mx-1" />
             
             <ToolButton 
                active={false}
                onClick={undo}
                icon={<RotateCw className="w-5 h-5" />}
                label={`Deshacer ${history.length > 0 ? `(${history.length})` : ''}`}
                disabled={history.length === 0}
             />

             <div className="ml-auto flex items-center gap-3 px-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Plano URL:</span>
                <input 
                  type="text"
                  value={floorPlanUrl || ''}
                  onChange={(e) => onUpdateFloorPlan(e.target.value)}
                  className="px-4 py-2 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-100 dark:border-slate-800 text-xs w-64 focus:border-indigo-500 outline-none transition-all"
                  placeholder="URL del plano..."
                />
             </div>
          </div>

          <div 
            ref={containerRef}
            className="relative rounded-[3rem] overflow-hidden border-4 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 shadow-inner group"
            style={{ height: dimensions.height || 500 }}
          >
            <Stage
              width={dimensions.width}
              height={dimensions.height || 500}
              scaleX={scale}
              scaleY={scale}
              x={position.x}
              y={position.y}
              draggable={activeTool === 'pan'}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onWheel={handleWheel}
              onDragEnd={(e) => {
                if (activeTool === 'pan') {
                  setPosition({ x: e.target.x(), y: e.target.y() });
                }
              }}
              onDblClick={() => {
                if (activeTool === 'poly' && isDrawing) {
                  finalizePolygon();
                }
              }}
              ref={stageRef}
              className={cn("bg-slate-50 dark:bg-slate-950", activeTool === 'pan' ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair")}
            >
              <Layer>
                {image && (
                  <KonvaImage
                    image={image}
                    name="map-background"
                    width={dimensions.width}
                    height={dimensions.height}
                    opacity={1}
                  />
                )}
                
                {localStations.map((station) => (
                  <StationShape
                    key={station.id}
                    station={station}
                    dimensions={dimensions}
                    isSelected={station.id === selectedId}
                    onSelect={() => setSelectedId(station.id)}
                    onDragEnd={(e: any) => handleDragEnd(e, station.id)}
                    onTransformEnd={(e: any) => handleTransformEnd(e, station.id)}
                    onPointDragStart={handlePointDragStart}
                    onPointDrag={(index: number, x: number, y: number, bw: number, bh: number) => handlePointDragMove(station.id, index, x, y, bw, bh)}
                  />
                ))}

                {newShape && (
                  activeTool === 'poly' ? (
                    <Group>
                      <Line
                        points={newShape.points}
                        stroke="#4f46e5"
                        strokeWidth={2}
                        closed={false}
                        fill="rgba(79, 70, 229, 0.1)"
                      />
                      {newShape.points && newShape.points.length >= 2 && (
                        <React.Fragment>
                          <Line
                            points={[...newShape.points, mousePos.x, mousePos.y]}
                            stroke="#4f46e5"
                            strokeWidth={1}
                            dash={[5, 5]}
                          />
                          <Circle
                            x={newShape.points[0]}
                            y={newShape.points[1]}
                            radius={6}
                            fill="#4f46e5"
                            stroke="white"
                            strokeWidth={2}
                            shadowBlur={5}
                          />
                        </React.Fragment>
                      )}
                      {/* Last point to follow mouse or current vertices */}
                    </Group>
                  ) : (
                    <Rect
                      x={newShape.x}
                      y={newShape.y}
                      width={newShape.w}
                      height={newShape.h}
                      stroke="#4f46e5"
                      strokeWidth={2}
                      dash={[5, 5]}
                      cornerRadius={activeTool === 'circle' ? 999 : 0}
                    />
                  )
                )}
              </Layer>
            </Stage>

            {!floorPlanUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 pointer-events-none">
                <MapIcon className="w-16 h-16 opacity-10 mb-4" />
                <p className="font-black uppercase tracking-widest text-sm">Carga una imagen para empezar</p>
              </div>
            )}
            
            <div className="absolute bottom-6 right-6 flex items-center gap-2 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-3 py-2 rounded-2xl border border-white/20 shadow-xl">
               <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Zoom: {Math.round(scale * 100)}%</span>
            </div>
          </div>
        </div>

        {/* Sidebar Controls */}
        <div className="w-full lg:w-96 space-y-6">
          {selectedStation ? (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-xl animate-in slide-in-from-right-5">
              <div className="flex justify-between items-center mb-8 gap-4">
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setSelectedId(null)}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                    title="Volver a la lista"
                  >
                    <MousePointer2 className="w-5 h-5 text-slate-400 rotate-[-90deg]" />
                  </button>
                  <h4 className="font-black text-xs uppercase tracking-widest text-indigo-500">Propiedades</h4>
                </div>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteStation(selectedStation.id);
                  }}
                  className="p-3 text-red-500 hover:bg-red-50 hover:text-red-600 rounded-2xl transition-all active:scale-95"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-100 dark:border-slate-800 mb-6 font-black text-[10px] uppercase tracking-widest">
                <button
                  onClick={() => setActiveTab('general')}
                  className={cn(
                    "flex-1 pb-3 transition-all border-b-2",
                    activeTab === 'general' ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400"
                  )}
                >
                  General
                </button>
                <button
                  onClick={() => setActiveTab('trivia')}
                  className={cn(
                    "flex-1 pb-3 transition-all border-b-2",
                    activeTab === 'trivia' ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-400"
                  )}
                >
                  Trivia
                </button>
              </div>

              {activeTab === 'general' ? (
                <div className="space-y-6">
                  <div className="group">
                    <label className="block text-[10px] uppercase font-black text-slate-400 mb-2 px-1 group-focus-within:text-indigo-600 transition-colors">Nombre del Stand</label>
                    <input 
                      type="text" 
                      value={selectedStation.name}
                      onChange={(e) => updateStation(selectedStation.id, { name: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl border-2 border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-900 font-bold outline-none border-2 border-transparent focus:border-indigo-500 transition-all shadow-sm"
                      placeholder="Eje: Editorial Planeta"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-black text-slate-400 mb-2 px-1">Detalle del Stand</label>
                    <textarea 
                      value={selectedStation.description}
                      onChange={(e) => updateStation(selectedStation.id, { description: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl border-2 border-slate-50 dark:border-slate-800 bg-white dark:bg-slate-900 font-medium outline-none border-2 border-transparent focus:border-indigo-500 transition-all h-32 shadow-sm"
                      placeholder="¿Qué encontrarán los asistentes en este stand?"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase font-black text-slate-400 mb-2 px-1">Forma</label>
                      <select 
                        value={selectedStation.shape_type || 'rect'}
                        onChange={(e) => updateStation(selectedStation.id, { shape_type: e.target.value as any })}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 font-bold text-sm outline-none"
                      >
                        <option value="rect">Rectángulo</option>
                        <option value="circle">Círculo</option>
                        <option value="poly">Polígono</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase font-black text-slate-400 mb-2 px-1">Enfoque (Categoría)</label>
                      <input 
                        type="text" 
                        value={selectedStation.focus}
                        onChange={(e) => updateStation(selectedStation.id, { focus: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 font-bold text-sm outline-none"
                        placeholder="Eje: Editorial"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-black text-slate-400 mb-3 px-1 flex items-center gap-2">
                      <Palette className="w-3 h-3" /> Color del Stand
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {PRESET_COLORS.map(color => (
                          <button
                            key={color.class}
                            onClick={() => updateStation(selectedId!, { color: color.class })}
                            className={cn(
                              "w-8 h-8 rounded-full border-2 transition-all",
                              selectedStation.color === color.class ? "border-slate-900 dark:border-white scale-110 shadow-lg" : "border-transparent opacity-60 hover:opacity-100"
                            )}
                            style={{ backgroundColor: color.hex }}
                            title={color.name}
                          />
                        ))}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl border border-indigo-100/50">
                        <p className="text-[10px] font-black uppercase text-indigo-400 mb-1">Rotación</p>
                        <p className="font-black text-lg text-indigo-900 dark:text-indigo-300">{Math.round(selectedStation.rotation || 0)}°</p>
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100">
                        <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Puntos</p>
                        <p className="font-black text-lg text-slate-700 dark:text-slate-300 capitalize">
                          {selectedStation.shape_type === 'poly' ? (selectedStation.points?.length || 0) / 2 : 'N/A'}
                        </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-900/10 rounded-2xl border border-amber-100/50">
                    <RotateCw className="w-5 h-5 text-amber-500" />
                    <p className="text-[10px] font-bold text-amber-900 dark:text-amber-400 leading-tight">Usa los manejadores blancos para rotar y escalar con precisión</p>
                  </div>

                  <button 
                    onClick={() => {
                      onSaveStations(localStations);
                    }}
                    className="w-full py-4 bg-slate-900 dark:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 dark:shadow-none mt-6"
                  >
                    <SaveIcon className="w-4 h-4" /> Guardar Cambios del Stand
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <TriviaEditor 
                    config={selectedStation.trivia_config || null}
                    onChange={(config) => updateStation(selectedStation.id, { trivia_config: config })}
                  />
                  
                  {selectedStation.trivia_config?.questions && selectedStation.trivia_config.questions.length > 0 && (
                    <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-6">
                      <div className="space-y-3">
                        <button
                          onClick={() => setPreviewTrivia(true)}
                          className="w-full py-4 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-100 transition-all"
                        >
                          <Eye className="w-4 h-4" /> Vista Previa de Trivia
                        </button>
                        <p className="text-[10px] text-slate-400 font-bold text-center italic leading-relaxed">
                          Las preguntas se guardan en el borrador local. Recuerda pulsar "PUBLICAR MAPA" para salvar permanentemente.
                        </p>
                      </div>

                      {/* Ranking Section */}
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl space-y-4">
                        <div className="flex items-center justify-between">
                           <h4 className="text-xs font-black uppercase tracking-widest flex items-center gap-2">
                             <Trophy className="w-4 h-4 text-yellow-500" /> Ranking de Trivia
                           </h4>
                           <button onClick={() => fetchRanking(selectedStation.id)} className="text-[10px] font-bold text-indigo-600 hover:underline">Actualizar</button>
                        </div>
                        
                        {loadingRanking ? (
                           <div className="flex justify-center p-4"><Loader2 className="w-4 h-4 animate-spin text-slate-400" /></div>
                        ) : ranking.length === 0 ? (
                           <p className="text-[10px] text-slate-400 font-bold text-center py-4 italic">Nadie ha respondido aún.</p>
                        ) : (
                           <div className="space-y-2">
                             {ranking.map((res, idx) => (
                               <div key={res.id} className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                 <div className="flex items-center gap-2">
                                   <span className={cn(
                                     "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black",
                                     idx === 0 ? "bg-yellow-100 text-yellow-600" : idx === 1 ? "bg-slate-100 text-slate-600" : "bg-orange-100 text-orange-600"
                                   )}>{idx + 1}</span>
                                   <div className="text-left">
                                     <p className="text-[10px] font-bold truncate max-w-[100px]">{res.user_name}</p>
                                     <p className="text-[8px] text-slate-400 font-mono">{res.time_taken?.toFixed(1)}s</p>
                                   </div>
                                 </div>
                                 <div className="text-xs font-black text-indigo-600">
                                   {res.score}/{res.total_questions}
                                 </div>
                               </div>
                             ))}
                           </div>
                        )}
                      </div>
                      
                      <button 
                        onClick={() => {
                          onSaveStations(localStations);
                        }}
                        className="w-full py-4 bg-slate-900 dark:bg-slate-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 dark:shadow-none"
                      >
                        <SaveIcon className="w-4 h-4" /> Guardar Todo el Mapa
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
               <h4 className="font-black text-xs uppercase tracking-widest text-slate-400 mb-6">Lista de Stands ({localStations.length})</h4>
               <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {localStations.map(station => (
                    <div 
                      key={station.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(station.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          setSelectedId(station.id);
                        }
                      }}
                      className={cn(
                        "w-full p-4 rounded-2xl border flex items-center justify-between group transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                        selectedId === station.id 
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100" 
                          : "bg-white dark:bg-slate-950 border-slate-50 dark:border-slate-800 hover:border-indigo-200"
                      )}
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", selectedId === station.id ? "bg-white/20" : "bg-indigo-50 text-indigo-600")}>
                           {station.shape_type === 'poly' ? <PenTool className="w-5 h-5" /> : (station.shape_type === 'circle' ? <CircleIcon className="w-5 h-5" /> : <Square className="w-5 h-5" />)}
                        </div>
                        <div className="text-left overflow-hidden">
                           <p className="font-black text-sm truncate">{station.name}</p>
                           <p className={cn("text-[10px] font-bold uppercase", selectedId === station.id ? "text-white/60" : "text-slate-400")}>{Math.round(station.w)}x{Math.round(station.h)}</p>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); deleteStation(station.id); }}
                        className={cn(
                          "p-2 rounded-lg transition-all active:scale-90",
                          selectedId === station.id ? "text-white/80 hover:text-white" : "text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100"
                        )}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {localStations.length === 0 && (
                    <div className="text-center py-12 px-4">
                       <MapIcon className="w-12 h-12 text-slate-100 mx-auto mb-4" />
                       <p className="text-slate-400 text-sm font-medium">Aún no has dibujado ningún stand. Selecciona una herramienta y dibuja sobre el mapa.</p>
                    </div>
                  )}
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ToolButton = ({ active, onClick, icon, label, disabled }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string, disabled?: boolean }) => (
  <button 
    onClick={onClick}
    disabled={disabled}
    className={cn(
      "flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all",
      active 
        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100" 
        : "text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800",
      disabled && "opacity-50 cursor-not-allowed"
    )}
  >
    {icon}
    <span className="hidden md:inline">{label}</span>
  </button>
);

const StationShape = ({ station, dimensions, isSelected, onSelect, onDragEnd, onTransformEnd, onPointDragStart, onPointDrag }: any) => {
  const shapeRef = useRef<any>(null);
  const trRef = useRef<any>(null);

  useEffect(() => {
    if (isSelected && trRef.current && station.shape_type !== 'poly') {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected, station.shape_type]);

  const commonProps = {
    x: (station.x / 100) * dimensions.width,
    y: (station.y / 100) * dimensions.height,
    width: (station.w / 100) * dimensions.width,
    height: (station.h / 100) * dimensions.height,
    rotation: station.rotation || 0,
    draggable: true,
    ref: shapeRef,
    onClick: onSelect,
    onTap: onSelect, // For mobile
    onDblClick: onSelect,
    onDragEnd: onDragEnd,
    onTransformEnd: onTransformEnd,
  };

  const colorHex = PRESET_COLORS.find(c => c.class === (station.color || 'bg-indigo-600'))?.hex || '#4f46e5';

  const colorStyle = isSelected 
    ? { fill: colorHex + '66', stroke: colorHex, strokeWidth: 3 } 
    : { fill: colorHex + '26', stroke: colorHex + '80', strokeWidth: 2 };

  const polyPoints = station.shape_type === 'poly' && station.points 
    ? station.points.map((p: number, i: number) => i % 2 === 0 ? (p / 100) * commonProps.width : (p / 100) * commonProps.height)
    : [];

  return (
    <React.Fragment>
      <Group {...commonProps}>
        {station.shape_type === 'poly' && station.points ? (
          <Line
            points={polyPoints}
            closed={true}
            {...colorStyle}
          />
        ) : station.shape_type === 'circle' ? (
          <Ellipse
            x={commonProps.width / 2}
            y={commonProps.height / 2}
            radiusX={commonProps.width / 2}
            radiusY={commonProps.height / 2}
            {...colorStyle}
          />
        ) : (
          <Rect
            width={commonProps.width}
            height={commonProps.height}
            cornerRadius={4}
            {...colorStyle}
          />
        )}
        <Text
          text={station.name}
          fontSize={Math.max(10, Math.min(14, commonProps.width / 6))}
          fontStyle="black"
          fill={isSelected ? colorHex : colorHex}
          width={commonProps.width}
          align="center"
          padding={5}
          y={commonProps.height / 2 - 8}
          shadowColor="rgba(0,0,0,0.1)"
          shadowBlur={2}
        />
        
        {/* Render individual point handles for polygons when selected */}
        {isSelected && station.shape_type === 'poly' && station.points && (
          <Group>
            {Array.from({ length: station.points.length / 2 }).map((_, i) => (
              <Circle
                key={i}
                x={polyPoints[i * 2]}
                y={polyPoints[i * 2 + 1]}
                radius={6}
                fill="white"
                stroke={colorHex}
                strokeWidth={2}
                draggable
                onDragStart={(e) => {
                  e.cancelBubble = true;
                  onPointDragStart?.();
                }}
                onDragMove={(e) => {
                  e.cancelBubble = true;
                  const node = e.target;
                  onPointDrag(i, node.x(), node.y(), commonProps.width, commonProps.height);
                }}
                onDragEnd={(e) => {
                  e.cancelBubble = true;
                }}
                shadowBlur={3}
              />
            ))}
          </Group>
        )}
      </Group>
      {isSelected && station.shape_type !== 'poly' && (
        <Transformer
          ref={trRef}
          rotateEnabled={true}
          enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right', 'top-center', 'bottom-center']}
          boundBoxFunc={(oldBox, newBox) => {
            if (newBox.width < 10 || newBox.height < 10) return oldBox;
            return newBox;
          }}
          anchorSize={10}
          anchorCornerRadius={5}
          anchorStroke={colorHex}
          anchorFill="white"
          borderStroke={colorHex}
        />
      )}
    </React.Fragment>
  );
};
