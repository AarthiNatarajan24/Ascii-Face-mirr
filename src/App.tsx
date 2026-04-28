import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Camera, RefreshCw, Smartphone, Settings, Monitor, Maximize2, Minimize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const CHAR_SETS = {
  standard: '@#W$?!*;:,. ',
  blocks: '█▓▒░ ',
  detailed: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ',
  ultra: '█▓▒░$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. ',
  minimal: '#+- ',
};

const THEMES = {
  green: '#00ff41',
  pink: '#ff00ff',
  blue: '#0088ff',
  purple: '#bf00ff',
  yellow: '#ffff00',
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ascii, setAscii] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [charSet, setCharSet] = useState<keyof typeof CHAR_SETS>('ultra');
  const [resolution, setResolution] = useState(120);
  const [contrast, setContrast] = useState(1.2);
  const [themeColor, setThemeColor] = useState<keyof typeof THEMES>('green');
  const [isInverted, setIsInverted] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveAsText = useCallback(() => {
    if (!ascii) return;
    const blob = new Blob([ascii], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    link.href = url;
    link.download = `ascii-mirror-${timestamp}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [ascii]);

  const startStream = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 }, 
          height: { ideal: 720 },
          facingMode: 'user'
        },
        audio: false
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsStreaming(true);
        setError(null);
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Could not access camera. Please ensure permissions are granted.');
    }
  }, []);

  useEffect(() => {
    startStream();
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [startStream]);

  // Pre-calculate chars for performance
  const chars = useMemo(() => CHAR_SETS[charSet], [charSet]);

  useEffect(() => {
    let animationId: number;
    const processFrame = () => {
      if (videoRef.current && canvasRef.current && isStreaming) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });

        if (!ctx) return;

        // Guard against division by zero or uninitialized video metadata
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          animationId = requestAnimationFrame(processFrame);
          return;
        }

        const width = resolution;
        const height = Math.floor(width * (video.videoHeight / video.videoWidth) * 0.5); 
        
        if (isNaN(height) || height <= 0) {
          animationId = requestAnimationFrame(processFrame);
          return;
        }

        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        // Draw and process
        ctx.drawImage(video, 0, 0, width, height);
        
        let pixels: Uint8ClampedArray;
        try {
          const imageData = ctx.getImageData(0, 0, width, height);
          pixels = imageData.data;
        } catch (e) {
          console.error("getImageData failed", e);
          animationId = requestAnimationFrame(processFrame);
          return;
        }

        const len = pixels.length;
        const asciiBuffer = new Array(width * height + height);
        let bufferIdx = 0;
        const charLen = chars.length - 1;

        for (let i = 0; i < len; i += 4) {
          // Weighted grayscale for better facial detail (Luminosity method)
          let brightness = (pixels[i] * 0.299 + pixels[i+1] * 0.587 + pixels[i+2] * 0.114);
          
          // Apply contrast curve
          if (contrast !== 1) {
            brightness = ((brightness / 255 - 0.5) * contrast + 0.5) * 255;
            if (brightness < 0) brightness = 0;
            if (brightness > 255) brightness = 255;
          }

          if (isInverted) brightness = 255 - brightness;

          const charIndex = (brightness / 255 * charLen) | 0;
          asciiBuffer[bufferIdx++] = chars[charIndex];

          if (((i >> 2) + 1) % width === 0) {
            asciiBuffer[bufferIdx++] = '\n';
          }
        }
        setAscii(asciiBuffer.join(''));
      }
      animationId = requestAnimationFrame(processFrame);
    };

    animationId = requestAnimationFrame(processFrame);
    return () => cancelAnimationFrame(animationId);
  }, [isStreaming, chars, resolution, isInverted, contrast]);

  return (
    <div 
      className="relative min-h-screen flex flex-col font-mono text-[var(--ink)] overflow-hidden"
      style={{ '--ink': THEMES[themeColor] } as CSSProperties}
    >
      {/* Background Grid */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-10"
        style={{
          backgroundImage: `linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)`,
          backgroundSize: '20px 20px'
        }}
      />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between p-4 border-b border-[var(--line)] bg-[var(--bg)]/80 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center border border-[var(--ink)] overflow-hidden">
            <Monitor size={18} />
          </div>
          <h1 className="text-lg font-bold tracking-tighter uppercase italic">
            ASCII_MIRROR.v2
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-colors border border-transparent hover:border-[var(--ink)]"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main ASCII Output */}
      <main className="relative flex-grow flex items-center justify-center p-4 overflow-hidden">
        <AnimatePresence mode="wait">
          {!error ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="ascii-container select-none leading-[0.6] text-center"
              style={{ fontSize: `${Math.max(4, 1200 / resolution)}px` }}
            >
              {ascii}
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-md p-8 border border-red-500 text-red-500 bg-red-500/5 text-center"
            >
              <Smartphone size={48} className="mx-auto mb-4" />
              <p className="text-xl font-bold mb-2 uppercase">System Error</p>
              <p className="mb-6">{error}</p>
              <button 
                onClick={startStream}
                className="flex items-center justify-center gap-2 w-full py-3 bg-red-500 text-black font-bold hover:bg-red-400 transition-colors"
              >
                <RefreshCw size={20} />
                RETRY PERMISSION
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Sidebar Controls */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/60 z-20 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="fixed right-0 top-0 h-full w-80 bg-[var(--bg)] border-l border-[var(--line)] z-30 p-6 flex flex-col gap-8 shadow-2xl overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm uppercase tracking-widest font-bold opacity-50 italic">Parameters</h2>
                <button onClick={() => setIsSidebarOpen(false)} className="hover:text-white transition-colors">
                  <Minimize2 size={20} />
                </button>
              </div>

              {/* Capture */}
              <div className="space-y-4">
                <label className="text-xs uppercase font-bold text-[var(--ink)]">Export</label>
                <button
                  onClick={saveAsText}
                  className="flex items-center justify-center gap-2 w-full py-4 border-2 border-[var(--ink)] bg-[var(--ink)]/10 text-[var(--ink)] font-bold hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-all uppercase italic text-xs shadow-[0_0_15px_rgba(var(--ink),0.2)]"
                >
                  <Maximize2 size={16} />
                  Capture .TXT Snapshot
                </button>
              </div>

              {/* resolution */}
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <label className="text-xs uppercase font-bold">Detail Density</label>
                  <span className="text-xs opacity-50">{resolution}px</span>
                </div>
                <input 
                  type="range" 
                  min="40" 
                  max="320" 
                  step="10"
                  value={resolution}
                  onChange={(e) => setResolution(parseInt(e.target.value))}
                  className="w-full accent-[var(--ink)]"
                />
                <p className="text-[10px] opacity-40 leading-tight">
                  Higher resolution creates more facial detail but uses more CPU.
                </p>
              </div>

              {/* contrast */}
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <label className="text-xs uppercase font-bold">Contrast</label>
                  <span className="text-xs opacity-50">{contrast.toFixed(1)}x</span>
                </div>
                <input 
                  type="range" 
                  min="0.5" 
                  max="3.0" 
                  step="0.1"
                  value={contrast}
                  onChange={(e) => setContrast(parseFloat(e.target.value))}
                  className="w-full accent-[var(--ink)]"
                />
              </div>

              {/* Themes */}
              <div className="space-y-4">
                <label className="text-xs uppercase font-bold">Color Matrix</label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(THEMES) as Array<keyof typeof THEMES>).map((t) => (
                    <button
                      key={t}
                      onClick={() => setThemeColor(t)}
                      className={`w-10 h-10 border-2 transition-all rounded-sm flex items-center justify-center ${
                        themeColor === t 
                          ? 'border-white scale-110 shadow-[0_0_15px_rgba(255,255,255,0.3)]' 
                          : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: THEMES[t] }}
                      title={t}
                    >
                      {themeColor === t && <div className="w-2 h-2 rounded-full bg-black/40" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Character Sets */}
              <div className="space-y-4">
                <label className="text-xs uppercase font-bold">Encoding Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CHAR_SETS) as Array<keyof typeof CHAR_SETS>).map((set) => (
                    <button
                      key={set}
                      onClick={() => setCharSet(set)}
                      className={`py-2 px-3 text-[10px] uppercase font-bold border transition-all ${
                        charSet === set 
                          ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]' 
                          : 'border-[var(--line)] hover:border-[var(--ink)] text-white/60'
                      }`}
                    >
                      {set}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-4">
                <label className="text-xs uppercase font-bold">Post-Processing</label>
                <button
                  onClick={() => setIsInverted(!isInverted)}
                  className={`flex items-center justify-between w-full p-4 border transition-all ${
                    isInverted 
                      ? 'bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]' 
                      : 'border-[var(--line)] hover:border-[var(--ink)] text-white/60'
                  }`}
                >
                  <span className="text-[10px] uppercase font-bold italic">Invert Values</span>
                  <div className={`w-8 h-4 border border-current rounded-full relative transition-all`}>
                    <div className={`absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-current transition-all ${isInverted ? 'right-1' : 'left-1'}`} />
                  </div>
                </button>
              </div>

              <div className="mt-auto pt-8 border-t border-[var(--line)] space-y-4">
                <div className="flex items-center gap-2 text-[10px] opacity-40">
                  <div className="w-2 h-2 rounded-full bg-[var(--ink)] animate-pulse" />
                  <span>SYSTEM_STABLE: OK</span>
                </div>
                <div className="text-[9px] opacity-20 uppercase leading-none">
                  Buffer: {ascii.length} bytes
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Hidden processing elements */}
      <div className="hidden">
        <video ref={videoRef} muted playsInline autoPlay />
        <canvas ref={canvasRef} />
      </div>

      {/* Footer Branding */}
      <footer className="relative z-10 p-4 flex justify-between items-center text-[10px] border-t border-[var(--line)] bg-[var(--bg)]/80">
        <div className="flex gap-4 opacity-50 uppercase tracking-widest">
          <span>{resolution}x{Math.floor(resolution * 0.75)} RES</span>
          <span>Buffer Sync Enabled</span>
        </div>
        <div className="italic font-bold tracking-widest opacity-30 select-none">
          NEURAL_SURFACE_GRID_RENDERER
        </div>
      </footer>
    </div>
  );
}
