import React, { useState, useEffect, useRef } from 'react';
import { leerBorrador, guardarBorrador, borrarBorrador, aDataUrl, aBlobUrl, normalizar } from './datos';
import { 
  Heart, Edit3, Play, Pause, X, Plus, Download
} from 'lucide-react';

interface PhotoItem {
  title: string;
  date: string;
  image: string;
  emoji: string;
  color: string;
}

interface TimelineItem {
  date: string;
  title: string;
  desc: string;
}

interface AppData {
  startDate: string;
  names: string;
  heroTitle: string;
  heroSubtitle: string;
  songTitle: string;
  letterTitle: string;
  letterDate: string;
  letterBody: string;
  letterSign: string;
  quizQuestion: string;
  quizAnswer: string;
  quizOptions: string[]; // si está vacío, se escribe la respuesta
  quizHint: string;
  surpriseTitle: string;
  surpriseMessage: string;
  photos: PhotoItem[];
  timeline: TimelineItem[];
  audio: string; // data URL de la canción
  voice: string; // data URL de la nota de voz
}

const VACIO: AppData = {
  startDate: '', names: '', heroTitle: 'Nuestra Historia', heroSubtitle: '', songTitle: '',
  letterTitle: '', letterDate: '', letterBody: '', letterSign: '',
  quizQuestion: '', quizAnswer: '', quizOptions: [], quizHint: '', surpriseTitle: '', surpriseMessage: '',
  photos: [], timeline: [], audio: '', voice: ''
};

// El editor solo aparece si la dirección termina en ?editar=1
const MODO_EDITOR = new URLSearchParams(window.location.search).get('editar') === '1';

