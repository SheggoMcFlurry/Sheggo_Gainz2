import React, { useState, useEffect, useRef } from 'react';
import { Dumbbell, FolderOpen, PieChart, TrendingUp, Cloud, CloudOff, LogOut } from 'lucide-react';
import { supabase } from './lib/supabaseClient';

// Standard-Kategorien (deutsch)
const DEFAULT_CATEGORIES = [
  { id: 1, name: "Brust", color: "from-blue-500 to-indigo-600", hexColor: "#3b82f6" },
  { id: 2, name: "Rücken", color: "from-emerald-500 to-teal-600", hexColor: "#10b981" },
  { id: 3, name: "Beine", color: "from-orange-500 to-red-600", hexColor: "#f97316" },
  { id: 4, name: "Schultern", color: "from-purple-500 to-pink-600", hexColor: "#a855f7" },
  { id: 5, name: "Arme", color: "from-yellow-500 to-amber-600", hexColor: "#eab308" },
  { id: 6, name: "Bauch/Core", color: "from-cyan-500 to-blue-600", hexColor: "#06b6d4" }
];

// Standard-Übungen (mit Zuordnung zu mehreren Kategorien inkl. NASM-Übungen)
const DEFAULT_EXERCISES = [
  { id: 1, name: "Bankdrücken (Langhantel)", categoryIds: [1, 4, 5] },
  { id: 2, name: "Schrägbankdrücken (Kurzhantel)", categoryIds: [1, 4, 5] },
  { id: 3, name: "Klimmzüge", categoryIds: [2, 5] },
  { id: 4, name: "Kreuzheben (Langhantel)", categoryIds: [2, 3, 4] },
  { id: 5, name: "Kniebeugen (Langhantel)", categoryIds: [3, 6] },
  { id: 6, name: "Beinpresse", categoryIds: [3] },
  { id: 7, name: "Schulterdrücken (Kurzhantel)", categoryIds: [4, 5] },
  { id: 8, name: "Seitheben", categoryIds: [4] },
  { id: 9, name: "Bizeps-Curls (Kurzhantel)", categoryIds: [5] },
  { id: 10, name: "Trizeps-Dips", categoryIds: [5, 1, 4] },
  { id: 11, name: "Plank", categoryIds: [6, 4] },
  { id: 12, name: "Beinheben hängend", categoryIds: [6] },
  
  // NASM Exercise Library Integration
  { id: 13, name: "Beckenheben (Floor Bridge)", categoryIds: [3, 6] },
  { id: 14, name: "Prone Cobra (Boden)", categoryIds: [2, 6] },
  { id: 15, name: "Step-up zur Balance mit Curl & Press", categoryIds: [3, 5, 4, 6] },
  { id: 16, name: "Kurzhantel-Bankdrücken auf dem Gymnastikball", categoryIds: [1, 5, 6] },
  { id: 17, name: "Kurzhantel-Rudern auf dem Gymnastikball", categoryIds: [2, 5, 6] },
  { id: 18, name: "Squat Jump mit Stabilisation", categoryIds: [3, 6] },
  { id: 19, name: "Einbeinstand (Single-Leg Balance)", categoryIds: [3, 6] },
  { id: 20, name: "Kniebeugen am Kabelzug (Cable Squat)", categoryIds: [3, 2, 6] },
  { id: 21, name: "Kreuzheben (Kettlebell)", categoryIds: [3, 2] },
  { id: 22, name: "Rumänisches Kreuzheben (Kurzhantel)", categoryIds: [3, 2] },
  { id: 23, name: "Beinbeuger liegend (Maschine)", categoryIds: [3] },
  { id: 24, name: "Good Mornings (Langhantel)", categoryIds: [2, 3] },
  { id: 25, name: "Squat Thrust (Burpees)", categoryIds: [1, 3, 6] },
  { id: 26, name: "Vierfüßlerstand diagonal (Bird Dog)", categoryIds: [6, 2] },
  { id: 27, name: "Russian Twist", categoryIds: [6] },
  { id: 28, name: "Face Pulls am Kabelzug", categoryIds: [4, 2] },
  { id: 29, name: "Scaption (Kurzhantel)", categoryIds: [4] },
  { id: 30, name: "Goblet Squat (Kettlebell/Kurzhantel)", categoryIds: [3, 6] },
  { id: 31, name: "Ausfallschritt rückwärts zur Balance", categoryIds: [3, 6] },
  { id: 32, name: "Cable Crossover", categoryIds: [1, 4] },
  { id: 33, name: "Einbeinige Bizeps-Curls", categoryIds: [5, 6, 3] },
  { id: 34, name: "Einbeiniges Trizepsdrücken", categoryIds: [5, 6, 3] }
];

const getMockLogs = () => {
  return [];
};

const shiftDateStr = (dateStr, days) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d + days, 12, 0, 0);
  const yy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