export default function App() {
  const [appData, setAppData] = useState<AppData>(VACIO);
  const dataRef = useRef<AppData>(VACIO);
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando');

  const aplicar = (d: AppData) => { dataRef.current = d; setAppData(d); };

  // Todos ven public/regalo.json; en modo editor se retoma el borrador de este navegador
  const cargarPublicado = async (): Promise<AppData> => {
    const res = await fetch('/regalo.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se pudo cargar el regalo');
    return { ...VACIO, ...(await res.json()) };
  };
  useEffect(() => {
    (async () => {
      try {
        const borrador = MODO_EDITOR ? await leerBorrador<AppData>().catch(() => null) : null;
        aplicar(borrador ? { ...VACIO, ...borrador } : await cargarPublicado());
        setCarga('lista');
      } catch { setCarga('error'); }
    })();
  }, []);

  const [isOpened, setIsOpened] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [voiceUrl, setVoiceUrl] = useState<string>('');
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrentTime, setAudioCurrentTime] = useState('0:00');
  const [audioStatus, setAudioStatus] = useState('');

  // Live counter
  const [timePassed, setTimePassed] = useState({ days: 0, hours: '00', minutes: '00', seconds: '00' });

  // Lightbox
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);

  // Quiz
  const [quizInput, setQuizInput] = useState('');
  const [quizUnlocked, setQuizUnlocked] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState('');

  // Editor drawer
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'music' | 'photos' | 'timeline' | 'letter'>('general');
  const [saveToast, setSaveToast] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const saveData = (newData: AppData) => {
    aplicar(newData);
    guardarBorrador(newData)
      .then(() => setSaveToast('✓ Guardado'))
      .catch(() => setSaveToast('No se pudo guardar en este navegador'));
  };

  useEffect(() => { setAudioUrl(aBlobUrl(appData.audio)); setIsPlaying(false); }, [appData.audio]);
  useEffect(() => { setVoiceUrl(aBlobUrl(appData.voice)); }, [appData.voice]);

  // Con el sobre cerrado no se puede bajar al contenido
  useEffect(() => {
    document.body.style.overflow = isOpened ? '' : 'hidden';
    if (!isOpened) window.scrollTo(0, 0);
  }, [isOpened]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setActivePhotoIndex(null); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  // Timer effect
  useEffect(() => {
    const update = () => {
      const start = new Date(`${appData.startDate}T00:00:00`);
      const now = new Date();
      const diff = Math.max(0, now.getTime() - start.getTime()) || 0;

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, '0');
      const minutes = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
      const seconds = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');

      setTimePassed({ days, hours, minutes, seconds });
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [appData.startDate]);

  // Audio timeupdate
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleTimeUpdate = () => {
      if (!audio.duration) return;
      const pct = (audio.currentTime / audio.duration) * 100;
      setAudioProgress(pct);
      const mins = Math.floor(audio.currentTime / 60);
      const secs = String(Math.floor(audio.currentTime % 60)).padStart(2, '0');
      setAudioCurrentTime(`${mins}:${secs}`);
    };
    audio.addEventListener('timeupdate', handleTimeUpdate);
    return () => audio.removeEventListener('timeupdate', handleTimeUpdate);
  }, [audioUrl]);

  const openGift = () => {
    setIsOpened(true);
    if (audioUrl && audioRef.current) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const toggleMusic = () => {
    if (!audioUrl || !audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const subirAudio = (campo: 'audio' | 'voice') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setAudioStatus('El audio pasa de 10 MB. Usa uno más liviano.'); return; }
    const datos = await aDataUrl(file);
    const extra = campo === 'audio' ? { songTitle: file.name.replace(/\.[^/.]+$/, '') } : {};
    saveData({ ...dataRef.current, ...extra, [campo]: datos });
    setAudioStatus(`✓ Cargado: ${file.name}`);
  };

  const formatSpanishDate = (isoDate: string) => {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return `Desde el ${parseInt(parts[2], 10)} de ${months[parseInt(parts[1], 10) - 1]}, ${parts[0]}`;
  };

  const checkQuizAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    responder(quizInput);
  };

  const responder = (respuesta: string) => {
    const dada = ` ${normalizar(respuesta)} `;
    const validas = appData.quizAnswer.split(',').map(normalizar).filter(Boolean);
    if (dada.trim() && validas.some(v => dada.includes(` ${v} `))) {
      setQuizUnlocked(true);
      launchConfetti();
    } else {
      setQuizFeedback('Casi... ¡inténtalo de nuevo! Revisa la pista abajo.');
    }
  };

  const launchConfetti = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#6E2634', '#D96B6B', '#D4A373', '#F4DFDF', '#E8A87C'];
    const pieces = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 140,
      w: 6 + Math.random() * 6,
      h: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 4,
      vy: 3 + Math.random() * 4,
      rot: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 8
    }));
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frame++;
      if (frame < 160) {
        requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    draw();
  };

  const descargarRegalo = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(dataRef.current)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'regalo.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const tilts = ['-2deg', '1.8deg', '-1.2deg', '2deg', '-1.6deg', '1.2deg'];
  const dotColors = ['bg-burgundy', 'bg-gold', 'bg-rose-dusty', 'bg-charcoal'];

  if (carga !== 'lista') {
    return (
      <div className="min-h-screen bg-[#FFF9F5] text-[#6E2634] font-serif text-xl flex items-center justify-center p-6 text-center">
        {carga === 'cargando' ? 'Preparando tu regalo…' : 'No pudimos abrir el regalo. Revisa tu conexión y recarga la página.'}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF9F5] text-[#2D2424] selection:bg-[#F4DFDF] selection:text-[#2D2424] relative overflow-x-hidden font-sans">
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full pointer-events-none z-80" />
      <audio ref={audioRef} src={audioUrl || undefined} loop preload="metadata" />

      {/* Floating background particles */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        {['♥', '✦', '·', '♡', '♥', '✦'].map((sym, i) => (
          <span
            key={i}
            className="floating-particle text-[#D96B6B]/30 select-none"
            style={{
              left: `${(i + 1) * 15}%`,
              fontSize: `${12 + (i * 3)}px`,
              animationDuration: `${16 + (i * 3)}s`,
              animationDelay: `-${i * 3}s`
            }}
          >
            {sym}
          </span>
        ))}
      </div>

      {/* Floating top controls */}
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
        {isOpened && (
          <button
            onClick={() => setIsOpened(false)}
            className="px-3 py-2 rounded-full bg-white/85 backdrop-blur-md border border-[#E6D5C8] text-[#2D2424]/80 text-xs font-medium shadow-sm hover:bg-white transition cursor-pointer flex items-center gap-1.5"
            title="Volver a ver el sobre"
          >
            <span>💌</span>
            <span>Ver sobre</span>
          </button>
        )}
        {MODO_EDITOR && <button
          onClick={() => setIsEditorOpen(true)}
          className="px-3.5 py-2 rounded-full bg-[#6E2634]/95 backdrop-blur-md text-[#FFF9F5] text-xs font-medium shadow-lg hover:bg-[#6E2634] transition flex items-center gap-1.5 cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Editar / Personalizar</span>
        </button>}
      </div>

      {/* 1. Intro Screen / Sealed Envelope */}
      <div
        id="intro-screen"
        className={`fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#FFF9F5] px-6 text-center transition-all duration-800 ${
          isOpened ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        <div className="max-w-sm w-full">
          <p className="text-xs uppercase tracking-[0.25em] text-[#D4A373] font-semibold mb-4">Un detalle especial</p>
          
          <div className="relative mx-auto w-64 h-44 mb-8 flex items-center justify-center">
            <div className="absolute inset-0 bg-[#F7ECE3] rounded-2xl shadow-xl border border-[#EAD7C7] overflow-hidden">
              <svg className="w-full h-full" viewBox="0 0 256 176" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 0L128 96L256 0" stroke="#DFC4AE" strokeWidth="2" fill="#F2E2D5" />
                <path d="M0 176L102 90M256 176L154 90" stroke="#E5CEBC" strokeWidth="1.5" />
              </svg>
            </div>
            <button
              onClick={openGift}
              className="relative z-10 w-16 h-16 rounded-full bg-[#6E2634] text-white shadow-lg flex items-center justify-center seal-pulse hover:bg-[#B84E4E] transition-colors cursor-pointer"
              aria-label="Abrir sobre"
            >
              <Heart className="w-7 h-7 fill-current" />
            </button>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl text-[#2D2424] mb-3 leading-tight">
            Para <span className="italic text-[#6E2634]">{appData.names || 'alguien muy especial'}</span>
          </h1>
          <p className="text-sm text-[#2D2424]/65 mb-8 leading-relaxed">
            Preparé este pequeño rincón digital para guardar algunos de nuestros recuerdos favoritos.
          </p>

          <button
            onClick={openGift}
            className="w-full py-4 px-8 rounded-full bg-[#6E2634] text-white font-medium shadow-lg shadow-[#6E2634]/25 hover:bg-[#B84E4E] active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>Abrir mi regalo</span>
            <span className="text-lg">💌</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main
        inert={!isOpened}
        className={`relative z-10 max-w-2xl mx-auto px-5 pb-32 transition-opacity duration-700 ${
          isOpened ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Header & Counter */}
        <header className="pt-16 pb-12 text-center">
          <span className="inline-block px-4 py-1.5 rounded-full bg-[#F4DFDF]/80 text-[#6E2634] text-xs font-semibold tracking-widest uppercase mb-5">
            {formatSpanishDate(appData.startDate)}
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#2D2424] font-bold tracking-tight mb-3">
            {appData.heroTitle.split(' ').slice(0, -1).join(' ')}{' '}
            <span className="italic font-normal text-[#6E2634]">{appData.heroTitle.split(' ').slice(-1)}</span>
          </h1>
          <p className="font-serif italic text-xl text-[#D4A373] mb-4">{appData.names}</p>
          <p className="text-sm sm:text-base text-[#2D2424]/70 max-w-md mx-auto leading-relaxed mb-10">
            {appData.heroSubtitle}
          </p>

          {/* Live Counter */}
          <div className="bg-white/85 backdrop-blur-sm border border-[#EBDCD0] rounded-3xl p-6 shadow-sm">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4A373] font-semibold mb-4">Tiempo compartiendo risas</p>
            <div className="grid grid-cols-4 gap-2 sm:gap-4">
              <div className="bg-[#FFF9F5] rounded-2xl py-3 px-2 border border-[#F0E4DA]">
                <span className="block font-serif text-2xl sm:text-3xl font-bold text-[#6E2634]">{timePassed.days}</span>
                <span className="text-[11px] text-[#2D2424]/60 uppercase tracking-wider">Días</span>
              </div>
              <div className="bg-[#FFF9F5] rounded-2xl py-3 px-2 border border-[#F0E4DA]">
                <span className="block font-serif text-2xl sm:text-3xl font-bold text-[#2D2424]">{timePassed.hours}</span>
                <span className="text-[11px] text-[#2D2424]/60 uppercase tracking-wider">Horas</span>
              </div>
              <div className="bg-[#FFF9F5] rounded-2xl py-3 px-2 border border-[#F0E4DA]">
                <span className="block font-serif text-2xl sm:text-3xl font-bold text-[#2D2424]">{timePassed.minutes}</span>
                <span className="text-[11px] text-[#2D2424]/60 uppercase tracking-wider">Min</span>
              </div>
              <div className="bg-[#FFF9F5] rounded-2xl py-3 px-2 border border-[#F0E4DA]">
                <span className="block font-serif text-2xl sm:text-3xl font-bold text-[#D4A373]">{timePassed.seconds}</span>
                <span className="text-[11px] text-[#2D2424]/60 uppercase tracking-wider">Seg</span>
              </div>
            </div>
          </div>
        </header>

        <div className="flex items-center justify-center gap-3 my-4 text-[#D4A373]/60">
          <span className="h-px w-12 bg-[#D4A373]/30"></span>
          <span>✦</span>
          <span className="h-px w-12 bg-[#D4A373]/30"></span>
        </div>

        {/* Love Letter */}
        <section className="my-12">
          <div className="paper-texture border border-[#E8D8CA] rounded-3xl p-7 sm:p-10 shadow-md relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#F4DFDF] via-[#6E2634]/70 to-[#D4A373]/70"></div>
            <div className="flex items-center justify-between mb-6 gap-2">
              <h2 className="font-serif text-2xl sm:text-3xl text-[#2D2424]">{appData.letterTitle}</h2>
              <span className="text-xs text-[#2D2424]/50 italic shrink-0">{appData.letterDate}</span>
            </div>
            <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#2D2424]/85 whitespace-pre-line">
              {appData.letterBody}
            </div>
            <p className="font-serif italic text-lg text-[#6E2634] pt-5">
              Con todo mi cariño,<br />
              <span className="text-[#2D2424] not-italic text-base font-medium">{appData.letterSign}</span>
            </p>
            {voiceUrl && (
              <div className="mt-6 pt-5 border-t border-[#EDE0D4]">
                <p className="text-sm font-semibold text-[#6E2634] mb-3">Escucha mi nota de voz</p>
                <audio src={voiceUrl} controls className="w-full" onPlay={() => { audioRef.current?.pause(); setIsPlaying(false); }} />
              </div>
            )}
          </div>
        </section>

        {/* Polaroid Photos Gallery */}
        <section className="my-16">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4A373] font-semibold mb-2">Nuestros momentos</p>
            <h2 className="font-serif text-3xl text-[#2D2424]">Galería de Recuerdos</h2>
            <p className="text-xs text-[#2D2424]/55 mt-2">Toca cualquier foto para verla más de cerca</p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6">
            {appData.photos.map((p, i) => (
              <button
                key={i}
                onClick={() => setActivePhotoIndex(i)}
                style={{ transform: `rotate(${tilts[i % tilts.length]})` }}
                className="polaroid-card bg-white p-2.5 pb-5 sm:p-3 sm:pb-6 rounded-xl shadow-md border border-[#F0E4DA] text-left cursor-pointer"
              >
                <div className={`aspect-square rounded-lg bg-gradient-to-br ${p.color || 'from-[#F9DCD6] to-[#E5989B]'} flex items-center justify-center overflow-hidden`}>
                  {p.image ? (
                    <img src={p.image} alt={p.title} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-5xl drop-shadow-sm">{p.emoji || '❤️'}</span>
                  )}
                </div>
                <p className="font-serif text-sm text-[#2D2424] mt-3 leading-snug truncate">{p.title}</p>
                <p className="text-[10px] text-[#2D2424]/50 mt-0.5">{p.date}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Timeline */}
        <section className="my-16">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.2em] text-[#D4A373] font-semibold mb-2">Paso a paso</p>
            <h2 className="font-serif text-3xl text-[#2D2424]">Nuestra Línea del Tiempo</h2>
          </div>
          <div className="relative pl-7 sm:pl-9 border-l-2 border-[#E9D6C8] space-y-8 ml-3">
            {appData.timeline.map((item, i) => (
              <div key={i} className="relative">
                <span className={`absolute -left-[37px] sm:-left-[45px] top-1 w-4 h-4 rounded-full ${dotColors[i % dotColors.length]} ring-4 ring-[#FFF9F5]`}></span>
                <div className="bg-white/90 border border-[#EDE0D4] rounded-2xl p-5 shadow-sm">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E2634]">{item.date}</span>
                  <h3 className="font-serif text-lg text-[#2D2424] mt-1">{item.title}</h3>
                  <p className="text-sm text-[#2D2424]/70 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Final Surprise Quiz */}
        <section className="my-16">
          <div className="bg-gradient-to-b from-[#FFF3EC] to-[#F9E6E2] border border-[#EBCBC3] rounded-3xl p-7 sm:p-9 text-center shadow-md">
            {!quizUnlocked ? (
              <div>
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white shadow-sm flex items-center justify-center text-3xl">🎁</div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#6E2634] font-semibold mb-2">Sorpresa Final</p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#2D2424] mb-3">Desbloquea tu regalo</h2>
                <p className="text-sm text-[#2D2424]/75 mb-6 max-w-sm mx-auto">
                  Responde bien la pregunta para revelar el mensaje escondido:
                </p>
                <div className="bg-white/85 rounded-2xl p-5 border border-[#F0DDD7]">
                  <p className="font-serif text-lg text-[#2D2424] mb-4">{appData.quizQuestion}</p>
                  {appData.quizOptions.length > 0 ? (
                    <div className="space-y-3">
                      {appData.quizOptions.map(op => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => responder(op)}
                          className="w-full min-h-12 py-3 px-4 rounded-xl bg-[#FFF9F5] border border-[#E6D5C8] text-base font-medium text-[#2D2424] hover:border-[#6E2634] hover:bg-[#F4DFDF]/50 active:scale-[0.98] transition cursor-pointer"
                        >
                          {op}
                        </button>
                      ))}
                    </div>
                  ) : (
                  <form onSubmit={checkQuizAnswer} className="space-y-3">
                    <input
                      type="text"
                      value={quizInput}
                      onChange={e => setQuizInput(e.target.value)}
                      placeholder="Escribe tu respuesta aquí..."
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF9F5] border border-[#E6D5C8] text-sm text-center focus:outline-none focus:border-[#6E2634] transition"
                    />
                    <button
                      type="submit"
                      className="w-full py-3 px-6 rounded-xl bg-[#6E2634] text-white text-sm font-medium hover:bg-[#B84E4E] transition cursor-pointer"
                    >
                      Desbloquear sorpresa ✨
                    </button>
                  </form>
                  )}
                  {quizFeedback && <p className="text-xs text-[#B84E4E] font-medium mt-3">{quizFeedback}</p>}
                </div>
                <p className="text-[11px] text-[#2D2424]/50 italic mt-3">{appData.quizHint}</p>
              </div>
            ) : (
              <div className="py-2">
                <div className="text-5xl mb-4">🎉</div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#D4A373] font-semibold mb-2">¡Lo desbloqueaste!</p>
                <h3 className="font-serif text-2xl sm:text-3xl text-[#2D2424] mb-4">{appData.surpriseTitle}</h3>
                <p className="text-sm sm:text-base text-[#2D2424]/80 leading-relaxed max-w-md mx-auto mb-6 whitespace-pre-line">
                  {appData.surpriseMessage}
                </p>
                <button
                  onClick={launchConfetti}
                  className="px-5 py-2.5 rounded-full bg-white border border-[#EBD2C8] text-xs font-semibold text-[#6E2634] shadow-sm hover:bg-[#F4DFDF]/30 cursor-pointer"
                >
                  ¡Celebrar otra vez! 🎊
                </button>
              </div>
            )}
          </div>
        </section>

        <footer className="text-center pt-4 pb-8 text-xs text-[#2D2424]/45">
          Hecho con amor
        </footer>
      </main>

      {/* Floating Music Player Bar */}
      {audioUrl && <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-md bg-[#2D2424]/95 text-[#FFF9F5] backdrop-blur-md rounded-2xl p-3 shadow-2xl border border-white/10 transition-all duration-500 ${
          isOpened ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full bg-gradient-to-tr from-[#6E2634] via-[#D96B6B] to-[#D4A373] flex items-center justify-center shrink-0 ${isPlaying ? 'spin-playing' : ''}`}>
            <div className="w-3 h-3 rounded-full bg-[#2D2424] border border-[#FFF9F5]/40"></div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold truncate">{appData.songTitle || 'Nuestra Canción'}</p>
              <span className="text-[10px] text-[#FFF9F5]/60 font-mono shrink-0">{audioCurrentTime}</span>
            </div>
            <div className="w-full h-1 bg-white/15 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-[#D96B6B] rounded-full transition-all duration-200" style={{ width: `${audioProgress}%` }}></div>
            </div>
          </div>
          <button
            onClick={toggleMusic}
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-[#FFF9F5] shrink-0 transition cursor-pointer"
            aria-label="Reproducir o pausar"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      </div>}

      {/* Lightbox Modal */}
      {activePhotoIndex !== null && (
        <div onClick={() => setActivePhotoIndex(null)} className="fixed inset-0 z-50 bg-[#2D2424]/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="bg-white rounded-2xl p-4 pb-6 max-w-sm w-full shadow-2xl relative" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setActivePhotoIndex(null)}
              className="absolute top-6 right-6 z-10 w-11 h-11 rounded-full bg-[#2D2424] text-white flex items-center justify-center shadow-lg hover:bg-[#6E2634] transition cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
            <div className={`aspect-square rounded-xl overflow-hidden flex items-center justify-center mb-4 bg-gradient-to-br ${appData.photos[activePhotoIndex].color || 'from-[#F9DCD6] to-[#E5989B]'}`}>
              {appData.photos[activePhotoIndex].image ? (
                <img src={appData.photos[activePhotoIndex].image} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-7xl drop-shadow-sm">{appData.photos[activePhotoIndex].emoji || '❤️'}</span>
              )}
            </div>
            <p className="text-[11px] uppercase tracking-widest text-[#D4A373] font-semibold">{appData.photos[activePhotoIndex].date}</p>
            <h3 className="font-serif text-xl text-[#2D2424] mt-1">{appData.photos[activePhotoIndex].title}</h3>
          </div>
        </div>
      )}

      {/* Visual Editor Drawer */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-60 flex justify-end">
          <div className="fixed inset-0 bg-[#2D2424]/50 backdrop-blur-xs" onClick={() => setIsEditorOpen(false)}></div>
          <aside className="relative z-70 w-full max-w-md bg-white shadow-2xl flex flex-col h-full">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-[#EFE3D8] flex items-center justify-between bg-[#FFF9F5]">
              <div>
                <h2 className="font-serif text-xl text-[#2D2424] font-semibold">✏️ Personalizar Regalo</h2>
                <p className="text-[11px] text-[#2D2424]/60">Borrador en este navegador. Descárgalo para publicarlo</p>
              </div>
              <button
                onClick={() => setIsEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#E6D5C8] flex items-center justify-center text-[#2D2424] hover:bg-[#F4DFDF]/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Tabs */}
            <div className="flex border-b border-[#EFE3D8] bg-[#FFF9F5]/60 text-xs font-medium overflow-x-auto px-2 pt-2 gap-1">
              {(['general', 'music', 'photos', 'timeline', 'letter'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-2 rounded-t-lg whitespace-nowrap cursor-pointer transition ${
                    activeTab === tab
                      ? 'bg-white text-[#6E2634] border border-b-0 border-[#EFE3D8]'
                      : 'text-[#2D2424]/65 hover:text-[#2D2424]'
                  }`}
                >
                  {tab === 'general' && 'General'}
                  {tab === 'music' && 'Canción'}
                  {tab === 'photos' && 'Fotos'}
                  {tab === 'timeline' && 'Línea Tiempo'}
                  {tab === 'letter' && 'Carta & Sorpresa'}
                </button>
              ))}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto editor-scroll p-5 space-y-5">
              {activeTab === 'general' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Fecha especial (Contador)</label>
                    <input
                      type="date"
                      value={appData.startDate}
                      onChange={e => saveData({ ...appData, startDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Nombres (ej. Sofía & Mateo)</label>
                    <input
                      type="text"
                      value={appData.names}
                      onChange={e => saveData({ ...appData, names: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Título principal</label>
                    <input
                      type="text"
                      value={appData.heroTitle}
                      onChange={e => saveData({ ...appData, heroTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Subtítulo / dedicatoria corta</label>
                    <textarea
                      rows={3}
                      value={appData.heroSubtitle}
                      onChange={e => saveData({ ...appData, heroSubtitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'music' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Título y artista de nuestra canción</label>
                    <input
                      type="text"
                      value={appData.songTitle}
                      onChange={e => saveData({ ...appData, songTitle: e.target.value })}
                      placeholder="Ej. Perfect - Ed Sheeran"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FFF9F5] border border-dashed border-[#D4A373]/70 text-center space-y-2">
                    <p className="text-xs font-semibold text-[#2D2424]">Subir archivo MP3 / Audio</p>
                    <p className="text-[11px] text-[#2D2424]/60">Elige una canción desde tu móvil o PC.</p>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={subirAudio('audio')}
                      className="block w-full text-xs text-[#2D2424]/70 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#6E2634] file:text-white hover:file:bg-[#B84E4E] cursor-pointer"
                    />
                    <p className="text-xs font-semibold text-[#2D2424] pt-3">Nota de voz (opcional)</p>
                    <input type="file" accept="audio/*" onChange={subirAudio('voice')} className="block w-full text-xs text-[#2D2424]/70 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#6E2634] file:text-white cursor-pointer" />
                    {audioStatus && <p className="text-[11px] text-[#6E2634] font-medium pt-1">{audioStatus}</p>}
                  </div>
                </div>
              )}

              {activeTab === 'photos' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#2D2424]/80">Tus fotos Polaroid</p>
                    <button
                      onClick={() => {
                        const newPhotos = [...appData.photos, { title: 'Nuevo recuerdo', date: '2026', image: '', emoji: '📸', color: 'from-[#F9DCD6] to-[#D4A373]' }];
                        saveData({ ...appData, photos: newPhotos });
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#6E2634] text-white text-xs font-medium hover:bg-[#B84E4E] cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar foto
                    </button>
                  </div>
                  <div className="space-y-4">
                    {appData.photos.map((p, i) => (
                      <div key={i} className="p-3.5 rounded-2xl bg-[#FFF9F5] border border-[#EAE0D5] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#6E2634]">Foto #{i + 1}</span>
                          {appData.photos.length > 1 && (
                            <button
                              onClick={() => {
                                const newPhotos = appData.photos.filter((_, idx) => idx !== i);
                                saveData({ ...appData, photos: newPhotos });
                              }}
                              className="text-[11px] text-[#B84E4E] hover:underline cursor-pointer"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-14 rounded-lg overflow-hidden bg-white border border-[#E5D5C8] flex items-center justify-center shrink-0">
                            {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover" /> : <span className="text-2xl">{p.emoji || '❤️'}</span>}
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={e => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = ev => {
                                const result = ev.target?.result;
                                if (typeof result !== 'string') return;
                                const img = new Image();
                                img.onload = () => {
                                  const canvas = document.createElement('canvas');
                                  const max = 1200;
                                  let w = img.width, h = img.height;
                                  if (w > h && w > max) { h = Math.round((h * max) / w); w = max; }
                                  else if (h > max) { w = Math.round((w * max) / h); h = max; }
                                  canvas.width = w; canvas.height = h;
                                  canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
                                  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                                  const updated = [...dataRef.current.photos];
                                  updated[i] = { ...updated[i], image: dataUrl };
                                  saveData({ ...dataRef.current, photos: updated });
                                };
                                img.onerror = () => setSaveToast('No pude leer esa foto. Usa JPG o PNG.');
                                img.src = result;
                              };
                              reader.readAsDataURL(file);
                            }}
                            className="text-[11px] w-full file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-[#6E2634]/90 file:text-white file:text-[10px] cursor-pointer"
                          />
                        </div>
                        <input
                          type="text"
                          value={p.title}
                          onChange={e => {
                            const updated = [...appData.photos];
                            updated[i] = { ...updated[i], title: e.target.value };
                            saveData({ ...appData, photos: updated });
                          }}
                          placeholder="Título"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5D5C8] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={p.date}
                          onChange={e => {
                            const updated = [...appData.photos];
                            updated[i] = { ...updated[i], date: e.target.value };
                            saveData({ ...appData, photos: updated });
                          }}
                          placeholder="Fecha"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5D5C8] bg-white text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'timeline' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#2D2424]/80">Hitos de la historia</p>
                    <button
                      onClick={() => {
                        const newTl = [...appData.timeline, { date: 'Nueva fecha', title: 'Momento especial', desc: 'Describe aquí este recuerdo...' }];
                        saveData({ ...appData, timeline: newTl });
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#6E2634] text-white text-xs font-medium hover:bg-[#B84E4E] cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Agregar evento
                    </button>
                  </div>
                  <div className="space-y-4">
                    {appData.timeline.map((item, i) => (
                      <div key={i} className="p-3.5 rounded-2xl bg-[#FFF9F5] border border-[#EAE0D5] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#6E2634]">Evento #{i + 1}</span>
                          {appData.timeline.length > 1 && (
                            <button
                              onClick={() => {
                                const newTl = appData.timeline.filter((_, idx) => idx !== i);
                                saveData({ ...appData, timeline: newTl });
                              }}
                              className="text-[11px] text-[#B84E4E] hover:underline cursor-pointer"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={item.date}
                          onChange={e => {
                            const updated = [...appData.timeline];
                            updated[i] = { ...updated[i], date: e.target.value };
                            saveData({ ...appData, timeline: updated });
                          }}
                          placeholder="Fecha"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5D5C8] bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={item.title}
                          onChange={e => {
                            const updated = [...appData.timeline];
                            updated[i] = { ...updated[i], title: e.target.value };
                            saveData({ ...appData, timeline: updated });
                          }}
                          placeholder="Título"
                          className="w-full px-3 py-2 rounded-lg border border-[#E5D5C8] bg-white text-xs"
                        />
                        <textarea
                          rows={2}
                          value={item.desc}
                          onChange={e => {
                            const updated = [...appData.timeline];
                            updated[i] = { ...updated[i], desc: e.target.value };
                            saveData({ ...appData, timeline: updated });
                          }}
                          placeholder="Descripción..."
                          className="w-full px-3 py-2 rounded-lg border border-[#E5D5C8] bg-white text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'letter' && (
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4A373]">Carta</h3>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Encabezado</label>
                    <input
                      type="text"
                      value={appData.letterTitle}
                      onChange={e => saveData({ ...appData, letterTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Fecha / lugar</label>
                    <input
                      type="text"
                      value={appData.letterDate}
                      onChange={e => saveData({ ...appData, letterDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Mensaje de la carta</label>
                    <textarea
                      rows={5}
                      value={appData.letterBody}
                      onChange={e => saveData({ ...appData, letterBody: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Firma</label>
                    <input
                      type="text"
                      value={appData.letterSign}
                      onChange={e => saveData({ ...appData, letterSign: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>

                  <hr className="border-[#EFE3D8] my-2" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4A373]">Sorpresa Final</h3>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Pregunta secreta</label>
                    <input
                      type="text"
                      value={appData.quizQuestion}
                      onChange={e => saveData({ ...appData, quizQuestion: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Respuestas correctas (separadas por coma)</label>
                    <input
                      type="text"
                      value={appData.quizAnswer}
                      onChange={e => saveData({ ...appData, quizAnswer: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Opciones, una por línea (vacío = escribir la respuesta)</label>
                    <textarea
                      rows={3}
                      value={appData.quizOptions.join('\n')}
                      onChange={e => saveData({ ...appData, quizOptions: e.target.value ? e.target.value.split('\n') : [] })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Pista opcional</label>
                    <input
                      type="text"
                      value={appData.quizHint}
                      onChange={e => saveData({ ...appData, quizHint: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Título sorpresa desbloqueada</label>
                    <input
                      type="text"
                      value={appData.surpriseTitle}
                      onChange={e => saveData({ ...appData, surpriseTitle: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D2424]/80 mb-1">Mensaje secreto</label>
                    <textarea
                      rows={3}
                      value={appData.surpriseMessage}
                      onChange={e => saveData({ ...appData, surpriseMessage: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5D5C8] bg-[#FFF9F5]/50 text-sm focus:outline-none focus:border-[#6E2634]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-[#EFE3D8] bg-[#FFF9F5] space-y-2.5">
              <button
                onClick={descargarRegalo}
                className="w-full py-3 px-4 rounded-xl bg-[#6E2634] text-white text-xs font-semibold shadow-md hover:bg-[#B84E4E] transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Descargar mi regalo (regalo.json)</span>
              </button>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  onClick={() => {
                    borrarBorrador().then(cargarPublicado).then(aplicar).catch(() => setSaveToast('No se pudo restaurar'));
                  }}
                  className="text-[11px] text-[#2D2424]/55 hover:text-[#B84E4E] underline cursor-pointer"
                >
                  Volver a lo publicado
                </button>
                <span className={`text-[11px] font-medium text-emerald-700 transition-opacity ${saveToast ? 'opacity-100' : 'opacity-0'}`}>
                  {saveToast}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