export default function FitnessApp({ userId, onLogout }) {
  // Sync State (Mehrgeräte-Synchronisierung über Supabase)
  const [syncStatus, setSyncStatus] = useState('loading'); // 'loading' | 'synced' | 'syncing' | 'offline' | 'error'
  const hasLoadedRemoteRef = useRef(false);
  const syncTimeoutRef = useRef(null);
  // Navigation State
  const [activeTab, setActiveTab] = useState('workout'); // 'workout' | 'exercises' | 'split' | 'analytics'

  // Core Data State
  const [categories, setCategories] = useState(() => {
    const saved = localStorage.getItem('fitnotes_categories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });

  const [exercises, setExercises] = useState(() => {
    const saved = localStorage.getItem('fitnotes_exercises');
    return saved ? JSON.parse(saved) : DEFAULT_EXERCISES;
  });

  const [workoutLogs, setWorkoutLogs] = useState(() => {
    const saved = localStorage.getItem('fitnotes_workout_logs');
    return saved ? JSON.parse(saved) : getMockLogs();
  });

  // UI States
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [analyticsSearchQuery, setAnalyticsSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("All");
  const [activeExerciseForChart, setActiveExerciseForChart] = useState(1);
  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
  const [newExerciseName, setNewExerciseName] = useState("");
  const [newExerciseCategoryIds, setNewExerciseCategoryIds] = useState([1]);

  // Split Tab Custom Configurations
  const [splitDaysRange, setSplitDaysRange] = useState(7);
  const [splitMetric, setSplitMetric] = useState("sets");

  // Rest Timer State
  const [timerDuration, setTimerDuration] = useState(90);
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerIsActive, setTimerIsActive] = useState(false);
  const [showTimerSettings, setShowTimerSettings] = useState(false);
  const timerIntervalRef = useRef(null);

  // Notification
  const [notification, setNotification] = useState(null);

  // Dynamic Date List
  const [dateList, setDateList] = useState([]);

  // Hilfsfunktion: Ermittelt alle verknüpften Kategorien (mit Fallback für alte Daten)
  const getExerciseCategories = (exercise) => {
    if (!exercise) return [];
    const ids = exercise.categoryIds || (exercise.categoryId ? [exercise.categoryId] : []);
    return ids.map(id => categories.find(c => c.id === id)).filter(Boolean);
  };

  useEffect(() => {
    const list = [];
    for (let i = -3; i <= 3; i++) {
      list.push(shiftDateStr(selectedDate, i));
    }
    setDateList(list);
  }, [selectedDate]);

  useEffect(() => {
    localStorage.setItem('fitnotes_categories', JSON.stringify(categories));
    localStorage.setItem('fitnotes_exercises', JSON.stringify(exercises));
    localStorage.setItem('fitnotes_workout_logs', JSON.stringify(workoutLogs));

    // Erst zur Cloud synchronisieren, nachdem der initiale Ladevorgang abgeschlossen ist.
    // Sonst würden lokale Default-/Cache-Daten den Stand aus der Cloud überschreiben,
    // bevor dieser überhaupt geladen wurde.
    if (!hasLoadedRemoteRef.current) return;

    setSyncStatus('syncing');
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    syncTimeoutRef.current = setTimeout(async () => {
      const { error } = await supabase.from('app_data').upsert({
        user_id: userId,
        data: { categories, exercises, workoutLogs },
        updated_at: new Date().toISOString()
      });
      setSyncStatus(error ? 'error' : 'synced');
      if (error) console.error('Supabase sync error:', error);
    }, 800);

    return () => {
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [categories, exercises, workoutLogs]);

  // Lädt beim Start den aktuellsten Stand aus der Cloud (z.B. von einem anderen Gerät)
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const { data, error } = await supabase
        .from('app_data')
        .select('data')
        .eq('user_id', userId)
        .maybeSingle();

      if (!isMounted) return;

      if (error) {
        console.error('Supabase load error:', error);
        setSyncStatus('offline');
      } else if (data && data.data) {
        if (data.data.categories) setCategories(data.data.categories);
        if (data.data.exercises) setExercises(data.data.exercises);
        if (data.data.workoutLogs) setWorkoutLogs(data.data.workoutLogs);
        setSyncStatus('synced');
      } else {
        setSyncStatus('synced');
      }
      hasLoadedRemoteRef.current = true;
    })();
    return () => {
      isMounted = false;
    };
  }, [userId]);

  useEffect(() => {
    if (timerIsActive && timeLeft > 0) {
      timerIntervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            triggerTimerBeep();
            setTimerIsActive(false);
            clearInterval(timerIntervalRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerIntervalRef.current);
    }
    return () => clearInterval(timerIntervalRef.current);
  }, [timerIsActive, timeLeft]);

  const triggerTimerBeep = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.warn("Audio Context beep failed: ", e);
    }
  };

  const showToast = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const startTimer = (seconds) => {
    setTimeLeft(seconds || timerDuration);
    setTimerIsActive(true);
  };

  const stopTimer = () => setTimerIsActive(false);

  const resetTimer = () => {
    setTimeLeft(timerDuration);
    setTimerIsActive(false);
  };

  const handleUpdateLogField = (logId, field, value) => {
    setWorkoutLogs(prev => prev.map(log => {
      if (log.id === logId) {
        let cleanValue = value;
        if (field === 'weight') cleanValue = value === "" ? "" : parseFloat(value);
        if (field === 'reps') cleanValue = value === "" ? "" : parseInt(value, 10);
        return { ...log, [field]: cleanValue };
      }
      return log;
    }));
  };

  const handleAdjustLogField = (logId, field, increment) => {
    setWorkoutLogs(prev => prev.map(log => {
      if (log.id === logId) {
        const currentVal = parseFloat(log[field]) || 0;
        const newVal = Math.max(0, currentVal + increment);
        return { ...log, [field]: field === 'reps' ? Math.round(newVal) : parseFloat(newVal.toFixed(2)) };
      }
      return log;
    }));
  };

  const handleAddSet = (exerciseId) => {
    const exerciseHistory = workoutLogs
      .filter(l => l.exerciseId === exerciseId)
      .sort((a, b) => b.id - a.id);
    
    const lastSet = exerciseHistory[0] || { weight: 60, reps: 8 };

    const newLog = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      date: selectedDate,
      exerciseId,
      weight: lastSet.weight,
      reps: lastSet.reps,
      completed: false, // Der Status beeinflusst nun NICHT mehr die Analyse, alle Sätze werten sofort!
      comment: ""
    };

    setWorkoutLogs(prev => [...prev, newLog]);
    showToast("Satz hinzugefügt!");
  };

  const handleDeleteSet = (logId) => {
    setWorkoutLogs(prev => prev.filter(l => l.id !== logId));
    showToast("Satz entfernt", "info");
  };

  const handleAddExerciseToWorkout = (exerciseId) => {
    handleAddSet(exerciseId);
    setShowAddExerciseModal(false);
    showToast("Übung zum Training hinzugefügt");
  };

  const handleCreateCustomExercise = () => {
    if (!newExerciseName.trim()) {
      showToast("Bitte Übungsnamen eingeben", "error");
      return;
    }
    if (newExerciseCategoryIds.length === 0) {
      showToast("Bitte mindestens eine Muskelgruppe wählen", "error");
      return;
    }
    const nextId = exercises.reduce((max, e) => Math.max(max, e.id), 0) + 1;
    const newExe = {
      id: nextId,
      name: newExerciseName.trim(),
      categoryIds: newExerciseCategoryIds
    };
    setExercises(prev => [...prev, newExe]);
    setNewExerciseName("");
    setNewExerciseCategoryIds([1]);
    handleAddExerciseToWorkout(nextId);
  };

  const calculateEst1RM = (weight, reps) => {
    if (!weight || !reps) return 0;
    if (reps === 1) return weight;
    return weight * (1 + reps / 30);
  };

  // Zieht nun spezifisch die absolut letzten gespeicherten Daten der neuesten Trainings-Session
  const getLatestExerciseStats = (exerciseId) => {
    const records = workoutLogs.filter(l => l.exerciseId === exerciseId); // Zählt jeden gespeicherten Satz sofort!
    if (records.length === 0) return { lastWeight: 0, last1RM: 0, totalSets: 0 };
    
    // Sortiere absteigend nach Datum (neueste zuerst), bei gleichem Datum nach der ID (zuletzt eingefügter Satz)
    const sorted = [...records].sort((a, b) => {
      const d = new Date(b.date) - new Date(a.date);
      if (d !== 0) return d;
      return b.id - a.id;
    });
    
    const lastSet = sorted[0];
    const last1RM = calculateEst1RM(lastSet.weight, lastSet.reps);

    return {
      lastWeight: lastSet.weight,
      last1RM: Math.round(last1RM * 10) / 10,
      totalSets: records.length
    };
  };

  const getMuscleSplitData = () => {
    const rangeLogs = workoutLogs.filter(log => {
      // Keine Completed-Prüfung mehr! Sätze zählen direkt als Belastung
      const logTime = new Date(log.date + "T12:00:00").getTime();
      const anchorTime = new Date(selectedDate + "T12:00:00").getTime();
      const diffDays = Math.round((anchorTime - logTime) / (1000 * 3600 * 24));
      return diffDays >= 0 && diffDays < splitDaysRange;
    });

    const aggregated = categories.map(cat => {
      const associatedExerciseIds = exercises.filter(e => {
        const ids = e.categoryIds || (e.categoryId ? [e.categoryId] : []);
        return ids.includes(cat.id);
      }).map(e => e.id);
      const catLogs = rangeLogs.filter(log => associatedExerciseIds.includes(log.exerciseId));
      
      const totalSets = catLogs.length;
      const totalReps = catLogs.reduce((acc, curr) => acc + (parseInt(curr.reps) || 0), 0);
      const totalVolume = catLogs.reduce((acc, curr) => acc + ((parseFloat(curr.weight) || 0) * (parseInt(curr.reps) || 0)), 0);

      return {
        ...cat,
        value: splitMetric === 'sets' ? totalSets : totalVolume,
        rawSets: totalSets,
        rawVolume: totalVolume,
        rawReps: totalReps
      };
    });

    const sumOfSlices = aggregated.reduce((acc, curr) => acc + curr.value, 0);
    
    // Echte, physische Gesamtsummen berechnen (ohne Duplikate durch mehrfache Muskel-Zuordnungen)
    const trueTotalSets = rangeLogs.length;
    const trueTotalVolume = rangeLogs.reduce((acc, curr) => acc + ((parseFloat(curr.weight) || 0) * (parseInt(curr.reps) || 0)), 0);
    const trueGrandTotal = splitMetric === 'sets' ? trueTotalSets : trueTotalVolume;

    return {
      data: aggregated.map(item => ({
        ...item,
        percentage: sumOfSlices > 0 ? Math.round((item.value / sumOfSlices) * 100) : 0
      })).sort((a, b) => b.value - a.value),
      sumOfSlices,
      trueGrandTotal,
      logsCount: rangeLogs.length
    };
  };

  const { data: splitData, sumOfSlices, trueGrandTotal, logsCount: splitLogsCount } = getMuscleSplitData();

  const currentWorkoutLogs = workoutLogs.filter(log => log.date === selectedDate);
  const distinctExerciseIdsInWorkout = Array.from(new Set(currentWorkoutLogs.map(l => l.exerciseId)));

  const renderSVGChart = (exerciseId) => {
    const history = workoutLogs
      .filter(l => l.exerciseId === exerciseId) // Haken spielt keine Rolle mehr! Zählt direkt.
      .reduce((acc, current) => {
        const oneRepMax = calculateEst1RM(current.weight, current.reps);
        const existing = acc.find(item => item.date === current.date);
        if (existing) {
          if (oneRepMax > existing.oneRepMax) {
            existing.oneRepMax = oneRepMax;
            existing.weight = current.weight;
          }
        } else {
          acc.push({
            date: current.date,
            weight: current.weight,
            oneRepMax: oneRepMax
          });
        }
        return acc;
      }, []);

    history.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Analysiere nur die letzten 30 Trainingseinheiten für den Graph (Fokus auf letzte Daten)
    const recentHistory = history.slice(-30);

    if (recentHistory.length === 0) {
      return (
        <div className="h-48 flex flex-col items-center justify-center bg-slate-800 rounded-xl border border-slate-700/50 p-6 text-center">
          <span className="text-3xl mb-2">📈</span>
          <p className="text-slate-400 text-sm">Noch keine Sätze protokolliert.</p>
        </div>
      );
    }

    const svgWidth = 600;
    const svgHeight = 250;
    const padding = { top: 30, right: 30, bottom: 40, left: 45 };

    const max1RMValue = Math.max(...recentHistory.map(h => h.oneRepMax));
    const min1RMValue = Math.max(0, Math.min(...recentHistory.map(h => h.oneRepMax)) - 10);
    const valueRange = max1RMValue - min1RMValue || 10;

    const points = recentHistory.map((item, index) => {
      const x = recentHistory.length === 1 
        ? padding.left + (svgWidth - padding.left - padding.right) / 2
        : padding.left + (index / (recentHistory.length - 1)) * (svgWidth - padding.left - padding.right);
      const y = svgHeight - padding.bottom - ((item.oneRepMax - min1RMValue) / valueRange) * (svgHeight - padding.top - padding.bottom);
      return { x, y, date: item.date, val: Math.round(item.oneRepMax * 10) / 10, weight: item.weight };
    });

    let pathD = "";
    if (points.length === 1) {
      pathD = `M ${padding.left} ${points[0].y} L ${svgWidth - padding.right} ${points[0].y}`;
    } else {
      pathD = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        pathD += ` L ${points[i].x} ${points[i].y}`;
      }
    }
    
    let fillPathD = "";
    if (points.length === 1) {
      fillPathD = `${pathD} L ${svgWidth - padding.right} ${svgHeight - padding.bottom} L ${padding.left} ${svgHeight - padding.bottom} Z`;
    } else {
      fillPathD = `${pathD} L ${points[points.length - 1].x} ${svgHeight - padding.bottom} L ${points[0].x} ${svgHeight - padding.bottom} Z`;
    }

    const yGridTicks = 4;
    const gridLines = [];
    for (let i = 0; i <= yGridTicks; i++) {
      const value = min1RMValue + (valueRange / yGridTicks) * i;
      const y = svgHeight - padding.bottom - (i / yGridTicks) * (svgHeight - padding.top - padding.bottom);
      gridLines.push({ y, value: Math.round(value) });
    }

    return (
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/50 p-4 rounded-2xl">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h4 className="text-white font-semibold text-base">Letzte Entwicklung des 1RM</h4>
          </div>
          <span className="text-xs px-2 py-1 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded">
            {recentHistory.length} Datenpunkte
          </span>
        </div>

        <div className="relative overflow-x-auto">
          <svg className="w-full min-w-[500px]" viewBox={`0 0 ${svgWidth} ${svgHeight}`} fill="none">
            {gridLines.map((line, idx) => (
              <g key={idx}>
                <line x1={padding.left} y1={line.y} x2={svgWidth - padding.right} y2={line.y} stroke="#334155" strokeDasharray="4 4" />
                <text x={padding.left - 10} y={line.y + 4} fill="#94a3b8" fontSize="10" textAnchor="end">{line.value} kg</text>
              </g>
            ))}

            <path d={pathD} stroke="url(#chartGradient)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={fillPathD} fill="url(#chartAreaGradient)" opacity="0.15" />

            {points.map((point, idx) => (
              <g key={idx} className="group cursor-pointer">
                <circle cx={point.x} cy={point.y} r="5" fill="#8b5cf6" stroke="#1e293b" strokeWidth="2" />
                <circle cx={point.x} cy={point.y} r="12" fill="#8b5cf6" opacity="0" className="hover:opacity-25 transition-opacity duration-150" />
                <text x={point.x} y={point.y - 12} fill="#f1f5f9" fontSize="10" fontWeight="bold" textAnchor="middle" className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 bg-slate-900 px-1 py-0.5">{point.val} kg</text>
              </g>
            ))}

            {points.map((point, idx) => {
              const showLabel = idx === 0 || idx === points.length - 1 || (points.length > 5 && idx === Math.floor(points.length / 2));
              if (!showLabel) return null;
              const cleanDate = new Date(point.date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
              return (
                <text key={idx} x={point.x} y={svgHeight - padding.bottom + 18} fill="#94a3b8" fontSize="10" textAnchor="middle">{cleanDate}</text>
              );
            })}

            <defs>
              <linearGradient id="chartGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
              <linearGradient id="chartAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
    );
  };

  const renderDonutChart = () => {
    if (trueGrandTotal === 0) return null;

    const radius = 50;
    const circ = 2 * Math.PI * radius;
    let currentOffset = 0;

    return (
      <div className="relative w-44 h-44 flex items-center justify-center shrink-0 mx-auto md:mx-0">
        <svg width="100%" height="100%" viewBox="0 0 120 120" className="transform -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="transparent" stroke="#1e293b" strokeWidth="12" />
          {splitData.map((item) => {
            if (item.value === 0) return null;
            // Prozent für die Grafik basierend auf der Summe der Kuchenstücke berechnen
            const percentage = item.value / sumOfSlices;
            const strokeDash = percentage * circ;
            const strokeOffset = circ - strokeDash + currentOffset;
            currentOffset -= strokeDash;

            return (
              <circle
                key={item.id}
                cx="60"
                cy="60"
                r={radius}
                fill="transparent"
                stroke={item.hexColor || '#8b5cf6'}
                strokeWidth="12"
                strokeDasharray={`${strokeDash} ${circ - strokeDash}`}
                strokeDashoffset={strokeOffset}
                strokeLinecap="round"
                className="transition-all duration-500 ease-out"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Gesamt</span>
          <span className="text-base font-black text-white">
            {splitMetric === 'sets' ? `${trueGrandTotal} Sätze` : `${Math.round(trueGrandTotal)} kg`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between font-sans selection:bg-violet-500/30 selection:text-white">
      {notification && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-slate-900 border border-violet-500/30 text-white font-medium py-3 px-5 rounded-full shadow-2xl animate-bounce">
          <span className="text-violet-400">⚙️</span>
          <p className="text-xs md:text-sm">{notification.message}</p>
        </div>
      )}

      <div className="w-full max-w-4xl mx-auto flex-grow flex flex-col">
        
        {/* HEADER */}
        <header className="bg-slate-900/60 backdrop-blur-md border-b border-slate-800/60 p-4 flex justify-between items-center sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center font-black text-white text-lg tracking-wider shadow-lg shadow-indigo-600/20">
              SG
            </div>
            <div>
              <h1 className="font-bold text-base leading-none">Sheggo Gainz</h1>
              <span className="text-[10px] text-emerald-400 font-medium tracking-wide uppercase">Active Studio Session</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              title={
                syncStatus === 'synced' ? 'Mit Cloud synchronisiert' :
                syncStatus === 'syncing' ? 'Synchronisiere…' :
                syncStatus === 'loading' ? 'Lade Daten…' :
                syncStatus === 'offline' ? 'Offline – nur lokal gespeichert' :
                'Sync-Fehler – nur lokal gespeichert'
              }
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                syncStatus === 'synced' ? 'border-emerald-700 text-emerald-400 bg-emerald-500/10' :
                syncStatus === 'syncing' || syncStatus === 'loading' ? 'border-slate-700 text-slate-400 bg-slate-800 animate-pulse' :
                'border-amber-700 text-amber-400 bg-amber-500/10'
              }`}
            >
              {syncStatus === 'synced' || syncStatus === 'syncing' || syncStatus === 'loading'
                ? <Cloud className="w-4 h-4" />
                : <CloudOff className="w-4 h-4" />}
            </div>

            <div 
              onClick={() => setShowTimerSettings(!showTimerSettings)} 
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer border transition-all ${
                timeLeft > 0 ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300' : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <span className="animate-pulse">⏱️</span>
              <span className="font-mono font-bold text-sm">
                {timeLeft > 0 ? `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}` : 'Pause'}
              </span>
            </div>
            
            {timeLeft > 0 && (
              <button 
                onClick={timerIsActive ? stopTimer : () => setTimerIsActive(true)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition"
              >
                {timerIsActive ? '⏸️' : '▶️'}
              </button>
            )}

            <button
              onClick={onLogout}
              title="Abmelden"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center transition text-slate-400 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {showTimerSettings && (
          <div className="bg-slate-900 border-b border-slate-800 p-4 animate-fade-in flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-slate-300">Pausen-Timer konfigurieren</span>
              <button onClick={() => setShowTimerSettings(false)} className="text-slate-400 hover:text-white text-sm">
                Schließen
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {[30, 45, 60, 90, 120, 180].map(sec => (
                <button
                  key={sec}
                  onClick={() => {
                    setTimerDuration(sec);
                    setTimeLeft(sec);
                    setShowTimerSettings(false);
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition ${
                    timerDuration === sec ? 'bg-violet-600 text-white border-violet-500' : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {sec} Sek
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => startTimer(timeLeft || timerDuration)} className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-bold rounded-lg transition">Starten</button>
              <button onClick={resetTimer} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold rounded-lg transition">Zurücksetzen</button>
            </div>
          </div>
        )}

        <main className="flex-grow p-4 overflow-y-auto">
          
          {/* TAB 1: WORKOUT */}
          {activeTab === 'workout' && (
            <div className="flex flex-col gap-6">
              
              <div className="bg-slate-900/40 border border-slate-800/80 p-3 rounded-2xl flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Datum wählen</span>
                  <input 
                    type="date" 
                    value={selectedDate} 
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-slate-800 text-white text-xs px-3 py-1.5 rounded-lg border border-slate-700 focus:outline-none focus:border-violet-500"
                  />
                </div>
                
                <div className="grid grid-cols-7 gap-1">
                  {dateList.map(dateStr => {
                    const d = new Date(dateStr);
                    const isSelected = dateStr === selectedDate;
                    const logCount = workoutLogs.filter(l => l.date === dateStr).length;
                    const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
                    const dayLabel = days[d.getDay()];
                    
                    return (
                      <button
                        key={dateStr}
                        onClick={() => setSelectedDate(dateStr)}
                        className={`flex flex-col items-center p-2 rounded-xl border transition-all ${
                          isSelected 
                            ? 'bg-gradient-to-b from-violet-600 to-indigo-600 border-indigo-400 text-white' 
                            : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="text-[10px] uppercase font-semibold opacity-75">{dayLabel}</span>
                        <span className="text-sm font-bold mt-0.5">{d.getDate()}</span>
                        {logCount > 0 && (
                          <span className={`w-1.5 h-1.5 rounded-full mt-1 ${isSelected ? 'bg-white' : 'bg-emerald-400'}`}></span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-lg text-white">Heutiges Training</h3>
                  <span className="text-xs text-slate-400">{distinctExerciseIdsInWorkout.length} Übungen geplant</span>
                </div>

                {distinctExerciseIdsInWorkout.length === 0 ? (
                  <div className="py-12 px-6 bg-slate-900/30 border-2 border-dashed border-slate-800 rounded-3xl text-center flex flex-col items-center justify-center gap-3">
                    <Dumbbell className="w-12 h-12 text-slate-700" />
                    <div>
                      <h4 className="font-bold text-white text-base">Dein Trainingsplan ist leer</h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-[280px] mx-auto">
                        Füge Übungen hinzu oder wechsle das Datum, um Trainingseinheiten zu tracken.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAddExerciseModal(true)}
                      className="mt-2 px-5 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-xs text-white font-bold rounded-xl shadow-lg hover:shadow-indigo-600/20 hover:opacity-95 transition"
                    >
                      + Übung hinzufügen
                    </button>
                  </div>
                ) : (
                  distinctExerciseIdsInWorkout.map(exeId => {
                    const exercise = exercises.find(e => e.id === exeId) || { name: "Gelöschte Übung", categoryIds: [1] };
                    const exCategories = getExerciseCategories(exercise);
                    const primaryCat = exCategories[0] || { name: "Unbekannt", color: "from-slate-500 to-slate-600" };
                    const sets = currentWorkoutLogs.filter(log => log.exerciseId === exeId);

                    return (
                      <div key={exeId} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden transition-all duration-300">
                        <div className="bg-slate-900 p-4 border-b border-slate-800/80 flex justify-between items-center">
                          <div className="flex items-center gap-3">
                            <span className={`w-3 h-3 rounded-full bg-gradient-to-tr ${primaryCat.color} shrink-0`}></span>
                            <div>
                              <h4 className="font-bold text-white text-sm md:text-base leading-snug">{exercise.name}</h4>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {exCategories.map(cat => (
                                  <span key={cat.id} className="text-[9px] px-1.5 py-0.5 bg-slate-800 border border-slate-700 text-slate-400 rounded-md">
                                    {cat.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button onClick={() => { setActiveExerciseForChart(exeId); setActiveTab('analytics'); }} title="Analyse anzeigen" className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-xs transition"><TrendingUp className="w-4 h-4 text-slate-300" /></button>
                            <button onClick={() => { if (confirm(`Möchtest du ${exercise.name} von diesem Tag entfernen?`)) { setWorkoutLogs(prev => prev.filter(l => !(l.date === selectedDate && l.exerciseId === exeId))); showToast("Übung entfernt"); } }} className="w-8 h-8 rounded-lg bg-red-950/20 text-red-400 hover:bg-red-950/40 border border-red-900/30 flex items-center justify-center text-xs transition">✕</button>
                          </div>
                        </div>

                        <div className="p-3 md:p-4 flex flex-col gap-2.5">
                          <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">
                            <span className="col-span-1 text-center">Set</span>
                            <span className="col-span-4 text-center">Gewicht (kg)</span>
                            <span className="col-span-4 text-center">Wdh. (Reps)</span>
                            <span className="col-span-3 text-center">Aktion</span>
                          </div>

                          <div className="flex flex-col gap-2">
                            {sets.map((set, index) => (
                              <div key={set.id} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl border transition bg-slate-800/40 border-slate-700/40">
                                <div className="col-span-1 text-center font-bold text-xs text-slate-400">{index + 1}</div>

                                <div className="col-span-4 flex items-center bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                                  <button onClick={() => handleAdjustLogField(set.id, 'weight', -2.5)} className="px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-700">-</button>
                                  <input type="number" step="0.5" value={set.weight} onChange={(e) => handleUpdateLogField(set.id, 'weight', e.target.value)} placeholder="0" className="w-full bg-transparent text-center text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-violet-500" />
                                  <button onClick={() => handleAdjustLogField(set.id, 'weight', 2.5)} className="px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-700">+</button>
                                </div>

                                <div className="col-span-4 flex items-center bg-slate-800 rounded-lg border border-slate-700 overflow-hidden">
                                  <button onClick={() => handleAdjustLogField(set.id, 'reps', -1)} className="px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-700">-</button>
                                  <input type="number" value={set.reps} onChange={(e) => handleUpdateLogField(set.id, 'reps', e.target.value)} placeholder="0" className="w-full bg-transparent text-center text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-violet-500" />
                                  <button onClick={() => handleAdjustLogField(set.id, 'reps', 1)} className="px-1.5 py-1 text-xs text-slate-400 hover:bg-slate-700">+</button>
                                </div>

                                <div className="col-span-3 flex justify-center items-center">
                                  <button onClick={() => handleDeleteSet(set.id)} className="w-8 h-8 rounded-lg bg-slate-800 text-slate-400 hover:text-red-400 hover:bg-slate-700 flex items-center justify-center text-xs transition" title="Satz löschen">✕</button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="mt-2 pt-2 border-t border-slate-800 flex justify-between gap-2">
                            <button onClick={() => handleAddSet(exeId)} className="flex-grow py-2 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 rounded-lg transition">+ Satz hinzufügen</button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                
                {distinctExerciseIdsInWorkout.length > 0 && (
                  <button onClick={() => setShowAddExerciseModal(true)} className="w-full py-3.5 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-xs text-slate-300 font-bold rounded-2xl transition-all flex items-center justify-center gap-2">
                    <span>➕</span> Übung zum Training hinzufügen
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: EXERCISES DATABASE */}
          {activeTab === 'exercises' && (
            <div className="flex flex-col gap-4">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <h3 className="font-bold text-lg text-white">Übungs-Datenbank</h3>
                <button onClick={() => setShowAddExerciseModal(true)} className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-xs text-white font-bold rounded-xl transition">
                  Neue Übung erstellen
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Übungsname suchen</label>
                  <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="z.B. Bankdrücken..." className="w-full bg-slate-800 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Kategorie-Filter</label>
                  <select value={selectedCategoryFilter} onChange={(e) => setSelectedCategoryFilter(e.target.value)} className="w-full bg-slate-800 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500">
                    <option value="All">Alle Muskelgruppen</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {exercises
                  .filter(e => {
                    const matchesSearch = e.name.toLowerCase().includes(searchQuery.toLowerCase());
                    const ids = e.categoryIds || (e.categoryId ? [e.categoryId] : []);
                    const matchesCategory = selectedCategoryFilter === "All" || ids.includes(parseInt(selectedCategoryFilter));
                    return matchesSearch && matchesCategory;
                  })
                  .map(exe => {
                    const exCategories = getExerciseCategories(exe);
                    const primaryCat = exCategories[0] || { name: "Anderes", color: "from-slate-500 to-slate-600" };
                    const stats = getLatestExerciseStats(exe.id);

                    return (
                      <div key={exe.id} className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl hover:border-violet-500/40 transition flex flex-col justify-between gap-3">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <div className="flex flex-wrap gap-1 mb-1.5">
                              {exCategories.map(cat => (
                                <span key={cat.id} className="text-[9px] px-2 py-0.5 bg-slate-800 border border-slate-700 text-slate-300 font-bold rounded-full">
                                  {cat.name}
                                </span>
                              ))}
                            </div>
                            <h4 className="font-bold text-white text-sm md:text-base leading-snug">{exe.name}</h4>
                          </div>
                          <span className={`w-3 h-3 rounded-full bg-gradient-to-tr ${primaryCat.color} shrink-0`}></span>
                        </div>

                        <div className="bg-slate-950/50 rounded-lg p-2 flex justify-between gap-1 text-[11px] border border-slate-800/50">
                          <div>
                            <span className="text-slate-500 block">Letztes Gewicht</span>
                            <span className="font-mono font-bold text-white">{stats.lastWeight > 0 ? `${stats.lastWeight} kg` : '-'}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-500 block">Letztes Est. 1RM</span>
                            <span className="font-mono font-bold text-violet-400">{stats.last1RM > 0 ? `${stats.last1RM} kg` : '-'}</span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button onClick={() => { handleAddSet(exe.id); showToast(`${exe.name} zum heutigen Tag hinzugefügt`); }} className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-[11px] font-bold rounded-lg text-slate-200 transition">+ Heute trainieren</button>
                          <button onClick={() => { setActiveExerciseForChart(exe.id); setActiveTab('analytics'); }} className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-[11px] font-bold rounded-lg text-white transition">Details & Trend</button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 3: MUSCLE SPLIT ANALYSIS */}
          {activeTab === 'split' && (
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="font-bold text-lg text-white mb-1">Muskelgruppen-Belastung</h3>
                <p className="text-xs text-slate-400">Verteilung deiner Trainingsbelastung über die letzten Tage (bezogen auf den {new Date(selectedDate).toLocaleDateString('de-DE')}).</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col gap-4">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2">Zeitraum wählen</label>
                  <div className="grid grid-cols-5 gap-1 bg-slate-950 p-1 rounded-xl">
                    {[
                      { label: "7 T", val: 7 },
                      { label: "14 T", val: 14 },
                      { label: "30 T", val: 30 },
                      { label: "90 T", val: 90 },
                      { label: "365 T", val: 365 }
                    ].map(range => (
                      <button
                        key={range.val}
                        onClick={() => setSplitDaysRange(range.val)}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition ${splitDaysRange === range.val ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {range.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2">Belastungs-Metrik</label>
                  <div className="flex bg-slate-950 p-1 rounded-xl gap-1">
                    <button onClick={() => setSplitMetric("sets")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 ${splitMetric === 'sets' ? 'bg-slate-800 text-white border border-slate-700' : 'text-slate-400 hover:text-slate-200'}`}>
                      <Dumbbell className="w-4 h-4" /> Sätze (Sets)
                    </button>
                    <button onClick={() => setSplitMetric("volume")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 ${splitMetric === 'volume' ? 'bg-slate-800 text-white border border-slate-700' : 'text-slate-400 hover:text-slate-200'}`}>
                      <PieChart className="w-4 h-4" /> Gesamtvolumen (kg)
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                {trueGrandTotal === 0 ? (
                  <div className="py-8 text-center flex flex-col items-center justify-center gap-2">
                    <PieChart className="w-12 h-12 text-slate-700" />
                    <h4 className="font-bold text-white text-sm">Keine Daten für diesen Zeitraum vorhanden</h4>
                    <p className="text-xs text-slate-500 max-w-[260px]">Trage Sätze in deinen Trainingsplan ein, um Belastungsanalysen anzuzeigen.</p>
                  </div>
                ) : (
                  <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10">
                    {renderDonutChart()}
                    <div className="flex-grow w-full flex flex-col gap-3.5">
                      {splitData.map((item) => {
                        const maxVal = Math.max(...splitData.map(d => d.value), 1);
                        const progressWidth = (item.value / maxVal) * 100;

                        return (
                          <div key={item.id} className="flex flex-col gap-1">
                            <div className="flex justify-between items-center text-xs">
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${item.color}`}></span>
                                <span className="font-bold text-white">{item.name}</span>
                              </div>
                              <div className="flex items-center gap-2 text-slate-300 font-mono text-[11px]">
                                <span className="font-bold text-white">{item.percentage}%</span>
                                <span className="text-slate-500">|</span>
                                <span>{splitMetric === 'sets' ? `${item.rawSets} Sätze` : `${Math.round(item.rawVolume).toLocaleString()} kg`}</span>
                              </div>
                            </div>
                            <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/60">
                              <div className={`h-full bg-gradient-to-r ${item.color} rounded-full transition-all duration-500`} style={{ width: `${progressWidth}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <h4 className="font-bold text-white text-sm mb-3">Tägliche Belastungs-Matrix (Letzte 7 Tage)</h4>
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {Array.from({ length: 7 }).map((_, idx) => {
                    const dateStr = shiftDateStr(selectedDate, -(6 - idx));
                    const d = new Date(dateStr + "T12:00:00");
                    const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
                    
                    const dayLogs = workoutLogs.filter(l => l.date === dateStr);
                    const trainedCategories = Array.from(new Set(dayLogs.map(log => {
                      const ex = exercises.find(e => e.id === log.exerciseId);
                      return ex ? ex.categoryId : null;
                    }))).filter(Boolean);

                    return (
                      <div key={idx} className="bg-slate-950/60 border border-slate-850 p-2 rounded-xl flex flex-col items-center justify-between min-h-[90px]">
                        <span className="text-[10px] text-slate-500 font-bold uppercase">{days[d.getDay()]}</span>
                        <span className="text-xs font-black text-slate-300 my-0.5">{d.getDate()}</span>
                        <div className="flex flex-wrap gap-1 items-center justify-center min-h-[24px]">
                          {trainedCategories.length > 0 ? (
                            trainedCategories.map(catId => {
                              const cat = categories.find(c => c.id === catId);
                              return (
                                <span key={catId} title={cat?.name} className={`w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${cat?.color || 'from-slate-500 to-slate-600'}`} />
                              );
                            })
                          ) : (
                            <span className="text-[10px] text-slate-700">-</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="font-bold text-lg text-white mb-1">Kraftwerte & Analysen</h3>
                <p className="text-xs text-slate-400">Verfolge deine Fortschritte basierend auf all deinen protokollierten Sätzen.</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1.5">Zu analysierende Übung suchen</label>
                  <input 
                    type="text" 
                    value={analyticsSearchQuery}
                    onChange={(e) => setAnalyticsSearchQuery(e.target.value)}
                    placeholder="Suche..."
                    className="w-full bg-slate-800 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500 mb-2"
                  />
                </div>
                <div>
                  <select value={activeExerciseForChart} onChange={(e) => setActiveExerciseForChart(parseInt(e.target.value))} className="w-full bg-slate-800 text-white text-xs md:text-sm px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500">
                    {exercises
                      .filter(e => e.name.toLowerCase().includes(analyticsSearchQuery.toLowerCase()))
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map(e => <option key={e.id} value={e.id}>{e.name}</option>)
                    }
                  </select>
                </div>
              </div>

              {renderSVGChart(activeExerciseForChart)}

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
                <h4 className="font-bold text-white text-sm">Übungs-Historie (Letzte Einträge zuerst)</h4>
                <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1">
                  {workoutLogs
                    .filter(l => l.exerciseId === activeExerciseForChart) // Analysiert nun alle Einträge sofort
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .slice(0, 30) // Beschränkt die Liste auf die letzten 30 Einträge! (letzte gespeicherte Daten)
                    .map((log) => {
                      const est1RM = calculateEst1RM(log.weight, log.reps);
                      const formattedDate = new Date(log.date).toLocaleDateString('de-DE', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' });

                      return (
                        <div key={log.id} className="bg-slate-950 p-3 rounded-xl border border-slate-800/80 flex justify-between items-center gap-2 text-xs">
                          <div>
                            <span className="font-bold text-slate-400 block">{formattedDate}</span>
                            {log.comment && <span className="text-[11px] text-slate-500 italic">" {log.comment} "</span>}
                          </div>
                          <div className="flex gap-4 font-mono">
                            <div><span className="text-slate-500 text-[10px] block text-right uppercase">Gewicht</span><span className="font-bold text-white">{log.weight} kg</span></div>
                            <div><span className="text-slate-500 text-[10px] block text-right uppercase">Wdh.</span><span className="font-bold text-white">{log.reps}x</span></div>
                            <div><span className="text-indigo-400 text-[10px] block text-right uppercase">Est. 1RM</span><span className="font-bold text-indigo-300">{Math.round(est1RM)} kg</span></div>
                          </div>
                        </div>
                      );
                    })}
                  {workoutLogs.filter(l => l.exerciseId === activeExerciseForChart).length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">Kein Trainingsverlauf für diese Übung gefunden.</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 text-center">
                  <Dumbbell className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Sätze Gesamt</span>
                  <span className="font-mono font-black text-white text-xl md:text-2xl block mt-1">{workoutLogs.filter(l => l.exerciseId === activeExerciseForChart).length}</span>
                </div>
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 text-center">
                  <TrendingUp className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Trainings-Tage</span>
                  <span className="font-mono font-black text-white text-xl md:text-2xl block mt-1">{Array.from(new Set(workoutLogs.filter(l => l.exerciseId === activeExerciseForChart).map(l => l.date))).length}</span>
                </div>
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 text-center">
                  <span className="text-lg">🏋️</span>
                  <span className="block text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Letztes Gewicht</span>
                  <span className="font-mono font-black text-emerald-400 text-xl md:text-2xl block mt-1">
                    {workoutLogs.filter(l => l.exerciseId === activeExerciseForChart).length > 0 
                      ? `${[...workoutLogs.filter(l => l.exerciseId === activeExerciseForChart)].sort((a,b) => (new Date(b.date) - new Date(a.date)) || (b.id - a.id))[0].weight} kg` 
                      : "-"}
                  </span>
                </div>
              </div>
            </div>
          )}

        </main>

        <footer className="bg-slate-900 border-t border-slate-800/80 sticky bottom-0 z-40 pb-safe">
          <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
            <button onClick={() => setActiveTab('workout')} className={`flex flex-col items-center justify-center gap-1 transition ${activeTab === 'workout' ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}>
              <Dumbbell className="w-5 h-5" /><span className="text-[9px] tracking-wide">Studio Log</span>
            </button>
            <button onClick={() => setActiveTab('exercises')} className={`flex flex-col items-center justify-center gap-1 transition ${activeTab === 'exercises' ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}>
              <FolderOpen className="w-5 h-5" /><span className="text-[9px] tracking-wide">Übungen</span>
            </button>
            <button onClick={() => setActiveTab('split')} className={`flex flex-col items-center justify-center gap-1 transition ${activeTab === 'split' ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}>
              <PieChart className="w-5 h-5" /><span className="text-[9px] tracking-wide">Muskeln</span>
            </button>
            <button onClick={() => setActiveTab('analytics')} className={`flex flex-col items-center justify-center gap-1 transition ${activeTab === 'analytics' ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}>
              <TrendingUp className="w-5 h-5" /><span className="text-[9px] tracking-wide">Analysen</span>
            </button>
          </div>
        </footer>

      </div>

      {showAddExerciseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md max-h-[85vh] overflow-y-auto flex flex-col p-5 md:p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
              <h3 className="font-bold text-white text-base">Übung hinzufügen</h3>
              <button onClick={() => setShowAddExerciseModal(false)} className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs text-slate-400 hover:text-white transition">✕</button>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Bestehende Übung wählen</label>
                <div className="relative">
                  <input type="text" placeholder="Suche..." onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-slate-800 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500 mb-2" />
                  
                  <div className="max-h-[160px] overflow-y-auto border border-slate-800 rounded-xl bg-slate-950/60 p-2 flex flex-col gap-1.5">
                    {exercises
                      .filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map(exe => {
                        const exCategories = getExerciseCategories(exe);
                        const catNames = exCategories.map(c => c.name).join(", ") || "Anderes";
                        return (
                          <button key={exe.id} onClick={() => handleAddExerciseToWorkout(exe.id)} className="w-full text-left px-3 py-2 text-xs font-semibold rounded-lg hover:bg-violet-600/20 hover:text-violet-300 text-slate-200 transition flex justify-between items-center bg-slate-800 border border-slate-700/50">
                            <span>{exe.name}</span>
                            <span className="text-[9px] text-slate-400 max-w-[40%] text-right truncate">{catNames}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800">
                <span className="text-xs font-bold text-slate-300 block mb-2">Alternativ: Neue Übung erstellen</span>
                <div className="flex flex-col gap-3 bg-slate-950/30 border border-slate-800/80 p-3 rounded-2xl">
                  <div>
                    <label className="text-[9px] text-slate-400 font-bold uppercase block mb-1">Übungsbezeichnung</label>
                    <input type="text" value={newExerciseName} onChange={(e) => setNewExerciseName(e.target.value)} placeholder="z.B. Latzug breit" className="w-full bg-slate-800 text-white text-xs px-3 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:border-violet-500" />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400 font-bold uppercase block mb-2">Kategorien / Muskelgruppen</label>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map(c => {
                        const isSelected = newExerciseCategoryIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            onClick={() => {
                              if (isSelected) {
                                setNewExerciseCategoryIds(prev => prev.filter(id => id !== c.id));
                              } else {
                                setNewExerciseCategoryIds(prev => [...prev, c.id]);
                              }
                            }}
                            className={`px-2.5 py-1 text-[10px] font-bold rounded-full border transition-all ${
                              isSelected 
                                ? 'bg-violet-600 border-violet-500 text-white shadow-md shadow-violet-500/20' 
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button onClick={handleCreateCustomExercise} className="w-full mt-2 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-xs text-white font-bold rounded-xl transition">Übung anlegen & hinzufügen</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}